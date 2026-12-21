import {getDb} from "@/db";
import {customerWallets,mailChallenges,walletAttempts,profiles} from "@/db/schema";
import {and,eq,gt,lt,sql} from "drizzle-orm";
import {z} from "zod";
import {hash,sign,protect,reveal,newCode,randomSecret} from "@/lib/mail-crypto";
import {deliver,mailConfig,master} from "@/lib/mail-server";

export const dynamic="force-dynamic";
const email=z.string().trim().toLowerCase().max(254).email().regex(/^[a-z0-9.+_-]+@[a-z0-9.-]+\.[a-z]{2,}$/);
const digest=z.string().regex(/^[0-9a-f]{64}$/);
const input=z.discriminatedUnion("action",[
  z.object({action:z.literal("send"),email}).strict(),
  z.object({action:z.literal("verify"),email,nonce:digest,code:z.string().regex(/^\d{6}$/)}).strict(),
  z.object({action:z.literal("migrate"),email,nonce:digest,proof:digest,key:digest}).strict(),
  z.object({action:z.literal("legacy"),email,proof:digest}).strict()
]);
const reply=(data:unknown,status=200)=>Response.json(data,{status,headers:{"Cache-Control":"private, no-store"}});
const failure=(error:string,status=400)=>reply({error},status);
const slow=()=>failure("Trop de demandes. Réessayez dans dix minutes.",429);
const invalid=()=>failure("Code incorrect ou expiré. Vérifiez le dernier message reçu.",401);
const gmail=/^[a-z0-9]+(?:\.[a-z0-9]+)*(?:\+[a-z0-9._-]+)?@gmail\.com$/;
const lifetime=600000;
async function attempts(db:ReturnType<typeof getDb>,bucket:string,now:number){
  const [row]=await db.insert(walletAttempts).values({bucket,since:now,attempts:1})
    .onConflictDoUpdate({target:walletAttempts.bucket,set:{attempts:sql`${walletAttempts.attempts} + 1`}})
    .returning({count:walletAttempts.attempts});
  return row.count;
}
export async function POST(req:Request){
  if(req.headers.get("content-type")?.split(";")[0]!=="application/json"||Number(req.headers.get("content-length"))>1024)
    return failure("Requête invalide.");
  const body=await req.json().catch(()=>null) as {action?:string}|null;
  if(body?.action==="unsubscribe"){
    const link=z.object({token:z.string().regex(/^[a-f0-9]{64}$/)}).safeParse(body);
    if(!link.success)return failure("Lien invalide.");
    const removed=await getDb().update(profiles).set({subscribed:false})
      .where(eq(profiles.unsubscribe,link.data.token)).returning({ok:profiles.subscribed});
    return removed.length?reply({success:true}):failure("Lien invalide.");
  }
  if(body?.action==="status"){
    return reply({active:Boolean(await mailConfig())});
  }
  const parsed=input.safeParse(body);
  if(!parsed.success)return failure("Vérifiez votre adresse e-mail et les informations saisies.");
  const data=parsed.data,db=getDb(),now=Date.now(),address=data.email;
  const account=await hash("culture-parc:wallet:v1:"+address);
  const mailbox=gmail.test(address)?address.split("@")[0].split("+")[0].replaceAll(".","")+"@gmail.com":address;
  const bucket=await hash("mailbox:"+mailbox);
  await db.delete(walletAttempts).where(lt(walletAttempts.since,now-lifetime));
  const ip=req.headers.get("cf-connecting-ip");
  if(ip&&await attempts(db,await hash("origin:"+ip),now)>300)return slow();
  if(await attempts(db,bucket,now)>18)return slow();
  const config=await mailConfig();
  const [wallet]=await db.select().from(customerWallets).where(eq(customerWallets.account,account));
  // Until the sender is activated, only existing password wallets retain their original access.
  if(!config){
    if(data.action==="legacy"){
      if(!wallet||wallet.verifier==="gmail-v2"||wallet.verifier!==await hash("verifier:"+account+":"+data.proof))
        return failure("Adresse ou ancien mot de passe incorrect.",401);
      return reply({sealed:wallet.sealed});
    }
    return reply({unavailable:true,error:"L’envoi des codes n’est pas encore activé. Vous pouvez acheter en invité."},503);
  }
  if(data.action==="legacy")return failure("Vérifiez votre adresse avec un code de connexion.",403);
  if(!gmail.test(address)&&!wallet)return failure("Utilisez une adresse Gmail pour créer votre compte.");
  const secret=master();
  if(data.action==="send"){
    await db.delete(mailChallenges).where(lt(mailChallenges.expires,now));
    if(await attempts(db,"send:"+bucket,now)>5)return slow();
    const nonce=randomSecret(),code=newCode();
    const digest=await sign(secret,["otp",account,nonce,code].join("|"));
    const challenge={account,nonce,digest,expires:now+lifetime,tries:0};
    const inserted=await db.insert(mailChallenges).values(challenge).onConflictDoUpdate({
      target:mailChallenges.account,set:challenge,setWhere:lt(mailChallenges.expires,now+lifetime-60000)
    }).returning({nonce:mailChallenges.nonce});
    if(!inserted.length)return failure("Patientez une minute avant de demander un autre code.",429);
    try{
      await deliver(config,address,code);
      return reply({nonce});
    }catch{
      await db.delete(mailChallenges).where(and(eq(mailChallenges.account,account),eq(mailChallenges.nonce,nonce)));
      return failure("Envoi impossible pour le moment. Réessayez plus tard.",503);
    }
  }
  const valid=and(eq(mailChallenges.account,account),eq(mailChallenges.nonce,data.nonce),
    gt(mailChallenges.expires,now),lt(mailChallenges.tries,5));
  if(data.action==="migrate"){
    const proof=await hash("verifier:"+account+":"+data.proof);
    if(!wallet||wallet.verifier!==proof)return failure("Ancien mot de passe incorrect.",401);
    const used=await db.delete(mailChallenges).where(and(valid,eq(mailChallenges.digest,"migration"))).returning();
    if(!used.length)return invalid();
    const sealed=await protect(secret,"wallet:"+account,data.key);
    const updated=await db.update(customerWallets).set({sealed,verifier:"gmail-v2"})
      .where(and(eq(customerWallets.account,account),eq(customerWallets.verifier,proof))).returning();
    if(!updated.length)return invalid();
    return reply({key:data.key});
  }
  const digest=await sign(secret,["otp",account,data.nonce,data.code].join("|"));
  // Consume the matching challenge atomically. Concurrent requests cannot reuse it.
  const used=await db.delete(mailChallenges).where(and(valid,eq(mailChallenges.digest,digest))).returning();
  if(!used.length){
    await db.update(mailChallenges).set({tries:sql`${mailChallenges.tries} + 1`}).where(valid);
    return invalid();
  }
  if(wallet&&wallet.verifier!=="gmail-v2"){
    const nonce=randomSecret();
    await db.insert(mailChallenges).values({account,nonce,digest:"migration",expires:now+lifetime,tries:0}).onConflictDoNothing();
    return reply({sealed:wallet.sealed,nonce});
  }
  if(wallet)return reply({key:await reveal(secret,"wallet:"+account,wallet.sealed)});
  const key=randomSecret(),sealed=await protect(secret,"wallet:"+account,key);
  const created=await db.insert(customerWallets).values({account,verifier:"gmail-v2",sealed,created:now})
    .onConflictDoNothing().returning({id:customerWallets.account});
  return created.length?reply({key},201):invalid();
}

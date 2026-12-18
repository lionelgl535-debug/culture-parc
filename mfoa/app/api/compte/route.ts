import {getDb} from "@/db";
import {customerWallets,walletAttempts} from "@/db/schema";
import {and,eq,lt,sql} from "drizzle-orm";
import {z} from "zod";

export const dynamic="force-dynamic";
const digest=z.string().regex(/^[0-9a-f]{64}$/);
const input=z.object({account:digest,proof:digest,action:z.enum(["login","register"]),
  sealed:z.string().regex(/^[A-Za-z0-9+/]{80}$/).optional()}).strict();
const reply=(data:unknown,status=200)=>Response.json(data,{status,headers:{"Cache-Control":"private, no-store"}});
async function hash(text:string){
  const bytes=await crypto.subtle.digest("SHA-256",new TextEncoder().encode(text));
  return Array.from(new Uint8Array(bytes),n=>n.toString(16).padStart(2,"0")).join("");
}
async function attempts(db:ReturnType<typeof getDb>,bucket:string,now:number){
  const [row]=await db.insert(walletAttempts).values({bucket,since:now,attempts:1})
    .onConflictDoUpdate({target:walletAttempts.bucket,set:{attempts:sql`${walletAttempts.attempts} + 1`}})
    .returning({count:walletAttempts.attempts});
  return row.count;
}
export async function POST(req:Request){
  if(req.headers.get("content-type")?.split(";")[0]!=="application/json"||Number(req.headers.get("content-length"))>1024)
    return reply({error:"Requête invalide."},400);
  const parsed=input.safeParse(await req.json().catch(()=>null));
  if(!parsed.success||(parsed.data.action==="register"&&!parsed.data.sealed))return reply({error:"Requête invalide."},400);
  const {account,proof,action,sealed}=parsed.data;
  const db=getDb(),now=Date.now();
  const slow=()=>reply({error:"Trop de tentatives. Réessayez dans dix minutes."},429);
  await db.delete(walletAttempts).where(lt(walletAttempts.since,now-600000));
  const ip=req.headers.get("cf-connecting-ip");
  if(ip&&await attempts(db,await hash("origin:"+ip),now)>150)return slow();
  if(await attempts(db,account,now)>12)return slow();
  const verifier=await hash("verifier:"+account+":"+proof);
  if(action==="register"&&sealed){
    const rows=await db.insert(customerWallets).values({account,verifier,sealed,created:now})
      .onConflictDoNothing().returning({account:customerWallets.account});
    if(!rows.length)return reply({error:"Cette adresse est déjà utilisée. Connectez-vous à votre compte."},409);
  }else{
    const [wallet]=await db.select({sealed:customerWallets.sealed}).from(customerWallets)
      .where(and(eq(customerWallets.account,account),eq(customerWallets.verifier,verifier)));
    if(!wallet)return reply({error:"Adresse e-mail ou mot de passe incorrect."},401);
    await db.delete(walletAttempts).where(eq(walletAttempts.bucket,account));
    return reply(wallet);
  }
  return reply({sealed},201);
}

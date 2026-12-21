import {and,eq} from "drizzle-orm";
import {z} from "zod";
import {getDb} from "./index";
import {profiles,orders,customerWallets} from "./schema";
import {hash,protect,reveal,randomSecret} from "@/lib/mail-crypto";
import {master} from "@/lib/mail-server";
import {photoLimit,type Membership,type Profile} from "@/lib/profile";
import {sessionId,type Ticket,type Mode} from "@/lib/programme";
import countries from "@/lib/countries.json";

export class ProfileError extends Error {}
const safeText=z.string().trim().min(1).max(60).regex(/^[^\u0000-\u001f\u007f<>]+$/);
const photo=z.string().max(photoLimit).refine(value=>{
  if(value.length>photoLimit||!/^data:image\/jpeg;base64,[A-Za-z0-9+/]+={0,2}$/.test(value))return false;
  try{
    const bytes=atob(value.slice(value.indexOf(",")+1));
    if(!bytes.startsWith("\xff\xd8\xff")||!bytes.endsWith("\xff\xd9"))return false;
    const word=(i:number)=>bytes.charCodeAt(i)*256+bytes.charCodeAt(i+1);
    for(let i=2;i+9<bytes.length&&bytes.charCodeAt(i)===255;){
      const marker=bytes.charCodeAt(i+1),length=word(i+2);
      if(length<2||i+2+length>bytes.length)return false;
      if(marker===192||marker===194)return length>=11&&word(i+5)===word(i+7)&&[96,128,160,192].includes(word(i+5));
      i+=2+length;
    }
  }catch{return false}
  return false;
});
const input=z.object({
  createOnly:z.boolean().optional(),
  email:z.string().trim().toLowerCase().email().max(254),
  profile:z.object({photo:photo.nullable().optional(),firstName:safeText,lastName:safeText,country:z.string().length(2),city:safeText,
    phone:z.string().regex(/^\+[0-9]{6,15}$/),subscribed:z.boolean()}).strict()
});
export type Stored=Profile&{email:string};
export async function readProfile(row:typeof profiles.$inferSelect):Promise<Stored>{
  return {...JSON.parse(await reveal(master(),"profile:"+row.owner,row.encrypted)),subscribed:row.subscribed};
}
export async function saveProfile(owner:string,body:unknown){
  const result=input.safeParse(body);
  if(!result.success)throw new ProfileError("Vérifiez vos coordonnées.");
  const {email,profile}=result.data;
  const country=countries.find(c=>c.iso===profile.country);
  if(!country||!profile.phone.startsWith(country.dial)||profile.phone.length<country.dial.length+4||
    (country.iso==="CG"&&profile.phone.length!==13))throw new ProfileError("Vérifiez l’indicatif et le numéro de téléphone.");
  const account=await hash("culture-parc:wallet:v1:"+email);
  const db=getDb();
  const [wallet]=await db.select().from(customerWallets).where(eq(customerWallets.account,account));
  if(!wallet||wallet.verifier!=="gmail-v2"||await hash(await reveal(master(),"wallet:"+account,wallet.sealed))!==owner)
    throw new ProfileError("Reconnectez-vous pour enregistrer ce profil.");
  const [previous]=await db.select().from(profiles).where(eq(profiles.owner,owner));
  if(profile.photo===undefined&&previous&&!result.data.createOnly)profile.photo=(await readProfile(previous)).photo;
  const now=Date.now();
  const encrypted=await protect(master(),"profile:"+owner,JSON.stringify({...profile,email}));
  const fields={encrypted,subscribed:profile.subscribed,
    subscribedAt:previous?.subscribed===profile.subscribed?previous.subscribedAt:now,
    unsubscribe:previous?.subscribed===profile.subscribed?previous.unsubscribe:randomSecret()};
  const insert=db.insert(profiles).values({owner,joined:now,...fields});
  // A second sign-up must never replace an existing profile or its consent.
  if(result.data.createOnly){
    const created=await insert.onConflictDoNothing().returning({owner:profiles.owner});
    return created.length===0;
  }
  await insert.onConflictDoUpdate({target:profiles.owner,set:fields});
  return false;
}
export async function membership(owner:string,mode:Mode):Promise<Membership>{
  const db=getDb();
  const [row]=await db.select().from(profiles).where(eq(profiles.owner,owner));
  const empty={profile:null,purchases:0,visits:[],rewards:0,pending:false};
  if(!row)return empty;
  const {email:_,...profile}=await readProfile(row);
  const records=await db.select({booking:orders.booking,status:orders.status,reward:orders.reward}).from(orders)
    .where(and(eq(orders.owner,owner),eq(orders.mode,mode)));
  const visits=new Set<string>();
  let rewards=0,purchases=0,pending=false;
  for(const record of records){
    if(record.status==="pending"&&record.reward!==null)pending=true;
    if(record.status!==(mode==="demo"?"demo":mode==="sandbox"?"test":"paid"))continue;
    const entry=JSON.parse(record.booking) as Ticket["booking"];
    visits.add(sessionId(entry.city??"bz",entry.poster,entry.show));
    purchases++;
    if(record.reward!==null)rewards++;
  }
  return {profile,visits:[...visits],purchases,rewards,pending};
}

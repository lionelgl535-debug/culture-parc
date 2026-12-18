import {env} from "cloudflare:workers";
import {authorizeManager} from "@/lib/manager";
import {deliver,master} from "@/lib/mail-server";
import {protect,newCode} from "@/lib/mail-crypto";
import {mailSettings} from "@/db/schema";
import {getDb} from "@/db";
import {z} from "zod";

export const dynamic="force-dynamic";
const schema=z.object({
  url:z.string().trim().regex(/^https:\/\/script\.google\.com\/macros\/s\/[A-Za-z0-9_-]{20,220}\/exec$/),
  secret:z.string().regex(/^[0-9a-f]{64}$/)
}).strict();
const reply=(data:unknown,status=200)=>Response.json(data,{status,headers:{"Cache-Control":"private, no-store"}});
export async function POST(req:Request){
  const denied=await authorizeManager(req);
  if(denied)return denied;
  const config=schema.safeParse(await req.json().catch(()=>null));
  if(!config.success)return reply({error:"Vérifiez l’URL de l’application Web Google. Elle doit se terminer par /exec."},400);
  const email=(env as {MANAGER_EMAIL:string}).MANAGER_EMAIL.trim().toLowerCase();
  try{
    const encrypted=await protect(master(),"mail-settings",JSON.stringify(config.data));
    await deliver(config.data,email,newCode(),true);
    await getDb().insert(mailSettings).values({id:1,encrypted}).onConflictDoUpdate({target:mailSettings.id,set:{encrypted}});
    return reply({success:true});
  }catch{
    return reply({error:"Le test a échoué. Vérifiez le script, les autorisations Google et l’accès « Tout le monde » du déploiement."},502);
  }
}

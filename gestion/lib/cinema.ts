import {env} from "cloudflare:workers";
import {getChatGPTUser,requireChatGPTUser} from "@/app/chatgpt-auth";
import {signRequest} from "./bridge";
import {redirect} from "next/navigation";

const settings=env as {CINEMA_LINK_SECRET?:string,CINEMA_SERVICE_TOKEN?:string,MANAGER_EMAIL?:string};
export const cinemaOrigin=import.meta.env.DEV?"http://127.0.0.1:5173":"https://culture-parc-mfoa-cinema.lilac-basil-2353.chatgpt.site";
const authorized=(email:string)=>!!email&&settings.MANAGER_EMAIL?.trim().toLowerCase()===email.trim().toLowerCase();
export async function requireManager(path:string){
  const user=await requireChatGPTUser(path);
  if(!authorized(user.email))redirect("/connexion");
  return user;
}
export async function canManage(req:Request){
  if(req.headers.get("sec-fetch-site")==="cross-site")return false;
  if(req.method!=="GET"&&req.headers.get("X-Cinema-Admin")!=="1")return false;
  const user=await getChatGPTUser();
  return !!user&&authorized(user.email);
}
export const fail=(status=503)=>Response.json({error:status===403?"Accès réservé au gestionnaire.":"Billetterie indisponible. Réessayez dans un instant."},{status,headers:{"Cache-Control":"no-store"}});
export async function cinema(path:string,method:"GET"|"POST"|"PUT",body?:ArrayBuffer){
  const {CINEMA_LINK_SECRET:key,CINEMA_SERVICE_TOKEN:token}=settings;
  if(!key||!token)return fail();
  if(!/^\/api\/(gestion|planning|affiches(\?id=[a-f0-9-]{36})?)$/.test(path))return fail(403);
  try{
    const headers=new Headers({"OAI-Sites-Authorization":"Bearer "+token,"Content-Type":path==="/api/affiches"?"application/octet-stream":"application/json"});
    if(body){
      const signed=await signRequest(key,method,path,body);
      for(const [name,value] of Object.entries(signed))headers.set(name,value);
    }
    const result=await fetch(cinemaOrigin+path,{method,headers,body,redirect:"manual",signal:AbortSignal.timeout(18000)});
    const type=result.headers.get("Content-Type")??"";
    if(!type.startsWith("application/json")&&!/^image\/(png|jpeg|webp)/.test(type))return fail([403,413,415].includes(result.status)?result.status:503);
    return new Response(result.body,{status:result.status,headers:{"Content-Type":type,"Cache-Control":"private, no-store","X-Content-Type-Options":"nosniff"}});
  }catch{return fail()}
}
export function readCinema(payload:unknown){
  return cinema("/api/gestion","POST",new TextEncoder().encode(JSON.stringify(payload)).buffer);
}

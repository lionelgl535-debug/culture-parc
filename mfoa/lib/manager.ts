import {env} from "cloudflare:workers";
import {getChatGPTUser} from "@/app/chatgpt-auth";

export async function managerStatus(){
  const user=await getChatGPTUser();
  if(!user)return "anonymous";
  const email=(env as {MANAGER_EMAIL?:string}).MANAGER_EMAIL?.trim().toLowerCase();
  return email&&user.email.trim().toLowerCase()===email?"manager":"denied";
}

export async function authorizeManager(req:Request){
  const site=req.headers.get("sec-fetch-site");
  const origin=req.headers.get("origin");
  if(req.headers.get("X-Cinema-Admin")!=="1"||
     (site&&site!=="same-origin")||(origin&&origin!==new URL(req.url).origin)||
     await managerStatus()!=="manager"){
    return Response.json({error:"Accès réservé au gestionnaire."},{status:403,headers:{"Cache-Control":"no-store"}});
  }
}

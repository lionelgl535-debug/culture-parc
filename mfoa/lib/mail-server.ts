import {env} from "cloudflare:workers";
import {eq} from "drizzle-orm";
import {getDb} from "@/db";
import {mailSettings} from "@/db/schema";
import {protect,randomSecret,reveal,sign} from "@/lib/mail-crypto";

export type MailConfig={url:string,secret:string};
export function master(){
  const secret=(env as {CUSTOMER_MASTER?:string}).CUSTOMER_MASTER;
  if(!secret||secret.length<48)throw Error("Configuration indisponible");
  return secret;
}
export function hasInitialRelay(){
  return Boolean((env as {GMAIL_RELAY?:string}).GMAIL_RELAY);
}
let retryAfter=0;
export async function mailConfig():Promise<MailConfig|null>{
  const [setting]=await getDb().select().from(mailSettings).where(eq(mailSettings.id,1));
  // A sender changed in the dashboard takes precedence over the initial deployment.
  if(setting)return JSON.parse(await reveal(master(),"mail-settings",setting.encrypted));
  const initial=(env as {GMAIL_RELAY?:string}).GMAIL_RELAY;
  if(!initial)return null;
  const {url,secret}=JSON.parse(initial) as MailConfig;
  if(!/^https:\/\/script\.google\.com\/macros\/s\/[A-Za-z0-9_-]{20,220}\/exec$/.test(url)||!/^[0-9a-f]{64}$/.test(secret))
    throw Error("Configuration de l’expéditeur incorrecte.");
  // Never switch old accounts to codes until the Google project is authorized.
  if(Date.now()<retryAfter)return null;
  const config={url,secret};
  try{
    await callRelay(config,"check@example.com","000000","ready");
  }catch{
    retryAfter=Date.now()+15000;
    return null;
  }
  const encrypted=await protect(master(),"mail-settings",JSON.stringify(config));
  await getDb().insert(mailSettings).values({id:1,encrypted}).onConflictDoNothing();
  return config;
}
export async function deliver(config:MailConfig,email:string,code:string,check=false){
  return callRelay(config,email,code,check?"test":"login");
}
export async function sendCampaign(config:MailConfig,email:string,kind:"weekly"|"reminder",message:string){
  return callRelay(config,email,"000000",kind,message);
}
async function callRelay(config:MailConfig,email:string,code:string,kind:"test"|"login"|"ready"|"weekly"|"reminder",message?:string){
  const stamp=Date.now(),nonce=randomSecret();
  const signature=await sign(config.secret,[stamp,nonce,email,code,kind].join("|")+(message?"|"+message:""));
  const signal=AbortSignal.timeout(20000);
  let res=await fetch(config.url,{method:"POST",headers:{"Content-Type":"application/json"},
    body:JSON.stringify({stamp,nonce,email,code,kind,signature,message}),redirect:"manual",signal});
  // Apps Script ContentService redirects to a one-time Google-hosted result.
  if(res.status===302||res.status===303){
    const url=new URL(res.headers.get("Location")||"");
    if(url.origin!=="https://script.googleusercontent.com")throw Error("Déploiement Google privé");
    // Workers supports only "follow" and "manual". Never follow a second redirect.
    res=await fetch(url,{method:"GET",redirect:"manual",signal});
  }
  const expected=(kind==="ready"?"ready:":"sent:")+nonce;
  const answer=await res.text();
  if(answer==="quota")throw Error("quota");
  if(!res.ok||answer!==expected)throw Error("Envoi impossible");
}

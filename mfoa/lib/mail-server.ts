import {env} from "cloudflare:workers";
import {eq} from "drizzle-orm";
import {getDb} from "@/db";
import {mailSettings} from "@/db/schema";
import {randomSecret,reveal,sign} from "@/lib/mail-crypto";

export type MailConfig={url:string,secret:string};
export function master(){
  const secret=(env as {CUSTOMER_MASTER?:string}).CUSTOMER_MASTER;
  if(!secret||secret.length<48)throw Error("Configuration indisponible");
  return secret;
}
export async function mailConfig():Promise<MailConfig|null>{
  const [setting]=await getDb().select().from(mailSettings).where(eq(mailSettings.id,1));
  return setting?JSON.parse(await reveal(master(),"mail-settings",setting.encrypted)):null;
}
export async function deliver(config:MailConfig,email:string,code:string,check=false){
  const stamp=Date.now(),nonce=randomSecret(),kind=check?"test":"login";
  const signature=await sign(config.secret,[stamp,nonce,email,code,kind].join("|"));
  const signal=AbortSignal.timeout(20000);
  let res=await fetch(config.url,{method:"POST",headers:{"Content-Type":"application/json"},
    body:JSON.stringify({stamp,nonce,email,code,kind,signature}),redirect:"manual",signal});
  // Apps Script ContentService redirects to a one-time Google-hosted result.
  if(res.status===302||res.status===303){
    const url=new URL(res.headers.get("Location")||"");
    if(url.origin!=="https://script.googleusercontent.com")throw Error("Déploiement Google privé");
    res=await fetch(url,{redirect:"error",signal});
  }
  if(!res.ok||await res.text()!=="sent:"+nonce)throw Error("Envoi impossible");
}

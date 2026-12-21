export type Buyer={name:string,phone:string};
const utf8=new TextEncoder();

// Keep the contact encrypted in the order. The access token lives in the
// purchaser's browser. Use a domain-separated key, not the stored owner hash.
async function receiptKey(device:string){
  const key=await crypto.subtle.digest("SHA-256",utf8.encode("culture-parc:receipt:v1:"+device));
  return crypto.subtle.importKey("raw",key,"AES-GCM",false,["encrypt","decrypt"]);
}

export async function sealBuyer(buyer:Buyer,device:string,id:string){
  const iv=crypto.getRandomValues(new Uint8Array(12));
  const encrypted=await crypto.subtle.encrypt({name:"AES-GCM",iv,additionalData:utf8.encode(id)},
    await receiptKey(device),utf8.encode(JSON.stringify(buyer)));
  return btoa(String.fromCharCode(...iv,...new Uint8Array(encrypted)));
}

export async function readBuyer(encoded:string,device:string,id:string):Promise<Buyer>{
  const bytes=Uint8Array.from(atob(encoded),c=>c.charCodeAt(0));
  const clear=await crypto.subtle.decrypt({name:"AES-GCM",iv:bytes.slice(0,12),additionalData:utf8.encode(id)},
    await receiptKey(device),bytes.slice(12));
  return JSON.parse(new TextDecoder().decode(clear));
}

export function purchaseTime(timestamp:number){
  const options={timeZone:"Africa/Brazzaville"} as const;
  const date=new Intl.DateTimeFormat("fr-FR",{...options,dateStyle:"short"}).format(timestamp);
  const time=new Intl.DateTimeFormat("fr-FR",{...options,timeStyle:"medium"}).format(timestamp);
  return date+" à "+time+" (UTC+1)";
}

// The public gateway forwards checkout to the cinema host. Return to the same
// browser storage as the purchase, without accepting arbitrary redirect URLs.
export function paymentReturnUrl(requestUrl:string,requestedOrigin:unknown,id:string){
  const publicSite="https://culture-parc-yano.pages.dev";
  const target=new URL("/",requestedOrigin===publicSite?publicSite:requestUrl);
  target.searchParams.set("billet",id);
  return target.href;
}

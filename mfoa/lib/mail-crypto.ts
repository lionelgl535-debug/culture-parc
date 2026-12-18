const utf8=new TextEncoder();
const hex=(b:Uint8Array)=>Array.from(b,x=>x.toString(16).padStart(2,"0")).join("");
export const randomSecret=()=>hex(crypto.getRandomValues(new Uint8Array(32)));
export async function hash(text:string){
  return hex(new Uint8Array(await crypto.subtle.digest("SHA-256",utf8.encode(text))));
}
export async function sign(key:string,text:string){
  const secret=await crypto.subtle.importKey("raw",utf8.encode(key),{name:"HMAC",hash:"SHA-256"},false,["sign"]);
  return hex(new Uint8Array(await crypto.subtle.sign("HMAC",secret,utf8.encode(text))));
}
export function newCode(){
  // Discard the incomplete final range to avoid modulo bias.
  let n:number;
  do{n=crypto.getRandomValues(new Uint32Array(1))[0]}while(n>=4294000000);
  return String(n%1000000).padStart(6,"0");
}
async function aes(secret:string){
  const key=await crypto.subtle.digest("SHA-256",utf8.encode("culture-parc:protected:v1:"+secret));
  return crypto.subtle.importKey("raw",key,"AES-GCM",false,["encrypt","decrypt"]);
}
export async function protect(secret:string,label:string,raw:string){
  const iv=crypto.getRandomValues(new Uint8Array(12));
  const data=await crypto.subtle.encrypt({name:"AES-GCM",iv,additionalData:utf8.encode(label)},await aes(secret),utf8.encode(raw));
  return btoa(String.fromCharCode(...iv,...new Uint8Array(data)));
}
export async function reveal(secret:string,label:string,encoded:string){
  const bytes=Uint8Array.from(atob(encoded),c=>c.charCodeAt(0));
  const raw=await crypto.subtle.decrypt({name:"AES-GCM",iv:bytes.slice(0,12),additionalData:utf8.encode(label)},await aes(secret),bytes.slice(12));
  return new TextDecoder().decode(raw);
}

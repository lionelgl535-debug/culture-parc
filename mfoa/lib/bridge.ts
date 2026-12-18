// Authenticate the HTTP method, fixed endpoint and exact request body.
// Both sides use a separate, server-only key, never a browser session.
const encoder=new TextEncoder();
async function payload(method:string,path:string,stamp:string,body:ArrayBuffer){
  const digest=new Uint8Array(await crypto.subtle.digest("SHA-256",body));
  const hash=Array.from(digest,n=>n.toString(16).padStart(2,"0")).join("");
  return encoder.encode([method,path,stamp,hash].join("\n"));
}
const keyFor=(secret:string)=>crypto.subtle.importKey("raw",encoder.encode(secret),{name:"HMAC",hash:"SHA-256"},false,["sign","verify"]);
export async function signRequest(secret:string,method:string,path:string,body:ArrayBuffer){
  const stamp=String(Date.now());
  const signature=await crypto.subtle.sign("HMAC",await keyFor(secret),await payload(method,path,stamp,body));
  return {"X-Cinema-Time":stamp,"X-Cinema-Signature":btoa(String.fromCharCode(...new Uint8Array(signature)))};
}
export async function verifyRequest(req:Request,secret?:string){
  const stamp=req.headers.get("X-Cinema-Time")??"",sig=req.headers.get("X-Cinema-Signature")??"";
  if(!secret||!/^\d{13}$/.test(stamp)||Math.abs(Date.now()-Number(stamp))>60000||!/^[A-Za-z0-9+/]{43}=$/.test(sig))return false;
  if(Number(req.headers.get("content-length"))>5242880)return false;
  const body=await req.clone().arrayBuffer();
  return body.byteLength<=5242880&&crypto.subtle.verify("HMAC",await keyFor(secret),Uint8Array.from(atob(sig),c=>c.charCodeAt(0)),
    await payload(req.method,new URL(req.url).pathname,stamp,body));
}

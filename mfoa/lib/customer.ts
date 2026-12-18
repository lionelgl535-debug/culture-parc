const encoder=new TextEncoder();
const hex=(bytes:Uint8Array)=>Array.from(bytes,n=>n.toString(16).padStart(2,"0")).join("");
const sessionName="mfoa-customer-v1";
export type Customer={email:string,key:string,expires:number};

// The login proof and the encryption key are independent PBKDF2 blocks.
// The password and the wrapping key never leave the browser.
export async function accessWallet(address:string,password:string,register:boolean):Promise<Customer>{
  const email=address.trim().toLowerCase();
  if(email.length>254||!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email))throw Error("Adresse e-mail invalide.");
  if(password.length<10||password.length>256)throw Error("Utilisez entre 10 et 256 caractères.");
  const salt=encoder.encode("culture-parc:wallet:v1:"+email);
  const account=hex(new Uint8Array(await crypto.subtle.digest("SHA-256",salt)));
  const base=await crypto.subtle.importKey("raw",encoder.encode(password),"PBKDF2",false,["deriveBits"]);
  const material=await crypto.subtle.deriveBits({name:"PBKDF2",salt,iterations:600000,hash:"SHA-256"},base,512);
  const proof=hex(new Uint8Array(material,0,32));
  const wrapping=await crypto.subtle.importKey("raw",material.slice(32),"AES-GCM",false,["encrypt","decrypt"]);
  const additionalData=encoder.encode(account);
  let sealed:string|undefined;
  if(register){
    const iv=crypto.getRandomValues(new Uint8Array(12));
    const data=await crypto.subtle.encrypt({name:"AES-GCM",iv,additionalData},wrapping,crypto.getRandomValues(new Uint8Array(32)));
    sealed=btoa(String.fromCharCode(...iv,...new Uint8Array(data)));
  }
  const response=await fetch("/api/compte",{method:"POST",cache:"no-store",headers:{"Content-Type":"application/json"},
    body:JSON.stringify({action:register?"register":"login",account,proof,sealed})});
  const data=await response.json().catch(()=>null) as {sealed?:string,error?:string}|null;
  if(!response.ok||!data?.sealed)throw Error(data?.error||"Accès au compte momentanément indisponible.");
  const bytes=Uint8Array.from(atob(data.sealed),c=>c.charCodeAt(0));
  const raw=await crypto.subtle.decrypt({name:"AES-GCM",additionalData,iv:bytes.slice(0,12)},wrapping,bytes.slice(12));
  if(raw.byteLength!==32)throw Error("Impossible d’ouvrir les billets.");
  return {email,key:hex(new Uint8Array(raw)),expires:Date.now()+12*3600000};
}

export function currentCustomer():Customer|null{
  try{
    const saved=JSON.parse(sessionStorage.getItem(sessionName)||"null");
    if(saved?.expires>Date.now()&&typeof saved.email==="string"&&/^[a-f0-9]{64}$/.test(saved.key))return saved;
    sessionStorage.removeItem(sessionName);
  }catch{}
  return null;
}
export function saveCustomer(value:Customer|null){
  if(value)sessionStorage.setItem(sessionName,JSON.stringify(value));
  else sessionStorage.removeItem(sessionName);
}

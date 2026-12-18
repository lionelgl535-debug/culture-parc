const encoder=new TextEncoder();
const hex=(bytes:Uint8Array)=>Array.from(bytes,n=>n.toString(16).padStart(2,"0")).join("");
const sessionName="mfoa-customer-v2";
export type Customer={email:string,key:string,expires:number};

type Result={active?:boolean,key?:string,nonce?:string,sealed?:string,unavailable?:boolean,error?:string};
export async function accountRequest(input:Record<string,string>):Promise<Result>{
  const response=await fetch("/api/compte",{method:"POST",cache:"no-store",headers:{"Content-Type":"application/json"},body:JSON.stringify(input)});
  const data=await response.json().catch(()=>null) as Result|null;
  if(!data||(!response.ok&&!data.unavailable))throw Error(data?.error||"Accès au compte momentanément indisponible.");
  return data;
}

// Open a pre-verification wallet on this device once, without transmitting the old password.
export async function unlockOld(email:string,password:string,migration?:{nonce:string,sealed:string}):Promise<Result>{
  if(password.length<10||password.length>256)throw Error("Utilisez entre 10 et 256 caractères.");
  const salt=encoder.encode("culture-parc:wallet:v1:"+email);
  const account=hex(new Uint8Array(await crypto.subtle.digest("SHA-256",salt)));
  const base=await crypto.subtle.importKey("raw",encoder.encode(password),"PBKDF2",false,["deriveBits"]);
  const material=await crypto.subtle.deriveBits({name:"PBKDF2",salt,iterations:600000,hash:"SHA-256"},base,512);
  const proof=hex(new Uint8Array(material,0,32));
  const wrapping=await crypto.subtle.importKey("raw",material.slice(32),"AES-GCM",false,["encrypt","decrypt"]);
  const additionalData=encoder.encode(account);
  const {sealed}=migration||await accountRequest({action:"legacy",email,proof});
  if(!sealed)throw Error("Impossible de retrouver cet ancien compte.");
  const bytes=Uint8Array.from(atob(sealed),c=>c.charCodeAt(0));
  const raw=await crypto.subtle.decrypt({name:"AES-GCM",additionalData,iv:bytes.slice(0,12)},wrapping,bytes.slice(12))
    .catch(()=>{throw Error("Ancien mot de passe Culture Parc incorrect.")});
  if(raw.byteLength!==32)throw Error("Impossible d’ouvrir les billets.");
  const key=hex(new Uint8Array(raw));
  return migration?accountRequest({action:"migrate",email,nonce:migration.nonce,proof,key}):{key};
}

export function currentCustomer():Customer|null{
  try{
    sessionStorage.removeItem("mfoa-customer-v1");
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

"use client";
import {useEffect,useState} from "react";
import {Mail,ShieldCheck,LogIn,UserRoundPlus} from "lucide-react";
import {ProfileForm} from "./CustomerProfile";
import type {Profile} from "@/lib/profile";
import {accountRequest,unlockOld,saveCustomer,type Customer} from "@/lib/customer";

export default function CustomerAccess({onSuccess,busy,setBusy,back}:{onSuccess:(c:Customer,registration?:Profile)=>Promise<void>,busy:boolean,setBusy:(v:boolean)=>void,back?:()=>void}){
  const [step,setStep]=useState<"choice"|"login"|"signup">("choice");
  const [draft,setDraft]=useState<Profile>();
  const [email,setEmail]=useState(""),[error,setError]=useState(""),[nonce,setNonce]=useState("");
  const [migration,setMigration]=useState<{nonce:string,sealed:string}>();
  const [legacy,setLegacy]=useState(false),[unavailable,setUnavailable]=useState(false);
  useEffect(()=>{
    if(step!=="login")return;
    let current=true;
    accountRequest({action:"status"}).then(data=>{if(current&&data.active===false)setUnavailable(true)}).catch(()=>{});
    return ()=>{current=false};
  },[step]);
  const [seconds,setSeconds]=useState(0);
  const [code,setCode]=useState("");
  useEffect(()=>{
    if(!seconds)return;
    const timer=setTimeout(()=>setSeconds(seconds-1),1000);
    return ()=>clearTimeout(timer);
  },[seconds]);
  const old=legacy||!!migration;
  async function submit(action:"send"|"verify"|"unlock",password=""){
    if(busy)return;
    const address=email.trim().toLowerCase();
    setBusy(true);setError("");
    try{
      setEmail(address);
      if(action==="send"){
        const data=await accountRequest({action,email:address});
        if(data.unavailable){setUnavailable(true);setError(data.error||"Envoi indisponible.");return}
        if(!data.nonce)throw Error("Impossible d’envoyer le code.");
        setUnavailable(false);setNonce(data.nonce);setCode("");setSeconds(60);
        return;
      }
      const data=action==="unlock"?await unlockOld(address,password,migration):await accountRequest({action,email:address,nonce,code});
      if(data.nonce&&data.sealed){setMigration({nonce:data.nonce,sealed:data.sealed});setCode("");return}
      if(!data.key||!/^[a-f0-9]{64}$/.test(data.key))throw Error("Connexion impossible. Réessayez.");
      const customer={email:address,key:data.key,expires:Date.now()+12*3600000};
      saveCustomer(customer);
      await onSuccess(customer,step==="signup"?draft:undefined);
    }catch(e){
      setError(e instanceof Error&&!(e instanceof DOMException||e instanceof TypeError)?e.message:"Connexion impossible. Vérifiez votre connexion et les réglages du navigateur.");
    }finally{setBusy(false)}
  }
  function reset(){
    setError("");setNonce("");setMigration(undefined);setCode("");setLegacy(false);
  }
  function choose(){
    reset();setUnavailable(false);setStep("choice");
  }
  if(step==="choice")return <>
    <h2 id="dialog-title">Mon compte</h2>
    <p className="account-intro">Retrouvez vos billets et profitez de vos avantages fidélité.</p>
    <div className="access-options">
      <button className="primary full" onClick={()=>setStep("login")}><LogIn/>Me connecter</button>
      <button className="outline full" onClick={()=>setStep("signup")}><UserRoundPlus/>Créer mon compte</button>
    </div>
    {back&&<button type="button" className="back" onClick={back}>Continuer en invité</button>}
  </>;
  if(step==="signup"&&!nonce)return <ProfileForm email={email} initial={draft} busy={busy}
    registration={{changeEmail:value=>{setEmail(value);setError("")},error,back:choose}}
    save={profile=>{setDraft(profile);void submit("send")}}/>;
  return <>
    <h2 id="dialog-title">{old?"Retrouver mes billets":nonce?"Vérifier mon adresse":"Connexion par Gmail"}</h2>
    <p className="account-intro">{old?<>{migration?"Adresse vérifiée. Pour récupérer vos billets, saisissez une dernière fois votre ancien mot de passe Culture Parc.":"Saisissez votre ancien mot de passe Culture Parc."} N’utilisez jamais votre mot de passe Google.</>:nonce?<>Code envoyé à <strong>{email}</strong>. Il est valable 10 minutes. Pensez à vérifier les spams.</>:unavailable?"L’envoi des codes Gmail n’est pas encore activé. Vous pouvez acheter en invité ou accéder à votre ancien compte Culture Parc.":"Saisissez votre adresse Gmail pour recevoir un code de connexion à usage unique."}</p>
    <form className="access-form" onSubmit={e=>{
      e.preventDefault();
      const form=new FormData(e.currentTarget);
      if(unavailable&&!old&&!nonce){setError("");setLegacy(true);return}
      void submit(old?"unlock":nonce?"verify":"send",String(form.get("password")||""));
    }}>
      {old?<><label htmlFor="old-password">Ancien mot de passe Culture Parc</label>
        <input id="old-password" name="password" type="password" autoComplete="current-password" minLength={10} maxLength={256} required disabled={busy}/></>:nonce?<><label htmlFor="mail-code">Code à six chiffres</label>
        <input id="mail-code" type="text" inputMode="numeric" autoComplete="one-time-code" placeholder="000000" maxLength={6} pattern="[0-9]{6}" required value={code} onChange={e=>setCode(e.target.value.replace(/[^0-9]/g,"").slice(0,6))} disabled={busy}/></>:<>
        <label htmlFor="client-email">{unavailable?"Adresse de l’ancien compte":"Adresse Gmail"}</label>
        <input id="client-email" type="email" autoComplete="email" placeholder="vous@gmail.com" value={email} onChange={e=>{setEmail(e.target.value);setError("")}} required maxLength={254} readOnly={busy}/>
      </>}
      {error&&<p role="alert" className="notice">{error}</p>}
      <button className="primary full" disabled={busy||(!old&&!!nonce&&code.length!==6)}>{old||nonce?<ShieldCheck/>:<Mail/>}{busy?"Veuillez patienter…":old?"Retrouver mes billets":nonce?(step==="signup"?"Confirmer mon inscription":"Vérifier le code"):unavailable?"Accéder à mon ancien compte":"Recevoir mon code"}</button>
      {nonce&&!old&&<button type="button" className="back" disabled={busy||seconds>0} onClick={()=>submit("send")}>Renvoyer le code{seconds>0?" dans "+seconds+" s":""}</button>}
      {(nonce||old)&&<button type="button" className="back" disabled={busy} onClick={reset}>{step==="signup"?"Modifier mes informations":"Changer d’adresse"}</button>}
      {!nonce&&!old&&<button type="button" className="back" disabled={busy} onClick={choose}>Retour</button>}
    </form>
  </>
}

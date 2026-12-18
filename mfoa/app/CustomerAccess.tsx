"use client";
import {useState} from "react";
import {Eye,EyeOff,UserRound} from "lucide-react";
import {accessWallet,saveCustomer,type Customer} from "@/lib/customer";

export default function CustomerAccess({onSuccess,busy,setBusy,back}:{onSuccess:(c:Customer)=>void,busy:boolean,setBusy:(v:boolean)=>void,back?:()=>void}){
  const [register,setRegister]=useState(false),[visible,setVisible]=useState(false),[error,setError]=useState("");
  return <>
    <h2 id="dialog-title">{register?"Créer mon compte":"Se connecter"}</h2>
    <p className="account-intro">Retrouvez vos billets et vos reçus sur tous vos appareils.</p>
    <form className="access-form" onSubmit={async e=>{
      e.preventDefault();
      if(busy)return;
      const data=new FormData(e.currentTarget);
      const password=String(data.get("password"));
      if(register&&password!==data.get("confirm"))return setError("Les mots de passe ne correspondent pas.");
      setError("");setBusy(true);
      try{
        const customer=await accessWallet(String(data.get("email")),password,register);
        saveCustomer(customer);
        setBusy(false);
        onSuccess(customer);
      }catch(e){
        setError(e instanceof Error&&!(e instanceof DOMException||e instanceof TypeError)?e.message:"Connexion impossible. Vérifiez votre connexion et les réglages du navigateur.");
        setBusy(false);
      }
    }}>
      <label htmlFor="client-email">Adresse e-mail</label>
      <input id="client-email" name="email" type="email" autoComplete="username" placeholder="vous@exemple.com" required maxLength={254} readOnly={busy}/>
      <label htmlFor="client-password">Mot de passe</label>
      <div className="password-box">
        <input key={String(register)} id="client-password" type={visible?"text":"password"} name="password" autoComplete={register?"new-password":"current-password"} required minLength={10} maxLength={256} readOnly={busy} placeholder={register?"10 caractères minimum":""}/>
        <button type="button" className="iconbtn" aria-label={visible?"Masquer le mot de passe":"Afficher le mot de passe"} onClick={()=>setVisible(!visible)}>{visible?<EyeOff/>:<Eye/>}</button>
      </div>
      {register&&<>
        <label htmlFor="client-confirm">Confirmer le mot de passe</label>
        <input id="client-confirm" type={visible?"text":"password"} name="confirm" autoComplete="new-password" required minLength={10} maxLength={256} readOnly={busy}/>
        <p className="muted">Conservez votre mot de passe. Il protège vos billets et ne peut pas être réinitialisé par e-mail.</p>
      </>}
      {error&&<p role="alert" className="notice">{error}</p>}
      <button className="primary full" disabled={busy}><UserRound/>{busy?"Veuillez patienter…":register?"Créer mon compte":"Se connecter"}</button>
      <button className="back" type="button" disabled={busy} onClick={()=>{setRegister(!register);setError("");setVisible(false)}}>{register?"J’ai déjà un compte":"Créer mon compte"}</button>
      {back&&<button type="button" className="back" disabled={busy} onClick={back}>Continuer en invité</button>}
    </form>
  </>
}

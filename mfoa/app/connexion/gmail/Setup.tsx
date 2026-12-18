"use client";
import {useState} from "react";
import {Copy,Check,Send} from "lucide-react";
import {gmailScript} from "@/lib/gmail-script";
import {randomSecret} from "@/lib/mail-crypto";

export default function Setup({configured}:{configured:boolean}){
  const [enabled,setEnabled]=useState(configured),[busy,setBusy]=useState(false);
  const [secret,setSecret]=useState(""),[message,setMessage]=useState(""),[manual,setManual]=useState(false);
  async function copy(){
    const key=secret||randomSecret();
    setSecret(key);
    try{await navigator.clipboard.writeText(gmailScript(key));setManual(false)}
    catch{setManual(true)}
  }
  return <main className="wrap mail-setup">
    <h1>Codes de connexion Gmail</h1>
    {enabled?<><p><Check/> L’envoi des codes de connexion est activé.</p>
      {message&&<p role="status">{message}</p>}
      <button className="outline" onClick={()=>{setMessage("");setEnabled(false)}}>Changer d’expéditeur</button></>:<>
      <p>Utilisez le compte Google du cinéma. Le script envoie uniquement les codes et le message de test. Gardez cette page ouverte jusqu’à la fin.</p>
      <ol>
        <li>Copiez le script privé. Il contient une clé de signature. Gardez le projet Google privé et ne partagez jamais son code.
        <button className="outline" onClick={copy}>{secret&&!manual?<Check/>:<Copy/>}{secret&&!manual?"Script copié · Copier à nouveau":"Copier le script"}</button>
        {secret&&<details open={manual}><summary>Afficher le script privé</summary><textarea aria-label="Script privé" readOnly value={gmailScript(secret)} onFocus={e=>e.target.select()}/></details>}</li>
        <li>Ouvrez <a target="_blank" rel="noopener noreferrer" href="https://script.google.com/home/projects/create">un nouveau projet Google Apps Script</a>. Remplacez tout le contenu de Code.gs par le script, puis enregistrez.</li>
        <li>Choisissez <b>Déployer → Nouveau déploiement → Application Web</b>. Sélectionnez « Moi » pour l’exécution et « Tout le monde » pour l’accès à l’application Web. Seules les demandes signées par la billetterie peuvent déclencher un envoi.</li>
        <li>Déployez, autorisez l’envoi avec Google, puis copiez l’URL de l’application Web ici.</li>
      </ol>
      <form onSubmit={async e=>{
        e.preventDefault();if(!secret||busy)return;
        const url=new FormData(e.currentTarget).get("url");
        setBusy(true);setMessage("");
        try{
          const result=await fetch("/connexion/api/gmail",{method:"POST",headers:{"Content-Type":"application/json","X-Cinema-Admin":"1"},body:JSON.stringify({url,secret})});
          const data=await result.json() as {success?:boolean,error?:string};
          if(!result.ok||!data.success)setMessage(data.error||"Échec de la vérification.");
          else{setSecret("");setEnabled(true);setMessage("Le message de test a été envoyé à l’adresse de l’administrateur. Vérifiez aussi les spams.")}
        }catch{setMessage("Connexion impossible. Réessayez.")}
        finally{setBusy(false)}
      }}>
        <label htmlFor="url">URL du déploiement Google</label>
        <input required id="url" type="url" name="url" autoComplete="off" placeholder="https://script.google.com/macros/s/…/exec"/>
        <p>Un e-mail de test sera envoyé à l’administrateur avant l’activation.</p>
        {message&&<p role="alert" className="notice">{message}</p>}
        <button className="primary" disabled={!secret||busy}><Send/>{busy?"Test en cours…":"Tester et activer"}</button>
      </form></>}
  </main>
}

import {redirect} from "next/navigation";
import {managerStatus} from "@/lib/manager";
import {hasInitialRelay,mailConfig} from "@/lib/mail-server";
import Shell from "../Shell";
import Setup from "./Setup";

export const dynamic="force-dynamic";
export default async function Page(){
  if(await managerStatus()!=="manager")redirect("/connexion");
  const configured=Boolean(await mailConfig());
  if(!configured&&hasInitialRelay())return <Shell gmail><main className="wrap mail-setup">
    <h1>Codes de connexion Gmail</h1>
    <p>L’adresse du déploiement est enregistrée. Google n’a pas encore confirmé l’autorisation d’envoi ou le quota disponible.</p>
    <p>Dans Google Apps Script, ouvrez « Culture Parc Mfoa — Codes de connexion ». Sélectionnez <b>autoriserCultureParc</b>, puis cliquez sur <b>Exécuter</b> et autorisez l’envoi. Revenez ici après quelques secondes.</p>
    <a className="outline" href="/connexion/gmail">Vérifier l’activation</a>
  </main></Shell>;
  return <Shell gmail><Setup configured={configured}/></Shell>;
}

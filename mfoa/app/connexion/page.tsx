import {LockKeyhole} from "lucide-react";
import {Logo} from "../Brand";
import {chatGPTSignInPath,chatGPTSignOutPath} from "../chatgpt-auth";
import {managerStatus} from "@/lib/manager";
import {readCalendars} from "@/db/programming";
import Dashboard from "./dashboard/Dashboard";
import Shell from "./Shell";

export const dynamic="force-dynamic";
export default async function Login(){
  const status=await managerStatus();
  if(status==="manager")return <Shell><Dashboard initial={await readCalendars()}/></Shell>;
  const denied=status==="denied";
  return <main className="login-page"><div>
    <Logo/><h1>Espace de gestion</h1>
    <p>{denied?"Ce compte n’a pas accès à la gestion de Culture Parc.":"Connectez-vous avec votre compte administrateur pour gérer les séances et consulter les ventes."}</p>
    <a className="primary" href={denied?chatGPTSignOutPath("/connexion"):chatGPTSignInPath("/connexion")} target="_top">
      <LockKeyhole/>{denied?"Changer de compte":"Se connecter"}
    </a>
    <a className="back" href="/">Retour à la billetterie</a>
  </div></main>
}

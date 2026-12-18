import {LockKeyhole} from "lucide-react";
import {Logo} from "../Brand";
import {chatGPTSignInPath,chatGPTSignOutPath,getChatGPTUser} from "../chatgpt-auth";
export const dynamic="force-dynamic";
export default async function Login(){
  const user=await getChatGPTUser();
  return <main className="login-page"><div>
    <Logo/><h1>Espace de gestion</h1>
    <p>La programmation et les ventes sont réservées au compte propriétaire de Culture Parc.</p>
    <a className="primary" href={user?"/":chatGPTSignInPath("/")} target="_top"><LockKeyhole/>{user?"Accéder au tableau de bord":"Se connecter avec ChatGPT"}</a>
    {user&&<a href={chatGPTSignOutPath("/connexion")} target="_top" className="back">Changer de compte</a>}
  </div></main>
}

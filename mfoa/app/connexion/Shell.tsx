import {CalendarDays,ReceiptText,Mail,LogOut,ExternalLink} from "lucide-react";
import {chatGPTSignOutPath} from "../chatgpt-auth";
import {Logo} from "../Brand";
export default function Shell({sales=false,gmail=false,children}:{sales?:boolean,gmail?:boolean,children:React.ReactNode}){
  return <>
    <header><div className="wrap management-bar">
      <Logo/>
      <nav aria-label="Administration">
        <a href="/connexion" aria-current={!sales&&!gmail?"page":undefined} className={!sales&&!gmail?"active":""}><CalendarDays/>Programmation</a>
        <a href="/connexion/ventes" aria-current={sales?"page":undefined} className={sales?"active":""}><ReceiptText/>Ventes</a>
        <a href="/connexion/gmail" aria-current={gmail?"page":undefined} className={gmail?"active":""}><Mail/>Gmail</a>
      </nav>
      <a className="cinema-link" href="/programme" target="_blank" rel="noopener">Billetterie <ExternalLink/></a>
      <a className="exit-link" title="Se déconnecter" aria-label="Se déconnecter" href={chatGPTSignOutPath("/connexion")} target="_top"><LogOut/><span>Déconnexion</span></a>
    </div></header>
    {children}
  </>;
}

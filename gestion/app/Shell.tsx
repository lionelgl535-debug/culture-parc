import {CalendarDays,ReceiptText,LogOut,ExternalLink} from "lucide-react";
import {chatGPTSignOutPath} from "./chatgpt-auth";
import {cinemaOrigin} from "@/lib/cinema";
import {Logo} from "./Brand";
export default function Shell({sales=false,children}:{sales?:boolean,children:React.ReactNode}){
  return <>
    <header><div className="wrap management-bar">
      <Logo/>
      <nav aria-label="Administration">
        <a href="/" aria-current={!sales?"page":undefined} className={!sales?"active":""}><CalendarDays/>Programmation</a>
        <a href="/ventes" aria-current={sales?"page":undefined} className={sales?"active":""}><ReceiptText/>Ventes</a>
      </nav>
      <a className="cinema-link" href={cinemaOrigin+"/programme"} target="_blank" rel="noopener">Billetterie <ExternalLink/></a>
      <a className="exit-link" title="Se déconnecter" aria-label="Se déconnecter" href={chatGPTSignOutPath("/connexion")} target="_top"><LogOut/><span>Déconnexion</span></a>
    </div></header>
    {children}
  </>;
}

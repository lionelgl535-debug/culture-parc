import type { Metadata } from "next";
import "./globals.css";
import "./film-banner.css";
import "./cities.css";
import "./dashboard/dashboard.css";
import "./gestion.css";
export const metadata:Metadata={
  title:"Culture Parc · Administration",
  description:"Gestion privée des séances et des ventes de Culture Parc.",
  robots:{index:false,follow:false},
  icons:{icon:"/favicon.svg"}
};
export default function Layout({children}:{children:React.ReactNode}){
  return <html lang="fr"><body className="admin">{children}</body></html>;
}

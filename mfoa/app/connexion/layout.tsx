import "./dashboard/dashboard.css";
import "./gestion.css";
import "./gmail.css";
export const metadata={
  title:"Espace de gestion · Culture Parc",
  description:"Accès réservé à la gestion de Culture Parc.",
  robots:{index:false,follow:false}
};
export default function ManagementLayout({children}:{children:React.ReactNode}){
  return <div className="admin">{children}</div>;
}

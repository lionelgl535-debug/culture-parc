import {redirect} from "next/navigation";
import {managerStatus} from "@/lib/manager";
import Shell from "../Shell";
import Sales from "./Sales";
export const dynamic="force-dynamic";
export const metadata={title:"Ventes · Culture Parc"};
export default async function Page(){
  if(await managerStatus()!=="manager")redirect("/connexion");
  return <Shell sales><Sales/></Shell>;
}

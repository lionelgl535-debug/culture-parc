import {requireManager} from "@/lib/cinema";
import Shell from "../Shell";
import Sales from "./Sales";
export const dynamic="force-dynamic";
export const metadata={title:"Ventes · Culture Parc"};
export default async function Page(){
  await requireManager("/ventes");
  return <Shell sales><Sales/></Shell>;
}

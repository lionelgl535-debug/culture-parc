import {redirect} from "next/navigation";
import {managerStatus} from "@/lib/manager";
import {mailConfig} from "@/lib/mail-server";
import Shell from "../Shell";
import Setup from "./Setup";

export const dynamic="force-dynamic";
export default async function Page(){
  if(await managerStatus()!=="manager")redirect("/connexion");
  return <Shell gmail><Setup configured={Boolean(await mailConfig())}/></Shell>;
}

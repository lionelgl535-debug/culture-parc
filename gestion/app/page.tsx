import {readCinema,requireManager} from "@/lib/cinema";
import type {Calendars} from "@/lib/programme";
import Dashboard from "./dashboard/Dashboard";
import Shell from "./Shell";
export const dynamic="force-dynamic";
export default async function Home(){
  await requireManager("/");
  const response=await readCinema({action:"planning"});
  const calendars=response.ok?await response.json() as Calendars:null;
  return <Shell>{calendars?<Dashboard initial={calendars}/>:<main className="empty"><h1>Programme indisponible</h1><p>La connexion à la billetterie a été interrompue.</p><a className="primary" href="/">Réessayer</a></main>}</Shell>;
}

import Cinema from "../Cinema";
import {readCalendars} from "@/db/programming";
export const dynamic="force-dynamic";
export const metadata={title:"Programme de la semaine · Culture Parc Mfoa"};
export default async function Programme(){
  const calendars=await readCalendars();
  return <Cinema programmeActive calendars={calendars}/>;
}

import Cinema from "./Cinema";
import {cinemaDay} from "@/lib/programme";
import {readCalendars} from "@/db/programming";

export const dynamic="force-dynamic";
export default async function Home(){
  const calendars=await readCalendars();
  return <Cinema initialDay={cinemaDay()} calendars={calendars}/>;
}

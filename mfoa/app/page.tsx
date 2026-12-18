import Cinema from "./Cinema";
import {readCalendars} from "@/db/programming";

export const dynamic="force-dynamic";
export default async function Home(){
  const calendars=await readCalendars();
  return <Cinema calendars={calendars}/>;
}

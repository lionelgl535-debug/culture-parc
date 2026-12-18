import {and,eq} from "drizzle-orm";
import {getDb} from "@/db";
import {schedules} from "@/db/schema";
import {initialCalendar,type Calendar,type City} from "@/lib/programme";
import {env} from "cloudflare:workers";
import {verifyRequest} from "@/lib/bridge";

export async function calendarFor(city:City):Promise<Calendar>{
  const row=await getDb().select().from(schedules).where(eq(schedules.city,city)).get();
  return row?{...JSON.parse(row.programme),revision:row.revision}:initialCalendar(city);
}
export async function readCalendars(){
  const [bz,pn]=await Promise.all([calendarFor("bz"),calendarFor("pn")]);
  return {bz,pn};
}
export async function publish(city:City,calendar:Calendar){
  const {revision,...data}=calendar;
  const next={revision:revision+1,programme:JSON.stringify(data)};
  const db=getDb();
  const saved=revision===0
    ?await db.insert(schedules).values({city,...next}).onConflictDoNothing().returning()
    :await db.update(schedules).set(next).where(and(eq(schedules.city,city),eq(schedules.revision,revision))).returning();
  return saved.length?{...data,revision:next.revision}:null;
}
export function authorizedService(req:Request){
  return verifyRequest(req,(env as {CINEMA_LINK_SECRET?:string}).CINEMA_LINK_SECRET);
}

import {and,eq} from "drizzle-orm";
import {getDb} from "@/db";
import {schedules} from "@/db/schema";
import {initialCalendar,type Calendar,type City} from "@/lib/programme";
import {env} from "cloudflare:workers";
import {verifyRequest} from "@/lib/bridge";

export async function calendarFor(city:City):Promise<Calendar>{
  const row=await getDb().select().from(schedules).where(eq(schedules.city,city)).get();
  if(!row)return initialCalendar(city);
  const stored:Calendar={...JSON.parse(row.programme),revision:row.revision};
  // Replace only the old draft for the published week. Subsequent dashboard edits take priority.
  const oldWeek=stored.from==="2026-12-15"&&stored.to==="2026-12-20"&&row.revision<=11;
  const draft=city==="bz"&&row.revision===2&&stored.from==="2026-12-22"&&stored.to==="2026-12-27"&&
     stored.films.some(f=>f.id==="avengers"&&f.title==="Tempête");
  if(oldWeek||draft){
    const next=initialCalendar(city);
    const archived=stored.films.filter(f=>(draft&&f.title==="Tempête")||!next.films.some(v=>v.id===f.id))
      .map(f=>({...f,id:f.id==="avengers"?"b564eda1-d040-4e38-8c85-d9e136b009c1":f.id,shows:[]}));
    return {...next,revision:stored.revision,films:next.films.concat(archived)};
  }
  return stored;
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

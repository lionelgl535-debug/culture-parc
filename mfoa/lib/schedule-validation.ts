import {z} from "zod";
import {calendarDays,dayNumber,films,showDate,type Calendar} from "./programme";
const date=z.string().date().refine(s=>s>="2000-01-01"&&s<"2100-01-01");
const id=z.union([z.string().uuid(),z.string().refine(v=>["spiderman","violent","yopo","congo","hunger"].includes(v)||films.some(f=>f.id===v))]);
const imageUrl=z.string().regex(/^\/api\/affiches\?id=[a-f0-9-]{36}$/);
const position=z.number().min(0).max(100);
const film=z.object({
  id,title:z.string().trim().min(1).max(120),genre:z.string().trim().min(1).max(80),
  duration:z.union([z.literal(""),z.string().regex(/^[0-9]h[0-5]\d$/).refine(d=>d!=="0h00")]),
  summary:z.string().trim().max(2500).optional(),
  poster:imageUrl.optional(),
  banner:z.object({
    x:position,y:position,zoom:z.number().min(100).max(300),
    showTitle:z.boolean(),fit:z.boolean().optional(),image:imageUrl.optional()
  }).optional(),
  tag:z.enum(["","Première","Nouveauté"]),
  shows:z.array(z.object({date,time:z.string().regex(/^([01]\d|2[0-3]):[0-5]\d$/),version:z.enum(["VF","VOSTFR","VF 3D","Spectacle"])})).max(100)
});
export function parseCalendar(raw:unknown):Calendar|null{
  const result=z.object({from:date,to:date,revision:z.number().int().nonnegative(),films:z.array(film).max(100)}).safeParse(raw);
  if(!result.success)return null;
  const data=result.data;
  const dates=calendarDays(data);
  if(!dates.length||new Set(data.films.map(f=>f.id)).size!==data.films.length)return null;
  for(const f of data.films){
    if(!f.duration&&f.id!=="orchestre")return null;
    if(f.shows.some(s=>!dates.includes(s.date))||new Set(f.shows.map(s=>s.date+s.time)).size!==f.shows.length)return null;
  }
  return {...data,films:data.films.map(f=>({...f,shows:f.shows.map(s=>({...s,day:dayNumber(s.date)}))
    .sort((a,b)=>(showDate(a)+a.time).localeCompare(showDate(b)+b.time))}))};
}

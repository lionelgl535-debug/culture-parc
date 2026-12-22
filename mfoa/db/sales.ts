import {and,desc,gte,lt,sql,type SQL} from "drizzle-orm";
import {z} from "zod";
import {getDb} from "@/db";
import {settings,reconcilePayments} from "./payments";
import {orders} from "@/db/schema";
import {type Ticket,price} from "@/lib/programme";

const filters=z.object({
  city:z.enum(["","bz","pn"]).default(""),
  simulation:z.boolean().optional(),
  overview:z.boolean().default(false),
  from:z.union([z.string().date(),z.literal("")]).default(""),
  to:z.union([z.string().date(),z.literal("")]).default(""),
  search:z.string().trim().max(120).default(""),
  page:z.number().int().min(1).max(1000000).default(1)
}).refine(v=>!v.from||!v.to||v.to>=v.from);
const midnight=(date:string)=>Date.parse(date+"T00:00:00+01:00");
const pageSize=15;
export async function salesReport(raw:unknown){
  const input=filters.safeParse(raw);
  if(!input.success)return null;
  const {city,overview,from,to,search,page}=input.data;
  const testing=settings().mode!=="live";
  const simulation=input.data.simulation??testing;
  const delayed=simulation===testing?await reconcilePayments():false;
  const conditions:SQL[]=[simulation
    ?sql`((${orders.mode}='demo' and ${orders.status}='demo') or (${orders.mode}='sandbox' and ${orders.status}='test'))`
    :sql`(${orders.mode}='live' and ${orders.status}='paid')`];
  if(city)conditions.push(sql`coalesce(json_extract(${orders.booking},'$.city'),'bz')=${city}`);
  if(from)conditions.push(gte(orders.created,midnight(from)));
  if(to)conditions.push(lt(orders.created,midnight(to)+86400000));
  if(search)conditions.push(sql`(instr(lower(json_extract(${orders.booking},'$.title')),lower(${search}))>0 or instr(${orders.id},lower(${search}))>0)`);
  const where=and(...conditions);
  const db=getDb();
  const [[stats],rows]=await db.batch([
    db.select({
      count:sql<number>`count(*)`,
      tickets:sql<number>`coalesce(sum(json_extract(${orders.booking},'$.count')),0)`,
      total:sql<number>`coalesce(sum(${orders.total}),0)`,
      fees:sql<number>`coalesce(sum(json_extract(${orders.booking},'$.charges.fees')),0)`,
    }).from(orders).where(where),
    db.select({id:orders.id,mode:orders.mode,status:orders.status,total:orders.total,created:orders.created,booking:orders.booking})
      .from(orders).where(where).orderBy(desc(orders.created),desc(orders.id)).limit(overview?1:pageSize).offset((page-1)*pageSize)
  ]);
  return {simulation,delayed,stats,page,pageSize,rows:rows.map(({booking,...row})=>{
    // Explicit projection excludes the browser key, owner hash and encrypted buyer data.
    const {title,city,poster,posterUrl,show,count,qty,unitPrices,operator,charges,discount,seats}=JSON.parse(booking) as Ticket["booking"];
    return {...row,booking:{title,city:city??"bz",poster,posterUrl,show,count,qty,unitPrices:unitPrices??price,operator,charges,discount,seats}};
  })};
}

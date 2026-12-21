import {and,eq,sql} from "drizzle-orm";
import {getDb} from "./index";
import {profiles,deliveries} from "./schema";
import {readCalendars} from "./programming";
import {readProfile} from "./profiles";
import {mailConfig,sendCampaign} from "@/lib/mail-server";
import {campaignText,period,programmeText} from "@/lib/campaigns";

export async function campaignBatch(now=Date.now()){
  const db=getDb(),config=await mailConfig();
  if(!config)throw Error("Relais indisponible");
  const {monday,cutoff}=period(now);
  const listing=programmeText(await readCalendars(),now);
  const last=sql<number>`max(${profiles.subscribedAt},coalesce((select max(o.created) from orders o where o.owner=${profiles.owner} and o.status='paid' and o.mode='live'),0))`;
  const weekly=sql<string>`'week:'||${profiles.owner}||':'||${monday}`;
  const reminder=sql<string>`'reminder:'||${profiles.owner}||':'||${last}`;
  const due=sql<number>`(${last} <= ${cutoff} AND NOT EXISTS (SELECT 1 FROM customer_deliveries d WHERE d.id=${reminder}))`;
  const candidates=await db.select({owner:profiles.owner,weekly,reminder,due,token:profiles.unsubscribe}).from(profiles)
    .where(and(eq(profiles.subscribed,true),sql`(${due} OR (${listing?1:0}=1 AND NOT EXISTS (SELECT 1 FROM customer_deliveries d WHERE d.id=${weekly})))`))
    .orderBy(sql`${due} desc`,profiles.joined).limit(4);
  const result={sent:0,failed:0,quota:false,more:candidates.length>3,programme:!!listing};
  await Promise.all(candidates.slice(0,3).map(async c=>{
    const id=c.due?c.reminder:c.weekly;
    const inserted=await db.insert(deliveries).values({id,sent:now,state:"sending"}).onConflictDoNothing().returning();
    if(!inserted.length)return;
    try{
      const [current]=await db.select().from(profiles).where(and(eq(profiles.owner,c.owner),eq(profiles.subscribed,true),eq(profiles.unsubscribe,c.token)));
      if(!current){await db.delete(deliveries).where(eq(deliveries.id,id));return}
      const person=await readProfile(current);
      const text=campaignText(person.firstName,!!c.due,listing,c.token);
      await sendCampaign(config,person.email,c.due?"reminder":"weekly",text);
      if(c.due&&listing)await db.insert(deliveries).values({id:c.weekly,sent:now,state:"combined"}).onConflictDoNothing();
      await db.update(deliveries).set({state:"sent"}).where(eq(deliveries.id,id));
      result.sent++;
    }catch(e){
      if(e instanceof Error&&e.message==="quota"){
        result.quota=true;
        await db.delete(deliveries).where(eq(deliveries.id,id));
      }else{
        result.failed++;
        // A lost response may follow a successful delivery. Do not send it twice.
        await db.update(deliveries).set({state:"unconfirmed"}).where(eq(deliveries.id,id));
      }
    }
  }));
  return result;
}

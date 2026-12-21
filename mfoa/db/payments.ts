import {env} from "cloudflare:workers";
import {and,desc,eq,count} from "drizzle-orm";
import type {Mode} from "@/lib/programme";
import {orders} from "./schema";
import {getDb} from "./index";

export function settings(){
  const vars=env as {PAWAPAY_TOKEN?:string, PAWAPAY_MODE?:string};
  const mode:Mode=vars.PAWAPAY_MODE==="live"?"live":vars.PAWAPAY_MODE==="sandbox"?"sandbox":"demo";
  return {mode,token:vars.PAWAPAY_TOKEN,api:mode==="live"?"https://api.pawapay.io/v2":"https://api.sandbox.pawapay.io/v2"};
}
export async function provider(path:string,body?:unknown){
  const {token,api}=settings();
  const res=await fetch(api+path,{method:body?"POST":"GET",headers:{Authorization:"Bearer "+token,"Content-Type":"application/json"},body:body?JSON.stringify(body):undefined,signal:AbortSignal.timeout(12000)});
  if(!res.ok) throw Error("Payment service unavailable");
  return await res.json() as {redirectUrl?:string,status:string,data?:{depositId:string,status:string,currency:string,amount:string,country:string}};
}

type Payment=Pick<typeof orders.$inferSelect,"id"|"status"|"mode"|"total">;
export async function checkPayment(row:Payment){
  const {mode,token}=settings();
  if(row.status!=="pending"||row.mode!==mode||mode==="demo"||!token)return row.status;
  const result=await provider("/deposits/"+row.id);
  const data=result.data;
  if(result.status!=="FOUND"||!data||data.depositId!==row.id)return row.status;
  let status:string;
  if(data.status==="FAILED")status="failed";
  else if(data.status==="COMPLETED"&&data.currency==="XAF"&&Number(data.amount)===row.total&&data.country==="COG")
    status=mode==="live"?"paid":"test";
  else return row.status;
  const db=getDb();
  // A dashboard refresh and the customer's return can confirm the same payment.
  const changed=await db.update(orders).set({status,...(status==="failed"?{reward:null}:{})})
    .where(and(eq(orders.id,row.id),eq(orders.status,"pending"))).returning({status:orders.status});
  if(changed.length)return status;
  const [current]=await db.select({status:orders.status}).from(orders).where(eq(orders.id,row.id));
  return current?.status??row.status;
}

// Check the latest payment and rotate through earlier ones if the buyer closed
// the payment page. Only verified amounts can enter the sales report.
export async function reconcilePayments(){
  const {mode,token}=settings();
  if(mode==="demo"||!token)return false;
  const db=getDb();
  const pending=and(eq(orders.mode,mode),eq(orders.status,"pending"));
  const [stats]=await db.select({n:count()}).from(orders).where(pending);
  if(!stats.n)return false;
  const batch=(size:number,offset:number)=>db.select({id:orders.id,mode:orders.mode,status:orders.status,total:orders.total})
    .from(orders).where(pending).orderBy(desc(orders.created),desc(orders.id)).limit(size).offset(offset);
  const page=Math.floor(Date.now()/10000)%Math.max(1,Math.ceil((stats.n-1)/2));
  const rows=page===0?await batch(3,0):(await db.batch([batch(1,0),batch(2,1+page*2)])).flat();
  const results=await Promise.allSettled(rows.map(checkPayment));
  return results.some(r=>r.status==="rejected");
}

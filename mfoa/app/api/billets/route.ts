import {settings,provider,checkPayment} from "@/db/payments";
import {calendarFor} from "@/db/programming";
import { validCity, validSeats, calculate, sessionId, start, type Mode, type Ticket } from "@/lib/programme";
import { mobileNumber, operators } from "@/lib/mobile-money";
import {membership,saveProfile,ProfileError} from "@/db/profiles";
import {hasReward,fullName} from "@/lib/profile";
import {paymentReturnUrl,sealBuyer,readBuyer} from "@/lib/receipt";
import { orders } from "@/db/schema";
import { getDb } from "@/db";
import { and, desc, eq, sql } from "drizzle-orm";

export const dynamic="force-dynamic";
const reply=(data:unknown, status=200)=>Response.json(data,{status,headers:{"Cache-Control":"no-store"}});
const error=(message:string,status=400)=>reply({error:message},status);
async function ownerKey(req:Request){
  const value=req.headers.get("X-Cinema-Key");
  if(!value || !/^[0-9a-f]{64}$/.test(value)) return null;
  const hash=await crypto.subtle.digest("SHA-256",new TextEncoder().encode(value));
  return Array.from(new Uint8Array(hash),n=>n.toString(16).padStart(2,"0")).join("");
}
type Order=typeof orders.$inferSelect;
const ticket=(row:Order):Ticket=>({id:row.id,created:row.created,mode:row.mode as Mode,status:row.status as Ticket["status"],booking:JSON.parse(row.booking),total:row.total});
const inSession=(mode:Mode,session:string)=>sql`mode=${mode} and status in ('pending','paid','test','demo')
  and json_extract(booking,'$.session')=${session}`;
export async function GET(req:Request){
  const {mode}=settings();
  const db=getDb();
  const params=new URL(req.url).searchParams;
  if(params.get("seats")==="1"){
    const city=params.get("city"),film=params.get("film"),index=Number(params.get("show"));
    if(!validCity(city)||!film||!params.has("show")||!Number.isInteger(index))return error("Séance inconnue.");
    const calendar=await calendarFor(city);
    const show=calendar.films.find(f=>f.id===film)?.shows[index];
    if(!show||Number(params.get("revision"))!==calendar.revision)return error("Programme modifié. Rechargez la page.",409);
    const session=sessionId(city,film,show);
    const rows=await db.select({seats:sql<string>`json_extract(booking,'$.seats')`}).from(orders).where(inSession(mode,session));
    return reply({session,taken:rows.flatMap(r=>JSON.parse(r.seats))});
  }
  const owner=await ownerKey(req);
  if(!owner) return reply({mode});
  if(params.get("profile")==="1")return reply({mode,member:await membership(owner,mode)});
  const id=params.get("id"),offset=Number(params.get("offset")||0);
  if(!Number.isSafeInteger(offset)||offset<0)return error("Page invalide.");
  const rows=await db.select().from(orders).where(and(eq(orders.owner,owner),id?eq(orders.id,id):undefined))
    .orderBy(desc(orders.created),desc(orders.id)).limit(id?1:21).offset(id?0:offset);
  if(!id) return reply({tickets:rows.slice(0,20).map(ticket),more:rows.length>20,mode});
  const row=rows[0];
  if(!row) return error("Billet introuvable. Vérifiez le compte utilisé lors de l’achat.",404);
  try{row.status=await checkPayment(row)}
  catch{return error("Vérification indisponible. Réessayez depuis Mes billets avant tout nouveau paiement.",503)}
  return reply({ticket:ticket(row),mode});
}
export async function POST(req:Request){
  const owner=await ownerKey(req);
  if(!owner) return error("Accès à la billetterie impossible.",403);
  const body=await req.json().catch(()=>null);
  if(new URL(req.url).searchParams.get("profile")==="1"){
    let existingProfile;
    try{existingProfile=await saveProfile(owner,body)}catch(e){return error(e instanceof ProfileError?e.message:"Impossible d’enregistrer le profil.")}
    const {mode}=settings();
    return reply({mode,member:await membership(owner,mode),existingProfile});
  }
  const input=body as (Parameters<typeof calculate>[0] & {mode:Mode,id:string,seats?:unknown,session?:string,revision?:number,expectedTotal?:number,returnOrigin?:string,network?:string,phoneNumber?:string,buyerData?:string})|null;
  if(!input||!validCity(input.city))return error("Ville invalide.");
  const calendar=await calendarFor(input.city);
  if((input.revision??0)!==calendar.revision)return error("Le programme a changé. Rechargez la page et choisissez à nouveau votre séance.",409);
  const {mode,token}=settings();
  const member=await membership(owner,mode);
  const selected=calendar.films.find(f=>f.id===input.film)?.shows[input.show];
  const eligible=selected&&hasReward(member,sessionId(input.city,input.film,selected));
  const quote=calculate(input,calendar.films,!!eligible);
  if(!input||!quote||!(/^[a-f0-9]{8}-[a-f0-9]{4}-4[a-f0-9]{3}-[89ab][a-f0-9]{3}-[a-f0-9]{12}$/.test(input.id))) return error("Séance ou tarifs invalides.");
  const session=sessionId(input.city,input.film,quote.booking.show);
  if(input.session!==session)return error("La séance a changé. Rechargez le programme.",409);
  if(!validSeats(input.seats,quote.booking.count))return error("Choisissez un fauteuil différent par billet.");
  const seats=input.seats;
  if(input.mode!==mode) return error("Le mode de paiement a changé. Rechargez la page.",409);
  if((mode!=="demo"||input.expectedTotal!==undefined)&&input.expectedTotal!==quote.total)
    return error("Le montant a changé. Rechargez la page et vérifiez votre commande.",409);
  const {msisdn,network}=mobileNumber(input.phoneNumber);
  const carrier=mode==="demo"?input.network:network;
  const operator=carrier==="mtn"||carrier==="airtel"?operators[carrier].label:undefined;
  if(mode!=="demo"&&!msisdn) return error("Numéro Mobile Money invalide.");
  if(mode==="live" && start(quote.booking.show)<=Date.now()) return error("La séance a déjà commencé.");
  if(mode!=="demo"&&!token) return error("Le paiement mobile est momentanément indisponible.",503);
  let {buyerData}=input;
  if(buyerData!==undefined&&(typeof buyerData!=="string"||buyerData.length>1024||!/^[a-zA-Z0-9+/]+={0,2}$/.test(buyerData)))
    return error("Coordonnées du reçu invalides.");
  if(member.profile){
    const key=req.headers.get("X-Cinema-Key")!;
    let phone=mobileNumber(input.phoneNumber).formatted||member.profile.phone;
    if(mode==="demo"&&buyerData){
      try{phone=mobileNumber((await readBuyer(buyerData,key,input.id)).phone).formatted||phone}
      catch{return error("Coordonnées invalides.")}
    }
    buyerData=await sealBuyer({name:fullName(member.profile),phone},key,input.id);
  }
  const row={owner,reward:eligible?member.rewards+1:null,id:input.id,created:Date.now(),mode,total:quote.total,booking:JSON.stringify({...quote.booking,operator,buyerData,session,seats}),status:mode==="demo"?"demo":"pending"};
  const db=getDb();
  // One SQLite write statement checks and claims the whole group before starting payment.
  // Only failed payments release places. The selected columns follow the orders schema.
  const conflict=sql`exists (select 1 from orders, json_each(booking,'$.seats') as seat
    where ${inSession(mode,session)} and seat.value in (${sql.join(seats.map(s=>sql`${s}`),sql`,`)}))`;
  const inserted=await db.insert(orders).select(sql`
    select ${row.id},${row.owner},${row.mode},${row.status},${row.created},${row.total},${row.booking},${row.reward}
    where not ${conflict}`).onConflictDoNothing().returning();
  if(!inserted.length){
    const previous=await db.select({id:orders.id}).from(orders).where(eq(orders.id,row.id)).get();
    if(!previous&&await db.select({id:orders.id}).from(orders).where(conflict).limit(1).get())
      return reply({code:"SEAT_TAKEN",error:"Une place vient d’être prise. Choisissez un autre fauteuil."},409);
    return error("Achat déjà enregistré ou réduction en cours. Consultez votre historique.",409);
  }
  if(mode==="demo") return reply({ticket:ticket(row)});
  try{
    const result=await provider("/paymentpage",{
      depositId:row.id,phoneNumber:msisdn,returnUrl:paymentReturnUrl(req.url,input.returnOrigin,row.id),language:"FR",country:"COG",
      amountDetails:{amount:String(row.total),currency:"XAF"},customerMessage:"Culture Parc Mfoa",reason:"Billets de cinema"
    });
    if(!result.redirectUrl||new URL(result.redirectUrl).protocol!=="https:") throw Error("Payment page unavailable");
    return reply({url:result.redirectUrl});
  }catch{
    await db.update(orders).set({status:"failed",reward:null}).where(and(eq(orders.id,row.id),eq(orders.status,"pending")));
    return error("Impossible d’ouvrir le paiement mobile. Veuillez réessayer.",502);
  }
}

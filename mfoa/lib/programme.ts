export const venues = {
  bz: {city:"Brazzaville",name:"Culture Parc Mfoa",phone:"06 110 92 01"},
  pn: {city:"Pointe-Noire",name:"Culture Parc Ndjindji",phone:"06 110 92 92"},
} as const;
export type City = keyof typeof venues;
export const validCity=(id:unknown):id is City=>id==="bz"||id==="pn";
export const days = ["Mardi","Mercredi","Jeudi","Vendredi","Samedi","Dimanche"];
export const dayName = (day:number) => days[day-22];
export const format = (value:number) => new Intl.NumberFormat('fr-FR').format(value)+" FCFA";
export const price = [2500, 1000, 1500, 5000, 1500];
export const rates = ["Standard / Nouveauté","Enfant","Étudiant universitaire","Première","Lunettes 3D"];
export const notes = ["Tarif normal","De 3 à 11 ans","Sur présentation de la carte","Séances en première","Par paire"];
export type Show = {date?:string,day:number, time:string, version:string};
export type Banner={x:number,y:number,zoom:number,showTitle:boolean,fit?:boolean,image?:string};
export type Film = {poster?:string,banner?:Banner,summary?:string,id:string,title:string,genre:string,duration:string,tag:string,shows:Show[]};
function parseShows(schedule:string):Show[]{
  return schedule.trim().split(/\s+/).filter(Boolean).map(item=>{
    const [date,time,version="VF"]=item.split("/");
    return {day:Number(date),time,version:version==="3D"?"VF 3D":version};
  });
}
function film(id:string,title:string,genre:string,duration:string,tag:string,schedule:string):Film {
  return {id,title,genre,duration,tag,shows:parseShows(schedule)};
}
export const films = [
  film("avengers","Avengers : Doomsday","Action, aventure, science-fiction","2h31","","22/20:30 23/20:20/VOSTFR 24/16:40 25/17:10 26/12:10 26/15:10/3D 27/15:20"),
  film("angry","Angry Birds : La Grande Envolée","Action, aventure, animation","1h40","Nouveauté","25/15:00 26/10:00"),
  film("jumanji","Jumanji : Bienvenue dans notre monde","Action, aventure, comédie","2h30","Nouveauté","26/18:10 27/12:20"),
  film("dune","Dune : Troisième partie","Action, science-fiction, drame","2h37","","22/17:20 24/19:45 25/20:10 26/21:10"),
  film("chat","Le Chat chapeauté","Comédie, fantaisie","1h50","","23/15:00"),
  film("wildwood","Wildwood : La Prophétie de la forêt","Aventure, drame, animation","2h10","","24/14:00"),
  film("billie","Billie à la croisée des mondes","Aventure, comédie, animation","1h50","","22/15:00 27/10:00"),
  film("orchestre","L’Orchestre symphonique des enfants de Brazzaville","Spectacle","","","23/16:00/Spectacle"),
];
const localSchedules:Record<City,Record<string,string>>={
  bz:{chat:""},
  pn:{orchestre:"",avengers:"22/20:30 23/17:20 23/20:20/VOSTFR 24/16:40 25/17:10 26/12:10 26/15:10/3D 27/15:20"}
};
export function programmeFor(city:City,changes:Partial<Record<City,Record<string,string>>>={}){
  return films.map(f=>{
    const local=changes[city]?.[f.id]??localSchedules[city][f.id];
    return {...f,shows:local===undefined?f.shows:parseShows(local)};
  }).filter(f=>f.shows.length);
}
export const programmes={bz:programmeFor("bz"),pn:programmeFor("pn")};
export const categories=(f:Film,show?:Show)=>[...(f.tag==="Première"?[3]:f.id==="violent"?[0,2]:[0,1,2]),...(show?.version==="VF 3D"?[4]:[])];
export const seatCount=(qty:number[])=>qty.slice(0,4).reduce((n,x)=>n+x,0);
export const seatRows="ABCDEFGHIJKLM".split("");
export const seatBlocks=[6,9,6] as const;
export const seatNumbers=Array.from({length:seatBlocks.reduce((a,b)=>a+b,0)},(_,i)=>i+1);
const allSeats=new Set(seatRows.flatMap(row=>seatNumbers.map(n=>row+n)));
export function validSeats(value:unknown,count:number):value is string[]{
  return Array.isArray(value)&&value.length===count&&new Set(value).size===count&&value.every(s=>allSeats.has(s));
}
export const start=(s:Show)=>Date.parse(showDate(s)+"T"+s.time+":00+01:00");
export type Purchase={city:City,film:string,show:number,qty:number[]};
export type Mode="demo"|"sandbox"|"live";
// Un seul forfait par commande. Arrondi au franc le plus proche, demi-franc vers le haut.
export function paymentBreakdown(subtotal:number){
  const fixed=subtotal<=10000?50:100;
  const fees=Math.round(subtotal*35/1000)+fixed;
  return {subtotal,fixed,fees};
}
export type Ticket={id:string,created:number,mode:Mode,status:"demo"|"pending"|"paid"|"failed"|"test",total:number,booking:{seats?:string[],session?:string,discount?:number,buyerData?:string,unitPrices?:number[],charges?:ReturnType<typeof paymentBreakdown>,operator?:string,city?:City,title:string,show:Show,qty:number[],count:number,poster:string,posterUrl?:string}};
export function sessionId(city:City,id:string,show:Show){
  return JSON.stringify([city,id,showDate(show),show.time]);
}
export function calculate(input:Purchase,catalogue?:Film[],reward=false){
  if(!validCity(input.city)) return null;
  const f=(catalogue??programmes[input.city]).find(f=>f.id===input.film);
  const {qty,show}=input;
  if(!f || !Number.isInteger(show) || !f.shows[show] || !Array.isArray(qty) || qty.length!==price.length) return null;
  const allowed=categories(f,f.shows[show]);
  if(qty.some((n,i)=>!Number.isInteger(n) || n<0 || n>10 || (n>0&&!allowed.includes(i)))) return null;
  const count=seatCount(qty);
  if(count<1||count>10||qty[4]>count) return null;
  const discount=reward?Math.max(...qty.slice(0,4).map((n,i)=>n?price[i]:0))/2:0;
  const charges=paymentBreakdown(qty.reduce((n,x,i)=>n+x*price[i],0)-discount);
  return {total:charges.subtotal+charges.fees,booking:{discount,charges,unitPrices:price,city:input.city,title:f.title,show:f.shows[show],qty,count,poster:f.id,posterUrl:f.poster}};
}

export type Calendar={from:string,to:string,revision:number,films:Film[]};
export type Calendars=Record<City,Calendar>;
export const showDate=(s:Show)=>s.date??"2026-12-"+s.day;
export function shiftDate(date:string,n:number){
  return new Date(Date.parse(date)+86400000*n).toISOString().slice(0,10);
}
export function calendarDays({from,to}:Pick<Calendar,"from"|"to">){
  const length=(Date.parse(to)-Date.parse(from))/86400000+1;
  return length>0&&length<=7?Array.from({length},(_,i)=>shiftDate(from,i)):[];
}
// Both cinemas use Congo time, including when the visitor is abroad.
const cinemaDate=new Intl.DateTimeFormat("sv-SE",{timeZone:"Africa/Brazzaville"});
export const cinemaDay=(now=Date.now())=>cinemaDate.format(now);
export const availableDays=(calendar:Pick<Calendar,"from"|"to">,today:string)=>
  calendarDays(calendar).filter(date=>date>=today);
export const dayNumber=(date:string)=>Number(date.slice(-2));
export function dateLabel(date:string,options:Intl.DateTimeFormatOptions){
  const label=new Intl.DateTimeFormat("fr-FR",{timeZone:"UTC",...options}).format(new Date(date));
  return label[0].toUpperCase()+label.slice(1);
}
export const weekday=(date:string)=>dateLabel(date,{weekday:"long"});
export const longDate=(date:string)=>dateLabel(date,{weekday:"long",day:"numeric",month:"long",year:"numeric"});
export function rangeText({from,to}:Calendar,compact=false){
  const sameYear=from.slice(0,4)===to.slice(0,4),sameMonth=from.slice(0,7)===to.slice(0,7);
  const month=compact?"short":"long";
  const end=dateLabel(to,{day:"numeric",month,year:compact&&sameYear?undefined:"numeric"});
  if(from===to)return "Le "+end;
  return "Du "+dateLabel(from,{day:"numeric",month:sameMonth?undefined:month,year:sameYear?undefined:"numeric"})+" au "+end;
}
export function posterFor(f:{id:string,poster?:string}){
  if(!f.poster&&["angry","jumanji","billie","orchestre"].includes(f.id))return "/posters/"+f.id+".svg";
  return f.poster||([...films.map(v=>v.id),"spiderman","violent","yopo","congo","hunger"].includes(f.id)?"/posters/"+f.id+".jpg":"/cinema-placeholder.svg");
}
export function initialCalendar(city:City):Calendar{
  return {from:"2026-12-22",to:"2026-12-27",revision:0,films:programmes[city].map(f=>({...f,shows:f.shows.map(s=>({...s,date:showDate(s)}))}))};
}
export function moveCalendar(calendar:Calendar,from:string,to:string){
  const next=calendarDays({from,to});
  const old=calendarDays(calendar);
  if(!next.length)throw Error("Choisissez une période de 1 à 7 jours.");
  return {...calendar,from,to,films:calendar.films.map(f=>({...f,shows:f.shows.map(s=>{
    const date=next[old.indexOf(showDate(s))];
    if(!date)throw Error("Une séance dépasse la nouvelle période. Déplacez-la ou retirez-la avant de raccourcir le calendrier.");
    return {...s,date,day:dayNumber(date)};
  })}))};
}

import {showDate,start,venues,shiftDate,weekday,type Calendars,type City} from "./programme";

const day=86400000;
export function period(now:number){
  const local=new Date(now+3600000);
  const today=local.toISOString().slice(0,10);
  return {monday:shiftDate(today,-((local.getUTCDay()+6)%7)),cutoff:now-14*day};
}
export function programmeText(calendars:Calendars,now:number){
  const lines:string[]=[];
  for(const city of ["bz","pn"] as City[]){
    const films=calendars[city].films.flatMap(f=>{
      const times=f.shows.filter(s=>start(s)>now&&start(s)<now+7*day).sort((a,b)=>start(a)-start(b))
        .map(s=>weekday(showDate(s))+" "+showDate(s).slice(-2)+" à "+s.time.replace(":","h")+" ("+s.version+")");
      return times.length?[f.title+" — "+times.join(", ")]:[];
    });
    if(films.length)lines.push(venues[city].city+" · "+venues[city].name+"\n"+films.join("\n"));
  }
  return lines.join("\n\n");
}
export function campaignText(first:string,reminder:boolean,listing:string,token:string){
  const site="https://culture-parc-yano.pages.dev";
  const intro=reminder?"Cela fait deux semaines ou plus que vous n’avez pas acheté de billet. Une envie de cinéma ?":"Voici vos prochaines séances à Culture Parc.";
  return [
    "Bonjour "+first+",",intro,listing,
    "Choisir ma séance et acheter mon ticket\n"+site+"/programme",
    "Après cinq séances achetées, profitez de 50 % de réduction sur une place à la sixième séance.",
    "Culture Parc Mfoa",
    "Vous recevez cet e-mail car vous êtes abonné au programme de Culture Parc.\nSe désinscrire : "+site+"/#desabonnement="+token,
  ].filter(Boolean).join("\n\n");
}

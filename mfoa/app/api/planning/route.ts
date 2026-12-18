import {authorizedService,publish} from "@/db/programming";
import {parseCalendar} from "@/lib/schedule-validation";
import {validCity} from "@/lib/programme";
export const dynamic="force-dynamic";
export async function PUT(request:Request){
  if(!await authorizedService(request))return Response.json({error:"Accès réservé au gestionnaire."},{status:403});
  const body=await request.json().catch(()=>null) as {calendar?:unknown,city?:unknown}|null;
  const calendar=parseCalendar(body?.calendar);
  if(!calendar||!validCity(body?.city))return Response.json({error:"Vérifiez les films, la durée et les séances du calendrier."},{status:400});
  const saved=await publish(body.city,calendar);
  return saved?Response.json(saved):Response.json({error:"Le programme a changé dans une autre fenêtre. Rechargez la page avant de republier."},{status:409});
}

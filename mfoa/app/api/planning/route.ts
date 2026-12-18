import {updateCalendar} from "@/lib/updateCalendar";
import {authorizedService} from "@/db/programming";
export const dynamic="force-dynamic";
export async function PUT(request:Request){
  if(!await authorizedService(request))return Response.json({error:"Accès réservé au gestionnaire."},{status:403});
  return updateCalendar(request);
}

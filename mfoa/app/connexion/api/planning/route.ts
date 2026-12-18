import {updateCalendar} from "@/lib/updateCalendar";
import {authorizeManager} from "@/lib/manager";
export const dynamic="force-dynamic";
export async function PUT(req:Request){
  const denied=await authorizeManager(req);
  if(denied)return denied;
  if(Number(req.headers.get("content-length"))>1500000)return new Response(null,{status:413});
  return updateCalendar(req);
}

import {canManage,fail,readCinema} from "@/lib/cinema";
export const dynamic="force-dynamic";
export async function POST(req:Request){
  if(!await canManage(req))return fail(403);
  if(Number(req.headers.get("Content-Length"))>4096)return fail(413);
  const filters=await req.json().catch(()=>null);
  if(!filters)return fail(400);
  return readCinema({action:"sales",filters});
}

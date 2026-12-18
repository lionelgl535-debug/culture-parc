import {canManage,cinema,fail} from "@/lib/cinema";
export const dynamic="force-dynamic";
export async function PUT(req:Request){
  if(!await canManage(req))return fail(403);
  if(Number(req.headers.get("Content-Length"))>1500000)return fail(413);
  return cinema("/api/planning","PUT",await req.arrayBuffer());
}

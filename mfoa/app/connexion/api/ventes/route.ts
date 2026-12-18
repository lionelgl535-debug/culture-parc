import {authorizeManager} from "@/lib/manager";
import {salesReport} from "@/db/sales";
export const dynamic="force-dynamic";
export async function POST(req:Request){
  const denied=await authorizeManager(req);
  if(denied)return denied;
  if(Number(req.headers.get("content-length"))>4096)return new Response(null,{status:413});
  const report=await salesReport(await req.json().catch(()=>null));
  return Response.json(report??{error:"Filtres invalides."},{status:report?200:400,headers:{"Cache-Control":"private, no-store"}});
}

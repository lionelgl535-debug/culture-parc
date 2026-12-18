import {authorizedService,readCalendars} from "@/db/programming";
import {salesReport} from "@/db/sales";
export const dynamic="force-dynamic";
export async function POST(req:Request){
  if(!await authorizedService(req))return new Response(null,{status:403});
  const body=await req.json().catch(()=>null) as {action?:string,filters?:unknown}|null;
  const data=body?.action==="planning"?await readCalendars():body?.action==="sales"?await salesReport(body.filters):null;
  if(!data)return Response.json({error:"Filtres invalides."},{status:400});
  return Response.json(data,{headers:{"Cache-Control":"private, no-store"}});
}

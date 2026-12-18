import {canManage,cinema,fail} from "@/lib/cinema";
export const dynamic="force-dynamic";
export async function POST(req:Request){
  if(!await canManage(req))return fail(403);
  if(Number(req.headers.get("Content-Length"))>5242880)return fail(413);
  return cinema("/api/affiches","POST",await req.arrayBuffer());
}
export async function GET(req:Request){
  if(!await canManage(req))return fail(403);
  const id=new URL(req.url).searchParams.get("id");
  if(!id||!/^[-a-f0-9]{36}$/.test(id))return new Response(null,{status:400});
  return cinema("/api/affiches?id="+id,"GET");
}

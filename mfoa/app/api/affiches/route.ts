import {storePoster} from "@/lib/storePoster";
import {env} from "cloudflare:workers";
import {authorizedService} from "@/db/programming";
export const dynamic="force-dynamic";
export async function GET(req:Request){
  const id=new URL(req.url).searchParams.get("id");
  if(!id||!/^[-a-f0-9]{36}$/.test(id))return new Response(null,{status:400});
  const image=await env.BUCKET?.get("posters/"+id);
  if(!image)return new Response(null,{status:404});
  return new Response(image.body,{headers:{"Content-Type":image.httpMetadata?.contentType??"application/octet-stream","Cache-Control":"public,max-age=31536000,immutable","X-Content-Type-Options":"nosniff"}});
}
export async function POST(req:Request){
  if(!await authorizedService(req))return new Response(null,{status:403});
  return storePoster(req);
}

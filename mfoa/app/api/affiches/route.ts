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
  if(!env.BUCKET)return new Response(null,{status:503});
  const max=5*1024*1024;
  if(Number(req.headers.get("content-length"))>max)return new Response(null,{status:413});
  const bytes=new Uint8Array(await req.arrayBuffer());
  if(bytes.length>max)return new Response(null,{status:413});
  const head=String.fromCharCode(...bytes.slice(0,12));
  const contentType=head.startsWith("\xff\xd8\xff")?"image/jpeg":head.startsWith("\x89PNG\r\n\x1a\n")?"image/png":head.startsWith("RIFF")&&head.endsWith("WEBP")?"image/webp":null;
  if(!contentType)return new Response(null,{status:415});
  const id=crypto.randomUUID();
  await env.BUCKET.put("posters/"+id,bytes,{httpMetadata:{contentType}});
  return Response.json({url:"/api/affiches?id="+id});
}

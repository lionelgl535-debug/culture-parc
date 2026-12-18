import {env} from "cloudflare:workers";

export async function storePoster(req:Request){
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

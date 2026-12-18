import {storePoster} from "@/lib/storePoster";
import {authorizeManager} from "@/lib/manager";
export const dynamic="force-dynamic";
export async function POST(req:Request){
  const denied=await authorizeManager(req);
  if(denied)return denied;
  return storePoster(req);
}

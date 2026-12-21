import {readCinema} from "@/lib/cinema";
export const dynamic="force-dynamic";

// Only the owner-private Site's unattended runner calls this endpoint. It accepts
// neither addresses nor message content. The box office enforces eligibility.
export async function POST(req:Request){
  if(req.headers.has("Origin")||req.headers.has("Sec-Fetch-Site")||req.headers.get("X-Cinema-Task")!=="daily")
    return new Response(null,{status:403});
  return readCinema({action:"campaigns"});
}

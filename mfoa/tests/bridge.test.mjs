import {test} from "node:test";
import assert from "node:assert/strict";
import {signRequest,verifyRequest} from "../lib/bridge.ts";
test("Seul le serveur de gestion peut demander les ventes ou publier un programme",async()=>{
  const secret=crypto.randomUUID();
  const path="/api/gestion",body="{}";
  const headers=await signRequest(secret,"POST",path,new TextEncoder().encode(body).buffer);
  const request=(overrides={},url=path)=>new Request("https://test.invalid"+url,{method:"POST",body,headers,...overrides});
  assert.equal(await verifyRequest(request(),secret),true);
  for(const req of [request({body:"[]"}),request({method:"PUT"}),request({}, "/api/planning"),request({headers:{}}),request({headers:{...headers,"X-Cinema-Time":"0000000000000"}})]){
    assert.equal(await verifyRequest(req,secret),false);
  }
  assert.equal(await verifyRequest(request(),undefined),false);
  assert.equal(await verifyRequest(request(),"autre"),false);
});

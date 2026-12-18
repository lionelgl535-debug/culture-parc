import assert from "node:assert/strict";
import {test} from "node:test";
import {sealBuyer,readBuyer,purchaseTime} from "../lib/receipt.ts";

test("Coordonnées chiffrées et liées à la commande et à l’appareil",async()=>{
  const buyer={name:"Démo Cinéma",phone:"+242 06 000 00 00"};
  const data=await sealBuyer(buyer,"owner","order");
  assert(!data.includes(buyer.phone));
  assert.notEqual(await sealBuyer(buyer,"owner","order"),data);
  assert.deepEqual(await readBuyer(data,"owner","order"),buyer);
  await assert.rejects(readBuyer(data,"owner","other"));
  await assert.rejects(readBuyer(data,"other","order"));
});
test("Date et heure locales de l’achat, même lors du changement de jour",()=>{
  assert.equal(purchaseTime(Date.parse("2026-12-18T23:15:49Z")),"19/12/2026 à 00:15:49 (UTC+1)");
});

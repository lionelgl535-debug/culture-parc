import {test} from "node:test";
import assert from "node:assert/strict";
import {accessWallet} from "../lib/customer.ts";
import {sealBuyer,readBuyer} from "../lib/receipt.ts";

test("Un client retrouve la clé de ses reçus sur un autre appareil",async t=>{
  const password="un mot de passe de test";
  const address="client@example.com";
  let registered;
  t.mock.method(globalThis,"fetch",async (path,opts)=>{
    assert.equal(path,"/api/compte");
    const payload=JSON.parse(opts.body);
    assert.ok(!opts.body.includes(password)&&!opts.body.includes(address));
    if(payload.action==="register")registered=payload;
    // Even if the server releases the encrypted wallet, a wrong password cannot unlock it.
    return Response.json({sealed:registered.sealed});
  });
  const first=await accessWallet(address,password,true);
  assert.equal(registered.sealed.length,80);
  assert.ok(!JSON.stringify(registered).includes(first.key));
  const buyer={name:"Client",phone:"+242 06 000 00 00"};
  const sealed=await sealBuyer(buyer,first.key,"id-1");
  const next=await accessWallet(" CLIENT@Example.com ",password,false);
  assert.deepEqual(await readBuyer(sealed,next.key,"id-1"),buyer);
  await assert.rejects(accessWallet(address,password+"!",false));
  await assert.rejects(accessWallet("autre@example.com",password,false));
});
test("Adresse et longueur du mot de passe contrôlées avant l’envoi",async()=>{
  await assert.rejects(accessWallet("incorrect","long-passphrase",true),/e-mail/);
  await assert.rejects(accessWallet("client@example.net","court",true),/10/);
});

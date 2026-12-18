import assert from "node:assert/strict";
import {test} from "node:test";
import {mobileNumber} from "../lib/mobile-money.ts";

test("Détection immédiate du préfixe",()=>{
  for(const [prefix,network] of [["06","mtn"],["05","airtel"],["04","airtel"]]){
    const partial=mobileNumber(prefix);
    assert.equal(partial.network,network);
    assert.equal(partial.msisdn,null);
    assert.equal(mobileNumber("+242 "+prefix).network,network);
    assert.equal(mobileNumber(prefix+"0000000").msisdn,"242"+prefix+"0000000");
  }
});
test("Formats national et international, affichage intégral",()=>{
  for(const raw of ["06 000 00 00","060000000","242060000000","00242060000000","+242 (06) 000-00-00"]){
    const n=mobileNumber(raw);
    assert.equal(n.msisdn,"242060000000");
    assert.equal(n.formatted,"+242 06 000 00 00");
  }
});
test("Pas de paiement avec un numéro incomplet, invalide ou hors zone",()=>{
  for(const raw of ["","0","04","06123456","070000000","0500000000","06a1234567","+243060000000","+24260000000","060000000+","242242060000000",null,123,{},[]]){
    assert.equal(mobileNumber(raw).msisdn,null);
  }
});

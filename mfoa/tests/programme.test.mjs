import {test} from "node:test";
import assert from "node:assert/strict";
import {cinemaDay,availableDays,films,calculate,paymentBreakdown,start,programmeFor,programmes} from "../lib/programme.ts";

test("Programme du 15 au 20 décembre à Brazzaville",()=>{
  assert.equal(films.length,9);
  const shows=films.flatMap(f=>f.shows);
  assert.equal(shows.length,19);
  assert.deepEqual([15,16,17,18,19,20].map(day=>shows.filter(s=>s.day===day).length),[3,3,3,2,4,4]);
  assert.deepEqual(shows.filter(s=>s.version==="VOSTFR"),[{day:20,time:"20:00",version:"VOSTFR"}]);
  assert.equal(new Date(start(shows[0])).toISOString(),"2026-12-18T16:00:00.000Z");
});
test("Tarifs et sélection de catégories",()=>{
  const cost=(film,qty)=>calculate({city:"bz",film,qty,show:0})?.total;
  assert.equal(cost("avengers",[0,0,0,2,0]),10400);
  assert.equal(cost("dune",[1,0,0,0,0]),undefined);
  assert.equal(cost("chat",[1,2,3,0,0]),9365);
  assert.equal(cost("violent",[0,1,0,0,0]),undefined);
  assert.equal(cost("wildwood",[1,0,0,0,0]),2638);
});
test("Refus des montants falsifiés, horaires et quantités incorrects",()=>{
  const order={city:"bz",film:"congo",show:0,qty:[2,0,0,0,0],total:1};
  assert.equal(calculate(order).total,5225);
  for(const change of [{film:"film"},{show:2},{qty:[-1,1,1,0,0]},{qty:[0,0,0,0,0]},{qty:[1.5,0,0,0,0]},{qty:[10,1,0,0,0]}]){
    assert.equal(calculate({...order,...change}),null);
  }
});
test("La ville reste liée au billet et le serveur rejette les villes inconnues",()=>{
  const order={film:"dune",show:3,qty:[0,0,0,2,0]};
  for(const city of ["bz","pn"]){
    const result=calculate({...order,city});
    assert.equal(result.booking.city,city);
    assert.equal(result.booking.show.version,"VOSTFR");
    assert.equal(result.total,10400);
    assert.equal(programmes[city].flatMap(f=>f.shows).length,19);
  }
  for(const city of ["",undefined,"paris","constructor",null])assert.equal(calculate({...order,city}),null);
});
test("Une modification locale du calendrier ne change pas les autres salles",()=>{
  const local={pn:{avengers:"19/10:00",chat:""}};
  assert.equal(programmeFor("pn",local).find(f=>f.id==="avengers").shows.length,1);
  assert(!programmeFor("pn",local).some(f=>f.id==="chat"));
  assert.deepEqual(programmeFor("bz",local),films);
});

test("Frais par commande, arrondi au franc, seuil et exemple du reçu",()=>{
  for(const [subtotal,fixed,fees] of [[1000,50,85],[2500,50,138],[9999,50,400],[10000,50,400],[10001,100,450],[25000,100,975]]){
    assert.deepEqual(paymentBreakdown(subtotal),{subtotal,fixed,fees});
  }
  const order=calculate({city:"pn",film:"avengers",show:2,qty:[0,0,0,5,0]});
  assert.equal(order.total,25975);
  assert.deepEqual(order.booking.charges,{subtotal:25000,fixed:100,fees:975});
});

test("Les jours disparaissent à minuit à Brazzaville, même au changement d’année",()=>{
  const range={from:"2026-12-30",to:"2027-01-02"};
  const before=cinemaDay(Date.parse("2026-12-31T22:59:59.999Z"));
  const after=cinemaDay(Date.parse("2026-12-31T23:00:00Z"));
  assert.equal(before,"2026-12-31");
  assert.equal(after,"2027-01-01");
  assert.deepEqual(availableDays(range,before),["2026-12-31","2027-01-01","2027-01-02"]);
  assert.deepEqual(availableDays(range,after),["2027-01-01","2027-01-02"]);
  assert.deepEqual(availableDays(range,"2027-01-03"),[]);
  assert.equal(availableDays(range,"2026-12-29").length,4);
});

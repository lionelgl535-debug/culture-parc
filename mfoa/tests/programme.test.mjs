import {test} from "node:test";
import assert from "node:assert/strict";
import {cinemaDay,availableDays,films,calculate,paymentBreakdown,start,programmeFor,programmes} from "../lib/programme.ts";

test("Du 22 au 27 décembre, les deux villes partagent 18 séances",()=>{
  const slots=city=>programmes[city].flatMap(f=>f.shows.map(s=>f.id+" "+s.day+" "+s.time+" "+s.version));
  const bz=slots("bz"),pn=slots("pn");
  assert.equal(bz.length,19);assert.equal(pn.length,20);
  assert.deepEqual(bz.filter(x=>!pn.includes(x)),["orchestre 23 16:00 Spectacle"]);
  assert.deepEqual(pn.filter(x=>!bz.includes(x)),["avengers 23 17:20 VF","chat 23 15:00 VF"]);
  assert(bz.includes("avengers 23 20:20 VOSTFR"));
  assert(bz.includes("avengers 26 15:10 VF 3D"));
  assert.equal(new Date(start(films[0].shows[0])).toISOString(),"2026-12-22T19:30:00.000Z");
});
test("Les lunettes sont facultatives et ne comptent pas comme des places",()=>{
  const sale=(show,qty)=>calculate({city:"bz",film:"avengers",show,qty});
  assert.equal(sale(4,[1,0,0,0,1]),null);
  assert.equal(sale(5,[1,0,0,0,2]),null);
  assert.equal(sale(5,[1,0,0,0,1]).booking.count,1);
  assert.equal(sale(5,[1,0,0,0,1]).total,4190);
  assert.equal(sale(5,[10,0,0,0,10]).booking.count,10);
});
test("Tarifs et sélection de catégories",()=>{
  const cost=(film,qty)=>calculate({city:"bz",film,qty,show:0})?.total;
  assert.equal(cost("avengers",[2,0,0,0,0]),5225);
  assert.equal(cost("dune",[0,0,0,1,0]),undefined);
  assert.equal(cost("angry",[1,2,3,0,0]),9365);
  assert.equal(cost("violent",[0,1,0,0,0]),undefined);
  assert.equal(cost("wildwood",[1,0,0,0,0]),2638);
});
test("Refus des montants falsifiés, horaires et quantités incorrects",()=>{
  const order={city:"bz",film:"billie",show:0,qty:[2,0,0,0,0],total:1};
  assert.equal(calculate(order).total,5225);
  for(const change of [{film:"film"},{show:2},{qty:[-1,1,1,0,0]},{qty:[0,0,0,0,0]},{qty:[1.5,0,0,0,0]},{qty:[10,1,0,0,0]}]){
    assert.equal(calculate({...order,...change}),null);
  }
});
test("La ville reste liée au billet et le serveur rejette les villes inconnues",()=>{
  const order={film:"avengers",show:1,qty:[4,0,0,0,0]};
  for(const city of ["bz","pn"]){
    const result=calculate({...order,city,show:city==="bz"?1:2});
    assert.equal(result.booking.city,city);
    assert.equal(result.booking.show.version,"VOSTFR");
    assert.equal(result.total,10400);
    assert.equal(programmes[city].flatMap(f=>f.shows).length,city==="bz"?19:20);
  }
  for(const city of ["",undefined,"paris","constructor",null])assert.equal(calculate({...order,city}),null);
});
test("Une modification locale du calendrier ne change pas les autres salles",()=>{
  const local={pn:{avengers:"19/10:00",chat:""}};
  assert.equal(programmeFor("pn",local).find(f=>f.id==="avengers").shows.length,1);
  assert(!programmeFor("pn",local).some(f=>f.id==="chat"));
  assert.deepEqual(programmeFor("bz",local),programmes.bz);
});

test("Frais par commande, arrondi au franc, seuil et exemple du reçu",()=>{
  for(const [subtotal,fixed,fees] of [[1000,50,85],[2500,50,138],[9999,50,400],[10000,50,400],[10001,100,450],[25000,100,975]]){
    assert.deepEqual(paymentBreakdown(subtotal),{subtotal,fixed,fees});
  }
  const order=calculate({city:"pn",film:"avengers",show:2,qty:[10,0,0,0,0]});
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

test("Trois blocs de 6, 9 et 6 fauteuils sur 10 rangées de A1 à J21",async()=>{
  const {seatBlocks,seatRows,seatNumbers,validSeats}=await import("../lib/programme.ts");
  assert.deepEqual(seatBlocks,[6,9,6]);
  assert.equal(seatRows.join(""),"ABCDEFGHIJ");
  assert.equal(seatNumbers.length,21);
  const seats=seatRows.flatMap(r=>seatNumbers.map(n=>r+n));
  assert.equal(seats.length,210);
  assert.equal(new Set(seats).size,210);
  assert(validSeats(["A1","G6","H14"],3));
  assert(validSeats(["A6","A7","A15","A16","H21"],5));
  assert(validSeats(["I1","J7","J16","J19","J21"],5));
  for(const id of ["A0","K1","L19","M21","J22","H22","G06"])assert(!validSeats([id],1));
});

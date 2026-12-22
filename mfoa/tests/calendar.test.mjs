import {test} from "node:test";
import assert from "node:assert/strict";
import {calendarDays,calculate,initialCalendar,moveCalendar,showDate,start,rangeText} from "../lib/programme.ts";
test("Calendrier de fin d’année, indépendance des villes et stabilité du reçu",()=>{
  const current=initialCalendar("bz");
  const purchase={city:"bz",film:"avengers",show:0,qty:[1,0,0,0,0]};
  const original=calculate(purchase,current.films);
  const moved=moveCalendar(current,"2026-12-31","2027-01-06");
  assert.equal(calendarDays(moved).length,7);
  assert.equal(rangeText(moved),"Du 31 décembre 2026 au 6 janvier 2027");
  const next=calculate(purchase,moved.films);
  assert.equal(showDate(next.booking.show),"2026-12-31");
  assert.equal(new Date(start(next.booking.show)).toISOString(),"2026-12-31T19:30:00.000Z");
  assert.equal(showDate(original.booking.show),"2026-12-22");
  assert.equal(showDate(initialCalendar("pn").films[0].shows[0]),"2026-12-22");
  assert.equal(showDate({day:18}),"2026-12-18");
});
test("Le calendrier rejette une période inversée, trop longue ou qui perd une séance",()=>{
  const current=initialCalendar("pn");
  for(const end of ["2026-12-14","2026-12-17","2026-12-22"])assert.throws(()=>moveCalendar(current,"2026-12-15",end));
});
test("Un nouveau film ne peut être vendu que si une séance est publiée",()=>{
  const purchase={city:"bz",film:"nouveau",show:0,qty:[1,0,0,0,0]};
  const film={id:"nouveau",title:"Cinéma",genre:"Drame",duration:"1h30",tag:"",shows:[]};
  assert.equal(calculate(purchase,[film]),null);
  film.shows.push({day:5,date:"2027-02-05",time:"20:00",version:"VF"});
  assert.equal(calculate(purchase,[film]).total,2638);
});

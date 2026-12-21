import {test} from "node:test";
import assert from "node:assert/strict";
import {registerHooks} from "node:module";
import {DatabaseSync} from "node:sqlite";
import {drizzle} from "drizzle-orm/sqlite-proxy";
import {readFileSync,readdirSync} from "node:fs";
import {createHmac,pbkdf2Sync,randomBytes,createCipheriv} from "node:crypto";
import {runInNewContext} from "node:vm";
import {gmailScript} from "../lib/gmail-script.ts";
import {randomSecret,hash,sign} from "../lib/mail-crypto.ts";
import {unlockOld} from "../lib/customer.ts";

const sqlite=new DatabaseSync(":memory:");
for(const f of readdirSync("./drizzle").filter(n=>n.endsWith(".sql")).sort())sqlite.exec(readFileSync("./drizzle/"+f,"utf8"));
const execute=async (query,params,method)=>{
  const statement=sqlite.prepare(query);
  statement.setReturnArrays(true);
  return {rows:statement[method](...params)};
};
const db=drizzle(execute,batch=>Promise.all(batch.map(q=>execute(q.sql,q.params,q.method))));
const env={CUSTOMER_MASTER:randomSecret()};
globalThis.testDb=db;
globalThis.testEnv=env;
const hooks=registerHooks({resolve(id,context,next){
  if(id==="@/lib/countries.json")return {shortCircuit:true,url:"data:text/javascript,export default "+encodeURIComponent(readFileSync("./lib/countries.json","utf8"))};
  if(id!=="./index"&&id.startsWith("./")&&context.parentURL?.endsWith(".ts")&&!id.endsWith(".ts"))return {shortCircuit:true,url:new URL(id+".ts",context.parentURL).href};
  if(id==="@/db"||id==="./index")return {shortCircuit:true,url:"data:text/javascript,export const getDb=()=>globalThis.testDb"};
  if(id==="cloudflare:workers")return {shortCircuit:true,url:"data:text/javascript,export const env=globalThis.testEnv"};
  if(id.startsWith("@/"))return {shortCircuit:true,url:new URL("../"+id.slice(2)+".ts",import.meta.url).href};
  return next(id,context);
}});
const {POST}=await import("../app/api/compte/route.ts");
const ticketApi=await import("../app/api/billets/route.ts");
const {salesReport}=await import("../db/sales.ts");
const {campaignBatch}=await import("../db/campaigns.ts");
const {readBuyer}=await import("../lib/receipt.ts");
hooks.deregister();
const email="test.client@gmail.com";
async function api(data){
  const response=await POST(new Request("https://cinema.test/api/compte",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({email,...data})}));
  assert.match(response.headers.get("cache-control"),/no-store/);
  return {status:response.status,...await response.json()};
}
const config={url:"https://script.google.com/macros/s/mock_deployment_culture_parc/exec",secret:randomSecret()};
const sent=[],cache=new Map();
const handle=runInNewContext(gmailScript(config.secret)+";doPost",{
  Utilities:{computeHmacSha256Signature:(data,key)=>Array.from(createHmac("sha256",key).update(data).digest())},
  ContentService:{createTextOutput:v=>v},CacheService:{getScriptCache:()=>({get:k=>cache.get(k),put:(k,v)=>cache.set(k,v)})},
  MailApp:{getRemainingDailyQuota:()=>100,sendEmail:m=>sent.push(m)},LockService:{getScriptLock:()=>({waitLock(){},releaseLock(){}})}
});
function fakeGoogle(t){
  const results=new Map();
  t.mock.method(globalThis,"fetch",async (url,options)=>{
    assert.equal(options.redirect,"manual");
    if(options.method==="GET"){
      assert.equal(url.origin,"https://script.googleusercontent.com");
      assert.equal(options.body,undefined);
      assert.ok(results.has(url.href));
      const response=results.get(url.href);
      results.delete(url.href);
      return new Response(response);
    }
    assert.equal(options.method,"POST");
    assert.equal(url,config.url);
    const location="https://script.googleusercontent.com/macros/echo?id="+randomSecret();
    results.set(location,handle({postData:{contents:options.body}}));
    return Response.redirect(location,302);
  });
}
function lastCode(){return sent.at(-1).body.match(/[0-9]{6}/)[0]}
test("Un expéditeur absent ou une requête non signée ne crée aucun compte",async t=>{
  assert.equal((await api({action:"status"})).active,false);
  assert.equal((await api({action:"send"})).status,503);
  assert.equal((await api({action:"register"})).status,400);
  const stamp=Date.now(),nonce=randomSecret(),code="000001",kind="login";
  const signature=await sign("wrong",[stamp,nonce,email,code,kind].join("|"));
  assert.equal(handle({postData:{contents:JSON.stringify({stamp,nonce,email,code,kind,signature})}}),"invalid");
  assert.equal(sent.length,0);
  fakeGoogle(t);
  env.GMAIL_RELAY=JSON.stringify(config);
  assert.deepEqual(await api({action:"status"}),{status:200,active:true});
  delete env.GMAIL_RELAY;
  assert.equal(sent.length,0);
  assert.ok(!sqlite.prepare("SELECT encrypted FROM mail_settings").get().encrypted.includes(config.secret));
});
test("Vérification Gmail obligatoire, code lié au destinataire, usage unique, même clé après reconnexion",async t=>{
  fakeGoogle(t);
  assert.equal((await api({action:"legacy",proof:randomSecret()})).status,403);
  assert.equal((await api({action:"send",email:"client@example.org"})).status,400);
  assert.equal((await api({action:"status"})).active,true);
  const challenge=await api({action:"send"});
  assert.equal(challenge.status,200);
  assert.ok(!challenge.code&&!challenge.key);
  assert.equal(sent.at(-1).to,email);
  assert.equal((await api({action:"send"})).status,429);
  const verify={action:"verify",nonce:challenge.nonce,code:lastCode()};
  assert.equal((await api({...verify,email:"autre@gmail.com"})).status,401);
  const results=await Promise.all([api(verify),api(verify)]);
  assert.deepEqual(results.map(x=>x.status).sort(),[201,401]);
  const key=results.find(r=>r.key).key;
  const next=await api({action:"send"});
  assert.equal((await api({action:"verify",nonce:next.nonce,code:lastCode()})).key,key);
});
test("Expiration et blocage après cinq erreurs",async t=>{
  fakeGoogle(t);
  for(const expired of [true,false]){
    const email=(expired?"expire":"echecs")+"@gmail.com";
    const {nonce}=await api({action:"send",email});
    const verify={action:"verify",nonce,email,code:lastCode()};
    if(expired)sqlite.prepare("UPDATE mail_challenges SET expires=0 WHERE nonce=?").run(nonce);
    else for(let i=0;i<5;i++)assert.equal((await api({...verify,code:verify.code==="000000"?"111111":"000000"})).status,401);
    assert.equal((await api(verify)).status,401);
  }
});
test("Migration avec le mot de passe Culture Parc puis reconnexion par code seul",async t=>{
  fakeGoogle(t);
  const email="ancien@gmail.com",password=randomSecret(),salt="culture-parc:wallet:v1:"+email;
  const account=await hash(salt),material=pbkdf2Sync(password,salt,600000,64,"sha256");
  const verifier=await hash("verifier:"+account+":"+material.subarray(0,32).toString("hex"));
  const key=randomBytes(32),iv=randomBytes(12);
  const cipher=createCipheriv("aes-256-gcm",material.subarray(32),iv);
  cipher.setAAD(Buffer.from(account));
  const sealed=Buffer.concat([iv,cipher.update(key),cipher.final(),cipher.getAuthTag()]).toString("base64");
  sqlite.prepare("INSERT INTO customer_wallets VALUES(?,?,?,?)").run(account,verifier,sealed,Date.now());
  const {nonce}=await api({action:"send",email});
  const result=await api({action:"verify",nonce,email,code:lastCode()});
  assert.equal(result.sealed,sealed);assert.ok(!result.key);
  await assert.rejects(unlockOld(email,password+"!",result));
  const transport=globalThis.fetch;
  t.mock.method(globalThis,"fetch",async (url,opts)=>url==="/api/compte"?Response.json(await api(JSON.parse(opts.body))):transport(url,opts));
  assert.equal((await unlockOld(email,password,result)).key,key.toString("hex"));
  const next=await api({action:"send",email});
  assert.equal((await api({action:"verify",nonce:next.nonce,email,code:lastCode()})).key,key.toString("hex"));
});

test("Profil individuel, achat groupé, sixième séance, envois et désinscription",async t=>{
  fakeGoogle(t);
  const email="profil@gmail.com",first=await api({action:"send",email});
  const {key}=await api({action:"verify",email,nonce:first.nonce,code:lastCode()});
  const profile={firstName:"Marie",lastName:"Kiala",country:"CG",city:"Brazzaville",phone:"+242060000000",subscribed:true};
  async function tickets(path,body,access=key){
    const req=new Request("https://cinema.test/api/billets"+path,{headers:{"X-Cinema-Key":access,"Content-Type":"application/json"},
      method:body?"POST":"GET",body:body?JSON.stringify(body):undefined});
    const res=await (body?ticketApi.POST:ticketApi.GET)(req);
    return {status:res.status,...await res.json()};
  }
  assert.equal((await tickets("?profile=1",{profile,email},randomSecret())).status,400);
  assert.equal((await tickets("?profile=1",{profile,email,createOnly:true})).existingProfile,false);
  const repeat=await tickets("?profile=1",{profile:{...profile,firstName:"Autre",subscribed:false},email,createOnly:true});
  assert.equal(repeat.existingProfile,true);
  assert.deepEqual(repeat.member.profile,profile);
  for(const photo of ["https://exemple.test/photo.jpg","data:image/jpeg;base64,YWJj","data:image/jpeg;base64,"+"A".repeat(13000)]){
    assert.equal((await tickets("?profile=1",{profile:{...profile,photo},email})).status,400);
  }
  assert.deepEqual((await tickets("?profile=1")).member.profile,profile);
  assert.equal((await tickets("?profile=1",null,randomSecret())).member.profile,null);
  assert.ok(!sqlite.prepare("SELECT encrypted FROM customer_profiles").get().encrypted.includes("Kiala"));
  const purchase=(show,expectedTotal)=>tickets("",{city:"bz",show,film:"avengers",mode:"demo",qty:[0,0,0,2,0],
    network:"mtn",expectedTotal,id:crypto.randomUUID()});
  for(const show of [0,0,1,2,3,4])assert.equal((await purchase(show,10400)).status,200);
  const before=(await tickets("?profile=1")).member;
  assert.equal(before.purchases,6);assert.equal(before.visits.length,5);
  assert.equal((await purchase(5,10400)).status,409);
  const pair=await Promise.all([purchase(5,7813),purchase(5,7813)]);
  const {ticket}=pair.find(x=>x.status===200);
  assert.equal(pair.filter(p=>p.status===200).length,1);
  assert.equal(ticket.booking.discount,2500);
  assert.equal(ticket.booking.charges.fees,313);
  assert.equal((await readBuyer(ticket.booking.buyerData,key,ticket.id)).name,"Marie Kiala");
  assert.equal((await tickets("?profile=1")).member.rewards,1);
  const report=await salesReport({search:ticket.id});
  assert.equal(report.simulation,true);
  assert.equal(report.stats.count,1);
  assert.equal(report.stats.tickets,ticket.booking.count);
  assert.equal(report.stats.total,ticket.total);
  assert.equal(report.stats.fees,ticket.booking.charges.fees);
  assert.equal(report.rows[0].booking.discount,2500);
  assert.doesNotMatch(JSON.stringify(report),/buyerData|owner|Kiala|@gmail/);
  assert.equal((await salesReport({simulation:false})).stats.count,0);
  const time=Date.parse("2026-12-15T08:00:00Z");
  sqlite.prepare("UPDATE customer_profiles SET subscribed_at=?").run(time-13*86400000);
  assert.equal((await campaignBatch(time)).sent,1);
  assert.match(sent.at(-1).body,/Avengers/);
  assert.match(sent.at(-1).subject,/affiche/);
  assert.equal((await campaignBatch(time)).sent,0);
  assert.equal((await campaignBatch(time+86400000)).sent,1);
  assert.match(sent.at(-1).subject,/Envie/);
  assert.equal((await campaignBatch(time+2*86400000)).sent,0);
  const token=sent.at(-1).body.split("desabonnement=")[1];
  assert.equal((await api({action:"unsubscribe",token})).status,200);
  assert.equal((await tickets("?profile=1")).member.profile.subscribed,false);
  assert.equal((await campaignBatch(time+22*86400000)).sent,0);
});

test("Les deux tableaux de bord retrouvent un achat invité une seule fois et filtrent par ville",async()=>{
  const before=await salesReport({city:"pn"});
  const body={id:crypto.randomUUID(),mode:"demo",city:"pn",film:"avengers",show:0,qty:[0,0,0,1,0],network:"mtn"};
  const key=randomSecret();
  const purchase=()=>ticketApi.POST(new Request("https://cinema.test/api/billets",{method:"POST",
    headers:{"X-Cinema-Key":key,"Content-Type":"application/json"},body:JSON.stringify(body)}));
  const bought=await (await purchase()).json();
  assert.equal(bought.ticket.id,body.id);
  assert.equal((await purchase()).status,409);
  const report=await salesReport({city:"pn",overview:true});
  assert.equal(report.rows.length,1);
  assert.equal(report.rows[0].id,body.id);
  assert.equal(report.stats.count,before.stats.count+1);
  assert.equal(report.stats.total,before.stats.total+bought.ticket.total);
  assert.equal((await salesReport({city:"bz",search:body.id})).stats.count,0);
  assert.equal((await salesReport({simulation:false})).stats.total,0);
});

test("Une vente est confirmée même sans retour client, jamais pour un paiement en attente, erroné ou refusé",async t=>{
  env.PAWAPAY_MODE="live";
  env.PAWAPAY_TOKEN="test";
  const ids=Array.from({length:3},()=>crypto.randomUUID());
  const booking=JSON.stringify({city:"bz",title:"Test",count:1,charges:{fees:225}});
  for(const id of ids)sqlite.prepare("INSERT INTO orders (id,owner,mode,status,created,total,booking) VALUES (?,?,?,?,?,?,?)").run(id,randomSecret(),"live","pending",Date.now(),5225,booking);
  t.mock.method(globalThis,"fetch",async url=>{
    const depositId=url.split("/").at(-1);
    return Response.json({status:"FOUND",data:{depositId,currency:"XAF",country:"COG",
      amount:depositId===ids[1]?"1":"5225",status:depositId===ids[2]?"FAILED":"COMPLETED"}});
  });
  const results=await Promise.all([salesReport({}),salesReport({overview:true})]);
  for(const report of results){
    assert.equal(report.simulation,false);
    assert.deepEqual(report.stats,{count:1,tickets:1,total:5225,fees:225});
    assert.equal(report.rows[0].id,ids[0]);
  }
  const state=id=>sqlite.prepare("SELECT status FROM orders WHERE id=?").get(id).status;
  assert.deepEqual(ids.map(state),["paid","pending","failed"]);
  delete env.PAWAPAY_MODE;delete env.PAWAPAY_TOKEN;
});

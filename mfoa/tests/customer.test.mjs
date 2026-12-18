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
const db=drizzle(async (query,params,method)=>{
  const statement=sqlite.prepare(query);
  statement.setReturnArrays(true);
  return {rows:statement[method](...params)};
});
const env={CUSTOMER_MASTER:randomSecret()};
globalThis.testDb=db;
globalThis.testEnv=env;
const hooks=registerHooks({resolve(id,context,next){
  if(id==="@/db")return {shortCircuit:true,url:"data:text/javascript,export const getDb=()=>globalThis.testDb"};
  if(id==="cloudflare:workers")return {shortCircuit:true,url:"data:text/javascript,export const env=globalThis.testEnv"};
  if(id.startsWith("@/"))return {shortCircuit:true,url:new URL("../"+id.slice(2)+".ts",import.meta.url).href};
  return next(id,context);
}});
const {POST}=await import("../app/api/compte/route.ts");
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

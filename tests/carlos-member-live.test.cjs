const test=require('node:test');
const assert=require('node:assert/strict');
const {createHash}=require('node:crypto');
const {handle,_t}=require('../api/ctrader-link');
const env={CTRADER_CLIENT_ID:'fixture',CTRADER_CLIENT_SECRET:'fixture-secret',CTRADER_LINK_KEY:'fixture-link-key-not-real',BLOB_READ_WRITE_TOKEN:'fixture-blob'};
const hash=(s)=>createHash('sha256').update(s).digest('hex');
const users={carlosfx:{name:'Fixture',hash:hash('carlos-fx-test'),role:'viewer',perms:{liveTrade:'yes'}},other:{name:'Other',hash:hash('other-test'),role:'viewer',perms:{liveTrade:'yes'}}};
const token=(u)=>_t.sign(env,{k:'sess',u,f:_t.fpOf(env,users[u].hash),exp:Date.now()+60000});
const grant={..._t.councilSeal({accessToken:'fixture-a',refreshToken:'fixture-r'},env),u:'carlosfx',at:'2026-12-20T12:00:00Z',scope:'trade',accounts:[{tail:'1234',live:false}]};
async function run({cookie='carlosfx',u='carlosfx',origin='https://test.local',record=true,revoked=false}={}) {
 const calls=[];const answer={status(code){this.code=code;return this;},json(body){this.body=body;return this;},setHeader(){}};
 const out=await handle({method:'POST',headers:{host:'test.local',...(origin?{origin}:{})},body:{action:'member-live-view',session:token(u),user:'owner',account:'owner-account-id'}},answer,{
  env,WS:{},deps:{who:async()=>cookie?{u:cookie}:null,blobUsers:async()=>({users:revoked ? {...users,carlosfx:{...users.carlosfx,perms:{liveTrade:'no'}}} : users}),
  store:{get:async(k)=>{calls.push(k);return k==='trade-carlosfx'&&record?{box:grant}:null;},set:async()=>assert.fail('a view must not write')},
  readCouncil:async(path)=>{calls.push(path);return {ok:false};},
  readAccounts:async(_ws,access)=>{assert.equal(access,'fixture-a');return [{live:false,login:201234,broker:'Fixture broker'},{live:false,login:986543,broker:'Not approved'}];},
  readAccount:async(_env,_ws,_access,account)=>{assert.equal(account.login,201234);return {account:{currency:'USD'},balance:100,equity:102,floating:2,open:[],orders:[],history:[]};}
 }});
 return {out,calls};
}
test('only exact bound CarlosFX cookies and confirmations can read associated accounts',async()=>{
 for(const [args,code] of [[{cookie:null},401],[{cookie:'owner'},403],[{cookie:'carlos'},403],[{cookie:'other'},403],[{u:'other'},403],[{cookie:'other',u:'other'},403],[{origin:null},403],[{origin:'https://other.test'},403]]){
  const {out,calls}=await run(args);assert.equal(out.code,code);assert.deepEqual(calls,[]);
 }
 const {out,calls}=await run();assert.equal(out.code,200,JSON.stringify(out.body));assert.equal(out.body.accounts.length,1);assert.equal(out.body.accounts[0].tail,'1234');
 assert.equal(out.body.accounts[0].balance,100);assert.ok(calls.includes('trade-carlosfx'));assert.ok(!calls.some(x=>x.includes('owner')));
 assert.doesNotMatch(JSON.stringify(out.body),/201234|986543|fixture-a|fixture-r/);
});
test('revocation is respected and an unlinked member does not fall back to owner',async()=>{
 const denied=await run({revoked:true});assert.equal(denied.out.code,403);assert.ok(!denied.calls.includes('trade-carlosfx'));
 const noLink=await run({record:false});assert.equal(noLink.out.code,200);assert.deepEqual(noLink.out.body,{approved:false});
});

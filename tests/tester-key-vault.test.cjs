'use strict';
const test=require('node:test');
const assert=require('node:assert/strict');
const crypto=require('node:crypto');
const {DatabaseSync}=require('node:sqlite');
const {handle}=require('../api/tester.js');
const {readSelectedKey}=require('../api/_tester-key-vault.js');
const S=require('../api/_session.js'),A=require('../api/_accounts.js');
const key='synthetic-not-a-provider-key';
const host='vault.fixture.invalid';
const env={SESSION_SECRET:'fixture-only-session-secret',ASTRAEA_KEY_VAULT_SECRET:Buffer.alloc(32,3).toString('base64url')};
const users={fred:{hash:'1'.repeat(64)},macro:{hash:'2'.repeat(64)},viewer:{hash:'3'.repeat(64)}};
const cookie=u=>S.COOKIE+'='+S.issue(env,u,u==='owner'?A.OWNER_HASH:users[u].hash,{name:u,role:u==='owner'?'owner':'viewer'});
const save=(slot=1,provider='openrouter',value=key)=>({action:'aiKeySave',slot,provider,key:value});
const list={action:'aiKeysList'};
const drop=slot=>({action:'aiKeyDelete',slot});
function sqlite(){
 const sql=new DatabaseSync(':memory:');
 const stmt=(text,args=[])=>({bind:(...a)=>stmt(text,a),async run(){const r=sql.prepare(text).run(...args);return {success:true,meta:{changes:Number(r.changes)}};},
  async all(){return {success:true,results:sql.prepare(text).all(...args)};},async first(){return sql.prepare(text).get(...args)??null;}});
 return {sql,binding:()=>({prepare:stmt})};
}
async function invoke(db,actor,body,extra={}){
 const headers={host,origin:'https://'+host,...(actor?{cookie:cookie(actor)}:{}),...extra.headers};
 const out={headers:{},setHeader(k,v){this.headers[k]=v;},status(n){this.statusCode=n;return this;},json(b){this.body=b;return this;}};
 await handle({method:'POST',headers,body},out,{env:extra.env||env,store:{},deps:{users},providerKeyDb:db});
 return out;
}
async function status(db,actor,body,extra){return (await invoke(db,actor,body,extra)).statusCode;}

test('signed accounts can save, replace, list and delete only their own slots; HTTP never returns credential material',async()=>{
 const {sql,binding}=sqlite();
 const db=binding();
 const owner=await invoke(db,'owner',{...save(),account:{u:'fred'}});
 assert.equal(owner.statusCode,200);
 assert.equal(owner.headers['Cache-Control'],'private, no-store');
 assert.deepEqual(Object.keys(owner.body.entry),['slot','provider','updatedAt','revision','draft']);
 assert.equal(owner.body.entry.provider,'openrouter');
 assert.ok(!JSON.stringify(owner).includes(key));
 assert.deepEqual((await invoke(db,'fred',list)).body,{keys:[],limit:5});
 assert.deepEqual((await invoke(db,'macro',list)).body,{keys:[],limit:5});
 assert.deepEqual(await readSelectedKey(env,{u:'owner'},1,{providerKeyDb:db}),{provider:'openrouter',revision:owner.body.entry.revision,key});
 assert.equal(await readSelectedKey(env,{u:'fred'},1,{providerKeyDb:db}),null);
 assert.equal((await invoke(db,'fred',{...drop(1),actor:'owner'})).body.deleted,false);
 assert.equal(await status(db,'fred',save(1,'gemini','another-synthetic-key')),200);
 assert.equal(await status(db,'owner',save(1,'nvidia','different-synthetic-key')),200);
 assert.equal((await invoke(db,'owner',list)).body.keys.length,1);
 const other=await readSelectedKey(env,{u:'fred'},1,{providerKeyDb:db});
 assert.equal(other.provider,'gemini');assert.equal(other.key,'another-synthetic-key');
 assert.notEqual(other.revision,owner.body.entry.revision);
 assert.notEqual((await invoke(db,'owner',list)).body.keys[0].revision,owner.body.entry.revision);
 assert.equal((await invoke(db,'owner',drop(1))).body.deleted,true);
 assert.equal(await readSelectedKey(env,{u:'owner'},1,{providerKeyDb:db}),null);
 sql.close();
});

test('D1 enforces five integer slots per actor through concurrent writes and rejects direct invalid rows',async()=>{
 const {sql,binding}=sqlite();
 const a=binding(),b=binding();
 const saved=await Promise.all(Array.from({length:20},(_,i)=>status(i%2?a:b,'macro',save(i%5+1))));
 assert.ok(saved.every(n=>n===200));
 assert.equal(sql.prepare("SELECT count(*) AS n FROM astraea_provider_keys_v1 WHERE actor='macro'").get().n,5);
 for(const slot of [0,1.5,6,-1,'3',true])assert.equal(await status(a,'macro',save(slot)),400);
 const inject=sql.prepare('INSERT INTO astraea_provider_keys_v1 VALUES (?,?,?,?,?,?)');
 for(const slot of [0,1.5,6])assert.throws(()=>inject.run('macro',slot,'gemini','not-a-box','not-a-date','not-a-rev'),/CHECK constraint failed/);
 assert.equal(await status(a,'fred',save(5)),200);
 assert.equal(sql.prepare('SELECT count(*) AS n FROM astraea_provider_keys_v1').get().n,6);
 sql.close();
});

test('row stores only authenticated ciphertext; wrong secret, actor slot copy, tampering, and broken storage fail closed',async()=>{
 const {sql,binding}=sqlite();
 const db=binding();
 assert.equal(await status(db,'owner',save(1)),200);
 const first=sql.prepare("SELECT sealed FROM astraea_provider_keys_v1 WHERE actor='owner' AND slot=1").get().sealed;
 assert.match(first,/^v1\./);
 assert.equal(first.includes(key),false);
 assert.equal(await status(db,'owner',save(1)),200);
 const second=sql.prepare("SELECT sealed FROM astraea_provider_keys_v1 WHERE actor='owner' AND slot=1").get().sealed;
 assert.notEqual(first,second,'nonce changes for repeated identical credential writes');
 const wrong={...env,ASTRAEA_KEY_VAULT_SECRET:crypto.randomBytes(32).toString('base64url')};
 const read=(e,u,slot,d=db)=>readSelectedKey(e,{u},slot,{providerKeyDb:d});
 await assert.rejects(read(wrong,'owner',1),{message:'Private key vault is unavailable.',status:503});
 sql.exec("INSERT INTO astraea_provider_keys_v1 SELECT 'fred',slot,provider,sealed,updated_at,revision FROM astraea_provider_keys_v1 WHERE actor='owner'");
 await assert.rejects(read(env,'fred',1),{status:503});
 sql.exec("UPDATE astraea_provider_keys_v1 SET provider='gemini' WHERE actor='owner'");
 await assert.rejects(read(env,'owner',1),{status:503});
 const blank={...env,ASTRAEA_KEY_VAULT_SECRET:''};
 assert.equal(await status(db,'owner',list,{env:blank}),503);
 assert.equal(await status(undefined,'owner',save()),503);
 assert.equal(await status({prepare(){throw Error(key);}},'owner',save()),503);
 assert.deepEqual((await invoke({prepare(){throw Error(key);}},'owner',save())).body,{error:'Private key vault is unavailable.'});
 assert.equal(await status(db,'owner',save(3,'requesty','X'.repeat(4096))),200);
 assert.equal((await read(env,'owner',3)).key.length,4096);
 sql.close();
});

test('never handles anonymous, forged, cross-origin, unsupported provider, invalid-size or unknown read actions',async()=>{
 const {sql,binding}=sqlite();
 const db=binding();
 assert.equal(await status(db,null,{...save(),actor:'owner'}),401);
 assert.equal(await status(db,'viewer',{...save(),actor:'owner'}),404);
 assert.equal(await status(db,'owner',save(),{headers:{cookie:cookie('owner')+'forged'}}),401);
 assert.equal(await status(db,'owner',save(),{headers:{origin:'https://other.invalid'}}),403);
 assert.equal(await status(db,'owner',save(),{headers:{origin:undefined}}),403);
 assert.equal(await status(db,'owner',save(),{headers:{origin:'http://'+host}}),403);
 for(const [provider,value] of [
  ['localhost',key],['openrouter','X'.repeat(15)],['openrouter','x'.repeat(4097)],['openrouter',key+'\n'],['openrouter','a space in this API key'],
 ])assert.equal(await status(db,'owner',save(1,provider,value)),400);
 assert.equal(await status(db,'owner',{action:'aiKeyRead',slot:1}),400);
 await assert.rejects(readSelectedKey(env,{u:'viewer'},1,{providerKeyDb:db}),{status:404});
 await assert.rejects(readSelectedKey(env,{u:'owner'},6,{providerKeyDb:db}),{status:404});
 assert.equal(sql.prepare("SELECT count(*) AS n FROM sqlite_master WHERE name='astraea_provider_keys_v1'").get().n,0,'invalid requests never initialize D1');
 sql.close();
});

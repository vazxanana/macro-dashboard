const {test}=require('node:test');
const assert=require('node:assert/strict');
const {DatabaseSync}=require('node:sqlite');
const bridge=require('../api/_obsidian-v3-demo-route');
const {REVISION:revision}=require('../api/_obsidian-v3-switches');
const {handle,_t}=require('../api/ctrader-link');

function database(t){
  const sql=new DatabaseSync(':memory:');
  t.after(()=>sql.close());
  return {prepare(query){
    const s=sql.prepare(query);
    const bind=(...args)=>({
      run:()=>({meta:{changes:s.run(...args).changes}}),
      first:()=>s.get(...args),all:()=>({results:s.all(...args)})
    });
    return {...bind(),bind};
  }};
}
function fixture(key,at){
  const selection={key,kind:'demo',accountId:'77',owned:true};
  const canary={...selection,revision,at,fullProtectedDemoFill:true,exactBrokerReconciliation:true,
    verifiedMarkets:{gold:true,nasdaq:true}};
  const config={revision,mode:'demo',selection,canary,riskBps:25};
  const health={...selection,revision,at,grantExpiresAt:at+60000,feedReady:true,transportReady:true,schedulerReady:true};
  return {selection,config,health};
}
test('demo evidence is short-lived, revision-bound and revoked on failed checks',async t=>{
  const db=database(t), at=Date.now();
  const {selection,config,health}=fixture('D'.repeat(43),at);
  const routes=ms=>bridge.routes(db,()=>at+ms);
  assert.deepEqual(await routes(0),[]);
  assert.equal(await bridge.publish(db,config,health,at),true);
  assert.equal((await routes(44999)).length,1);
  assert.deepEqual(await routes(45000),[]);
  assert.deepEqual(await routes(-1),[]);
  assert.equal(await bridge.lookup(db,{...selection,accountId:'78'}),null);
  assert.equal(await bridge.lookup(db,{...selection,kind:'live'}),null);
  for (const change of [{mode:'shadow'},{riskBps:51},{revision:'other'},{canary:null},
    {canary:{...config.canary,at:at-86400000}},{canary:{...config.canary,fullProtectedDemoFill:false}},
    {canary:{...config.canary,verifiedMarkets:{gold:true}}}]) {
    assert.equal(await bridge.publish(db,{...config,...change},health,at+1),false);
    assert.deepEqual(await routes(1),[]);
  }
  assert.equal(await bridge.publish(db,config,health,at),false);
  for(const field of ['feedReady','transportReady','schedulerReady'])
    assert.equal(await bridge.publish(db,config,{...health,[field]:false},at+2),false);
  await assert.rejects(bridge.publish(db,{...config,selection:{...selection,kind:'live'}},health));
});
test('owner switch checks broker and runner, blocks live and mixed grants, honors Stop All',async t=>{
  const db=database(t);
  const env={CTRADER_CLIENT_ID:'cid',CTRADER_CLIENT_SECRET:'fixture',CTRADER_LINK_KEY:'32-test-character-ctrader-link-key',BLOB_READ_WRITE_TOKEN:'blob'};
  const rec={scope:'trade',accessToken:'private-fixture',demoOnly:true,exp:Date.now()+60000};
  let flat=true;
  const deps={store:{get:async()=>({box:_t.seal(env,rec)})},who:async()=>({u:'owner'}),
    readAccounts:async()=>[{id:'77',demoEligible:true,live:false}],
    readOwnerDemoProbe:async()=>({verified:true,usd:true,flat,markets:{gold:true,nasdaq:true},
      contractMetadata:{gold:'compatible-metadata',nasdaq:'compatible-metadata'}})};
  async function act(action,params={}){
    const res={setHeader(){},status(code){this.code=code;return this},json(body){this.body=body}};
    await handle({method:'POST',headers:{host:'x.test',origin:'https://x.test'},body:{action,...params}},
      res,{env,deps,demoDb:db,demoRoutes:true});
    assert.doesNotMatch(JSON.stringify(res.body),/private-fixture|accountId|riskBps/);
    return res;
  }
  const key=(await act('obsidian-v3-check')).body.accounts[0].key;
  const {config,selection,health}=fixture(key,Date.now());
  const enable=(kind='demo')=>act('obsidian-auto-set',{account:key,kind,epoch:0,enabled:true,confirmation:kind.toUpperCase(),riskBps:50});
  assert.equal((await enable()).code,409);
  await bridge.publish(db,config,health);
  assert.equal((await act('obsidian-auto-status')).body.readyDemo[0].key,key);
  assert.equal((await enable('live')).code,409);
  rec.demoOnly=false;
  assert.equal((await enable()).code,409);
  rec.demoOnly=true;flat=false;
  assert.equal((await enable()).code,409);
  flat=true;
  assert.equal((await enable()).code,200);
  assert.equal((await bridge.readControl(db,selection)).riskBps,25);
  assert.equal((await bridge.readControl(db,selection,()=>health.at+46000)).armed,false);
  assert.equal((await act('obsidian-auto-stop-all')).code,200);
  assert.equal((await bridge.readControl(db,selection)).armed,false);
  assert.equal((await enable()).code,409);
});
test('private supervisor adapter requires an encrypted account grant and revokes on probe failure',async t=>{
  const {connectDemoSupervisor}=await import('../council/obsidian-v3-demo-connection.mjs');
  const db=database(t),env={CTRADER_LINK_KEY:'32-test-character-ctrader-link-key'};
  const crypto=require('node:crypto');
  const at=Date.now();
  let time=at,cycles=0;
  const secret=crypto.createHash('sha256').update('linked-account|'+env.CTRADER_LINK_KEY).digest();
  const key=crypto.createHmac('sha256',secret).update('owner:demo:77').digest('base64url');
  const {config,health}=fixture(key,at);
  let record=null,healthy=true;
  const grant={scope:'trade',demoOnly:true,exp:at+60000,accessToken:'fixture'};
  const adapter=await connectDemoSupervisor({db,env,clock:()=>time,readConfig:async()=>config,
    backend:{get:async()=>record},readHealth:async()=>{if(!healthy)throw Error();return health;},
    makeOwnerV3Supervisor:async({readControl})=>({cycle:()=>cycles++,prime:()=>{}})});
  assert.equal((await adapter.cycle({scheduledAt:at})).state,'blocked');
  assert.equal(cycles,0);
  record={box:_t.seal(env,grant)};
  time++;
  assert.equal(await adapter.heartbeat(),true);
  assert.equal((await bridge.routes(db,()=>time)).length,1);
  time++;healthy=false;
  assert.equal(await adapter.heartbeat(),false);
  assert.deepEqual(await bridge.routes(db),[]);
});

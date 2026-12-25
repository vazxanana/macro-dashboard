// What the owner's Live page shows of V3, and the alert when the market job goes silent. Offline.
import {test} from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {createRequire} from 'node:module';
import {DatabaseSync} from 'node:sqlite';
import {saveChecks,saveSkipped,readRecord,marketsOpen,watchJob,newEvents} from '../council/obsidian-v3-record.mjs';
import {prepareStore,beat,makeOrderDesk} from '../council/obsidian-v3-order-desk.mjs';
const require=createRequire(import.meta.url), notify=require('../api/notify.js');
const T=Date.UTC(2026,11,22,9,0), KEY='k'.repeat(43), sig={id:'v3-x-1',createdAt:T,market:'xau',side:'buy'};
function d1(){const db=new DatabaseSync(':memory:');return {raw:db,prepare(sql){const st=db.prepare(sql);let a=[];
  return {bind(...x){a=x;return this;},async run(){return {meta:{changes:Number(st.run(...a).changes)}};},async first(){return st.get(...a)??null;},async all(){return {results:st.all(...a)};}};}};}
const row=(db,id,state,o={})=>db.raw.prepare('INSERT INTO obsidian_v3_demo_journal VALUES(?,?,?,?,?,?,?)').run('77','043c34464cc5',id,state,state==='confirmed'?'5':null,state==='confirmed'?T:null,
  JSON.stringify({id,key:KEY,accountId:'77',market:'nas100',side:'sell',createdAt:T,...o}));

test('an empty database reads as nothing yet',async()=>{
  assert.deepEqual(await readRecord(d1()),{lastCheck:null,checks:[],rows:[]});
});
test('trades, their results and skipped signals come newest first, with no account number or signal name',async()=>{
  const db=d1();await prepareStore(db);await beat(db,'running',T);
  row(db,'a','confirmed',{createdAt:T-9e6});row(db,'b','confirmed',{createdAt:T-6e6});row(db,'c','confirmed',{createdAt:T-3e6});
  const done=db.raw.prepare('INSERT INTO obsidian_v3_demo_settled VALUES(?,?,?,?,?,?)');done.run('77','a','5',T,'closed',-12.5);done.run('77','b',null,T,'not-filled',null);
  await saveChecks(db,[{key:KEY,reason:null}],T);await saveChecks(db,[{key:KEY,reason:'v3-trade-open'}],T+1);
  await saveSkipped(db,sig,[{key:KEY,reason:'below-minimum-volume'}],T);await saveSkipped(db,sig,[{key:KEY,reason:'other'}],T);
  const r=await readRecord(db);
  assert.equal(r.lastCheck,T);assert.deepEqual({...r.checks[0]},{key:KEY,at:T+1,reason:'v3-trade-open'});
  assert.deepEqual(r.rows.map(x=>[x.state,x.net??null,x.reason??null]),[['skipped',null,'below-minimum-volume'],['open',null,null],['not-filled',null,null],['closed',-12.5,null]]);
  assert.doesNotMatch(JSON.stringify(r),/"77"|v3-x-1|accountId/);
});
test('the desk notes its check and each skipped signal after the order work, and a broken note is harmless',async()=>{
  const db=d1(), edge=Math.ceil(T/3e5)*3e5, desk=now=>makeOrderDesk({db,clock:()=>now.t,openKeeper:async()=>{throw Error('no');},openDemo:async()=>{throw Error('no');},
    readState:async()=>({stopped:false,enabled:[{key:KEY,kind:'demo',accountId:'77'}]}),readControl:async()=>({armed:true,halted:false,accountId:'77',armedAt:1,riskBps:25,controlEpoch:1})});
  const now={t:edge-3000}, s=await desk(now).open({boundary:edge});now.t=edge+3000;
  const out=await s.signal({until:edge+9e6,signal:{revision:'043c34464cc5',origin:'verified-incremental',kind:'market',id:'v3-x-1',market:'xau',side:'buy',createdAt:edge,expiresAt:edge+(await import('../council/obsidian-v3-timing.mjs')).V3_DEMO_TIMING.openingMs,entry:4000e6,stop:3990e6,target:4020e6}});
  assert.equal(out[0].reason,'demo-connection-unavailable');assert.equal((await readRecord(db)).rows.length,0);
  await s.note();const r=await readRecord(db);
  assert.equal(r.rows[0].reason,'demo-connection-unavailable');assert.equal(r.checks[0].reason,'demo-connection-unavailable');
  db.prepare=()=>{throw Error('broken');};await s.note();
});
test('one alert when the job stops, one when it is back, none when off or closed',async()=>{
  const db=d1(), told=[];await prepareStore(db);const w=(now,armed=true)=>watchJob({db,armed,now,tell:async x=>told.push(x)}), m=60000;
  await beat(db,'running',T);
  assert.equal(await w(T+10*m),null);assert.equal(await w(T+30*m,false),null);assert.equal(await w(T+30*m),'stopped');assert.equal(await w(T+40*m),null);
  await beat(db,'running',T+45*m);assert.equal(await w(T+46*m),'back');assert.equal(await w(T+50*m),null);
  assert.equal(await w(Date.UTC(2026,11,26,12)),null);                         // Saturday
  assert.equal(await w(Date.UTC(2026,11,27,23,40)),null);                      // Sunday, just open
  assert.deepEqual(told,['stopped','back']);
  for(const [d,h,mi,o] of [[22,9,0,true],[22,21,30,false],[22,23,40,true],[25,20,40,false],[27,12,0,false]])assert.equal(marketsOpen(Date.UTC(2026,11,d,h,mi)),o,d+' '+h);
});
test('the alert reaches the owner only',async()=>{
  let list=[];const sent=[],store={get:async()=>list,put:async l=>{list=l;}};
  const out=await notify.tellOwner({OWNER_EMAIL:'owner@example.com'},{title:'T',body:'B',link:'/live'},{store,send:async to=>sent.push(to),now:T});
  assert.deepEqual(out,{bell:true,email:true});assert.deepEqual(sent,['owner@example.com']);
  const read=async u=>{let body;const res={setHeader(){},status(){return this;},json(j){body=j;return this;}};
    await notify.handle({method:'GET',url:'/api/notify',headers:{},query:{}},res,{env:{},store,who:async()=>({u,perms:{}}),users:{},now:T});return body.items.length;};
  assert.equal(await read('owner'),1);assert.equal(await read('maria'),0);
});
test('every skip reason the desk can give has words on the page, and the record is asked for safely',()=>{
  const page=fs.readFileSync(new URL('../live.html',import.meta.url),'utf8');
  for(const r of ['v3-trade-open','below-minimum-volume','quote-outside-entry-band','demo-connection-unavailable','market-not-on-this-account','account-not-flat'])assert.ok(page.includes(`'${r}':`),r);
  const b=page.slice(page.indexOf('function paintV3Record'),page.indexOf('async function refreshV3Switches'));assert.doesNotMatch(b,/innerHTML/);
  const api=fs.readFileSync(new URL('../api/ctrader-link.js',import.meta.url),'utf8'), a=api.slice(api.indexOf("'obsidian-auto-record'"));
  assert.match(a.slice(0,700),/sameOrigin[\s\S]+!ACC\.ownerLevel\(who\)[\s\S]+v3Record/);
});

test('the check keeps the step that failed; the skipped signal keeps the plain reason; odd words are dropped',async()=>{
  const run=async detail=>{const db=d1(), edge=Math.ceil(T/3e5)*3e5, s=await makeOrderDesk({db,clock:()=>edge-3000,openKeeper:async()=>{throw Error('no');},
    openDemo:async()=>{throw Object.assign(Error('no'),{detail});},readState:async()=>({stopped:false,enabled:[{key:KEY,kind:'demo',accountId:'77'}]}),
    readControl:async()=>({armed:true,halted:false,accountId:'77',armedAt:1,riskBps:25,controlEpoch:1})}).open({boundary:edge});
    assert.deepEqual(s.reasons,['demo-connection-unavailable']);await s.note();return (await readRecord(db)).checks[0].reason;};
  assert.equal(await run('app-login:CH_CLIENT_AUTH_FAILURE'),'demo-connection-unavailable:app-login:CH_CLIENT_AUTH_FAILURE');
  assert.equal(await run('symbols:timeout'),'demo-connection-unavailable:symbols:timeout');
  assert.equal(await run('a secret, 123'),'demo-connection-unavailable');
});
test('the owner hears once of each trade, skip and lost connection, never of what was there before, and no account number leaves',async()=>{
  const db=d1(), told=[], m=60000;await prepareStore(db);const look=(now)=>newEvents({db,now,tell:async n=>told.push(n)});
  const done=db.raw.prepare('INSERT INTO obsidian_v3_demo_settled VALUES(?,?,?,?,?,?)'), LOST='demo-connection-unavailable:account-not-approved';
  row(db,'old','confirmed');await saveChecks(db,[{key:'gone',reason:LOST},{key:KEY,reason:null}],T);
  assert.equal(await look(T),null);assert.equal(told.length,0);                                      // the first look only remembers
  row(db,'new','confirmed');await saveSkipped(db,{...sig,createdAt:T},[{key:KEY,reason:'below-minimum-volume'},{key:'gone',reason:LOST}],T);
  assert.equal(await look(T+10*m),2);assert.equal(await look(T+20*m),null);
  assert.equal(told[0].title,'Obsidian V3 opened a trade');assert.match(told[0].body,/Opened: Nasdaq 100 sell on 1 demo account\.\nSkipped: gold buy on 1 demo account/);
  done.run('77','old','5',T,'closed',-12.5);done.run('77','new','5',T,'closed',null);await look(T+30*m);
  assert.match(told[1].body,/^Closed: Nasdaq 100 sell on 2 demo accounts, the result is not known yet\.$/);
  await saveChecks(db,[{key:KEY,reason:LOST}],T+40*m);assert.equal(await look(T+40*m),null);          // one slow answer is no alarm
  await saveChecks(db,[{key:KEY,reason:LOST}],T+50*m);assert.equal(await look(T+50*m),1);assert.equal(await look(T+55*m),null);
  await saveChecks(db,[{key:KEY,reason:null},{key:'gone',reason:null}],T+60*m);assert.equal(await look(T+60*m),2);
  assert.equal(told[2].title,'Obsidian V3 lost an account');assert.match(told[3].body,/back on 2 demo accounts/);assert.equal(told.length,4);
  assert.doesNotMatch(JSON.stringify(told),/"77"|77:|v3-x|below-minimum|kkk/);
  row(db,'late','confirmed');await assert.rejects(newEvents({db,now:T+70*m,tell:async()=>{throw Error('down');}}));assert.equal(await look(T+80*m),1);   // a notice that failed is sent at the next look
});

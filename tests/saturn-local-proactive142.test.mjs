import test from 'node:test';
import assert from 'node:assert/strict';
import P from '../assets/saturn-proactive.js';

const key='aureum.saturn.proactive.v1:alice';
function setup(){
 let at=new Date(2026,5,4,11).getTime(),same=true,fail=false;
 const disk=new Map([['ms-acct','{"u":"alice"}']]),reads=[];
 const store=()=>({getItem:k=>disk.get(k),setItem:(k,v)=>{if(fail)throw Error();disk.set(k,v);}});
 const world={alerts:()=>[],lines:()=>[],events:()=>{reads.push('events');return [];},
  journal:()=>{reads.push('journal');return ['xau','xag'].map(symbol=>({symbol,id:symbol+at,lesson:'Use my private checklist.',closedAt:new Date(at-10000).toISOString()}));}};
 const news=()=>{world.events=()=>{reads.push('events');return [{key:'USD|CPI',at:new Date(at+7200000).toISOString()}];};};
 const create=()=>P.create({u:'alice',now:()=>at,store,desk:{key:k=>k,name:k=>k},world});
 const c=create(),suggest=(client=c,market='xau')=>client.suggest({market,sameChart:()=>same});
 return {c,create,disk,reads,news,suggest,world,state:()=>JSON.parse(disk.get(key)),advance:(days=1)=>at+=days*86400000,
  move(){same=false;},fail(){fail=true;}};
}

test('a market-specific promotion survives reopening and explains the original choice without another lookup',async()=>{
 const f=setup();
 assert.match(await f.suggest(),/private checklist/);
 assert.match(f.c.heard('more like this').text,/journal, price alert, release/);
 assert.match(f.c.heard('why that order?').text,/default order/);
 assert.equal(await f.suggest(),'');
 assert.deepEqual(Object.keys(f.state().remarkOrder[0]).sort(),['at','direction','kind','market']);
 f.advance();f.news();f.reads.length=0;
 const reopened=f.create();
 assert.match(await f.suggest(reopened),/private checklist/);
 assert.match(reopened.heard('why this order?').text,/asked for more journal/);
 assert.match(reopened.heard('why a journal suggestion instead of a news suggestion?').text,/asked for more journal/);
 assert.deepEqual(f.reads,['journal']);
 f.advance();
 assert.match(await f.suggest(reopened,'xag'),/CPI/);
});

test('demotion is not dismissal and does not prevent fallback',async()=>{
 const f=setup();f.news();
 assert.match(await f.suggest(),/CPI/);
 assert.match(f.c.heard('less like this').text,/price alert, journal, release/);
 f.advance();
 assert.match(await f.suggest(),/private checklist/);
 f.world.journal=()=>[];f.advance();
 assert.match(await f.suggest(),/CPI/);
 assert.equal(f.state().off.news,undefined);
});

test('global priority wins and a disabled source stays off',async()=>{
 const f=setup();await f.suggest();f.c.heard('more like this');
 f.c.heard('prioritise news suggestions');f.news();f.advance();
 assert.match(await f.suggest(),/CPI/);
 assert.match(f.c.heard('why that order?').text,/release first across markets/);
 f.c.heard('stop journal remarks');f.c.heard('clear remark feedback');
 assert.equal(f.state().off.journal,true);
 assert.equal(f.state().first,'news');
 assert.equal(await f.suggest(),'');
});

test('repeated and corrected instructions do not accumulate and undo restores the pre-remark state',async()=>{
 const f=setup();await f.suggest();
 assert.match(f.c.heard('more like this?').text,/Nothing changed/);
 assert.equal(f.state().remarkOrder,undefined);
 f.c.heard('more like this');
 assert.match(f.c.heard('more like this').text,/original expiry/);
 f.c.heard('less like this');
 assert.equal(f.state().remarkOrder.length,1);
 assert.match(f.c.heard('undo remark feedback').text,/Undid/);
 assert.equal(f.state().remarkOrder,undefined);
});

test('default order pauses feedback and resumption respects the original expiry',async()=>{
 const f=setup();await f.suggest();f.c.heard('more like this');
 f.c.heard('use default remark order');
 assert.match(f.c.heard('show remark feedback').text,/Paused/);
 f.news();f.advance();
 assert.match(await f.suggest(),/CPI/);
 f.c.heard('resume remark feedback');f.advance();
 assert.match(await f.suggest(),/private checklist/);
 f.advance(28);
 assert.match(f.c.heard('show remark feedback').text,/No active/);
 assert.match(await f.suggest(),/CPI/);
});

test('feedback cannot leak across chart, identity or conversational boundaries',async()=>{
 for(const mode of ['switch','user','topic','expired','storage']){
  const f=setup();await f.suggest();
  if(mode==='switch')f.move();
  if(mode==='user')f.disk.set('ms-acct','{"u":"bob"}');
  if(mode==='topic')f.c.leaveTopic();
  if(mode==='expired')f.advance(1);
  if(mode==='storage')f.fail();
  f.c.heard('more like this');
  assert.equal(f.state().remarkOrder,undefined,mode);
 }
});

test('an in-flight search cannot overwrite market feedback changed in a second session',async()=>{
 const f=setup();await f.suggest();f.c.heard('more like this');f.advance();
 const original=f.world.journal;
 f.world.journal=()=>{f.create().heard('clear remark feedback');return original();};
 assert.equal(await f.suggest(),'');
 assert.equal(f.state().remarkOrder,undefined);
});

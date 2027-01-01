import test from 'node:test';
import assert from 'node:assert/strict';
import P from '../assets/saturn-planner.js';

async function paused(fail=false){
 let now=1800000000000;
 const state={activeChart:1,layout:2,ready:true,market:'xau',frame:'1h'};
 const bars=Array.from({length:110},(_,i)=>({time:now/1000-(120-i)*3600,open:100,high:102,low:99,close:101}));
 const missing=new Set(['rows']),writes=[];
 const env={now:()=>now,chartState:()=>state,
  drawingChart:()=>({market:()=>state.market,interval:()=>state.frame,bars:()=>bars}),
  deskCan:key=>!missing.has(key),desk:async a=>{
   writes.push(a.do==='ind'?a.list[0].n:a.do);
   if(fail)throw Object.assign(Error('page busy'),{plain:true});
   if(a.do==='shapes')return {added:a.add.map(JSON.stringify),kept:0};
   return 'added';
  }};
 const ask=q=>P.turn(q,env).run();
 const ema=n=>({kind:'ma',type:'ema',n});
 const preview=await P.propose(env,{items:[ema(10),ema(20),{kind:'range',n:20},ema(30),ema(40)]});
 assert.equal(preview.ok,true);
 assert.equal((await ask('approve step by step')).ok,!fail);
 missing.add('shapes');
 return {ask,writes,missing,state,env,tick:minutes=>now+=minutes*60000};
}
const apply='apply proposed order';
test('stage priorities by family, inspect readiness and pin a stable action number',async()=>{
  const f=await paused();
  const p=await f.ask('prioritize indicators');
  assert.match(p.text,/2, 4, 5, 3.*Action 3 → position 5.*cannot confirm drawing tools.*stop before position 5/s);
  await f.ask('keep step three in place');
  assert.match((await f.ask('prioritize step five')).text,/5, 3, 2, 4.*Action 3 → position 3.*fixed/s);
  assert.match((await f.ask('what would move?')).text,/5, 3, 2, 4/);
  assert.match((await f.ask('apply proposed order?')).text,/Preview only/);
  assert.match((await f.ask(apply)).text,/Nothing ran.*2\. Next — EMA 40/s);
  assert.deepEqual(f.writes,[10]);
  assert.match((await f.ask('undo reorder')).text,/2\. Next — EMA 20/);
  assert.deepEqual(f.writes,[10]);
});
test('stack, clear and reverse priorities before executing only an expressly requested action',async()=>{
  const f=await paused();
  await f.ask('prioritize step five');
  assert.match((await f.ask('then prioritize step four')).text,/5, 4, 2, 3/);
  assert.match((await f.ask('defer step two')).text,/5, 4, 3, 2/);
  assert.match((await f.ask('clear priority for step five')).text,/4, 3, 5, 2/);
  assert.match((await f.ask('undo priority change')).text,/5, 4, 3, 2/);
  await f.ask(apply);
  await f.ask('next step');
  assert.deepEqual(f.writes,[10,40]);
});
test('number lists respect spoken order and can be discarded',async()=>{
  const f=await paused();
  assert.match((await f.ask('prioritise steps five and two')).text,/5, 2, 3, 4/);
  assert.match((await f.ask('discard proposed order')).text,/discarded/);
  assert.equal((await f.ask(apply)).ok,false);
  assert.equal((await f.ask('prioritize steps two and two')).ok,false);
  assert.equal((await f.ask('prioritize step one')).ok,false);
  assert.deepEqual(f.writes,[10]);
});
test('never adopt a stale or failed-plan proposal',async()=>{
  for(const change of [f=>f.missing.clear(),f=>f.state.activeChart=2,f=>f.tick(90),f=>f.ask('show remaining steps')]){
    const f=await paused();
    await f.ask('prioritize step four');
    await change(f);
    assert.equal((await f.ask(apply)).ok,false);
    assert.deepEqual(f.writes,[10]);
  }
  const f=await paused(true);
  assert.equal((await f.ask('prioritize step three')).ok,false);
});

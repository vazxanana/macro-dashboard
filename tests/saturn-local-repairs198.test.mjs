import test from 'node:test';
import assert from 'node:assert/strict';
import tasks from '../assets/pet-tasks.js';

async function interrupted(){
 let now=new Date(2026,11,26,12).getTime(),blocked=true;
 const state=[];
 const env={now:()=>now,load:()=>({}),alerts:()=>[],onDesk:()=>true,snap:()=>JSON.stringify(state),
  chart:(market,frame)=>{if(blocked)throw Error('not ready');return env.desk({do:'chart',market,frame});},
  undesk:s=>state.splice(0,state.length,...JSON.parse(s)),desk:s=>{state.push(s);return 'OK';}};
 const plan=q=>tasks.planContext(q,env)||tasks.plan(q),ask=q=>tasks.run(plan(q),env);
 const ok=async q=>{const r=await ask(q);assert.ok(r.ok,q+' • '+r.text);return r.text;};
 const initial=await tasks.run([{do:'chart',market:'xau',frame:'1h'},{do:'ind',list:[{t:'ema',n:20}]},
  {do:'ind',list:[{t:'rsi',n:14}]},{do:'level',price:100,market:null}],env);
 assert.match(initial.text,/unfinished chart action/);
 blocked=false;
 return {env,state,plan,ask,ok,advance:n=>now+=n};
}
const group='correct chart recovery steps 2 to EMA 30 and 3 to RSI 16';
const history='show chart recovery corrections';
test('group corrections preserve original numbering and have a single undo',async()=>{
 const p=await interrupted();
 assert.match(await p.ok(group+'?'),/Proposed repair only/);
 assert.match(await p.ok(history),/No active corrections/);
 assert.match(await p.ok('correct chart recovery steps three to RSI 16, step two to EMA 30'),/Original step 2.*EMA 30.*Original step 3.*RSI 16.*one undo/s);
 assert.match(await p.ok('undo chart recovery repair?'),/Proposed repair only/);
 assert.match(await p.ok(history),/EMA 30/);
 await p.ok('undo chart recovery repair');
 assert.match(await p.ok(history),/No active corrections/);
 await p.ok('redo chart recovery repair');
 assert.match(await p.ok(history),/EMA 30.*RSI 16/s);
 assert.deepEqual(p.state,[]);
});
test('validate the whole result, allowing swaps without transient collisions',async()=>{
 const p=await interrupted();
 for(const suffix of ['2 to EMA 30 and 3 to EMA 30','2 to EMA 30 and 2 to RSI 10','2 to EMA 30 and 4 to RSI 10',
 '2 to EMA 30 and 3 to RSI 16 then apply chart setup','2 to EMA 30 and 8 to RSI 10']){
  assert.equal((await p.ask('correct chart recovery steps '+suffix)).ok,false,suffix);
  assert.match(await p.ok(history),/No active corrections/);
 }
 await p.ok('correct chart recovery steps 2 to RSI 14 and 3 to EMA 20');
 assert.match(await p.ok(history),/EMA 20.*RSI 14.*RSI 14.*EMA 20/s);
 assert.deepEqual(p.state,[]);
});
test('restore shared prerequisites once and leave unrelated work held',async()=>{
 const p=await interrupted();
 await p.ok('skip chart recovery step 1');
 assert.match(await p.ok(group),/Still excluded/);
 assert.match(await p.ok('preview restoring chart recovery steps 2 and 3 with prerequisites'),/1, 2, 3.*Still excluded • 4/s);
 await p.ok('restore chart recovery steps 2 and 3 with prerequisites');
 assert.match(await p.ok('show chart recovery report'),/3 pending, 1 excluded/);
 await p.ok('undo chart recovery repair');
 assert.match(await p.ok('show chart recovery report'),/0 pending, 4 excluded/);
 assert.deepEqual(p.state,[]);
});
test('queued changes do not override newer edits, approvals or the recovery deadline',async()=>{
 const p=await interrupted(),late=p.plan(group);
 await p.ok('correct chart recovery step 2 to EMA 21');
 assert.equal((await tasks.run(late,p.env)).ok,false);
 await p.ok('preview revised chart recovery');
 await p.ok('apply next chart step');
 assert.equal(p.state.length,1);
 assert.match((await p.ask('correct chart recovery steps 1 to gold 4h and 2 to EMA 30')).text,/already completed/);
 p.advance(120000);
 assert.equal((await p.ask(group)).ok,false);
 assert.equal(p.state.length,1);
});

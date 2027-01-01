import test from 'node:test';
import assert from 'node:assert/strict';
import C from '../assets/saturn-control.js';

const auto={a:'auto'},panel={a:'panel',n:2};
function fixture(){
 const scope={},calls=[],s={k:'xau',tf:'1h',act:0,n:2,bars:100};
 let finish,started;
 const waiting=new Promise(resolve=>{started=resolve;});
 const delayed=()=>new Promise(resolve=>{finish=resolve;started();});
 const hands={state:()=>s,fill:delayed,goDate:()=>calls.push('date')};
 const env={previewScope:scope,page:{hands,pet:{do:delayed}},doc:{
  querySelector:key=>key==='#cp-b-auto'?{click:()=>calls.push('auto')}:null
 }};
 return {scope,calls,s,env,waiting,finish:()=>finish(true),run:(...actions)=>C.perform(actions,env)};
}
test('stop returns without waiting for an in-flight panel and keeps earlier feedback',async()=>{
 const f=fixture();
 assert.equal(C.interrupt(f.scope),false);
 const answer=f.run(auto,panel,auto);
 await f.waiting;
 assert.equal(C.interrupt(f.scope),true);
 const r=await answer;
 assert.equal(r.ok,false);
 assert.match(r.text,/Pressed Auto[\s\S]*Step 2 of 3 stopped[\s\S]*may still finish[\s\S]*Skipped 1/);
 assert.equal(C.interrupt(f.scope),false);
 f.finish();await Promise.resolve();
 assert.deepEqual(f.calls,['auto']);
});
test('a retired history load cannot move the chart even after a fresh request',async()=>{
 const f=fixture(),answer=f.run({a:'date',d:'2026-01-10'},auto);
 await f.waiting;
 C.drop(f.scope);
 assert.equal((await answer).ok,false);
 assert.equal((await f.run(auto)).ok,true);
 f.finish();await Promise.resolve();
 assert.deepEqual(f.calls,['auto']);
});
test('interrupt is isolated by scope and repeated runs cannot overlap',async()=>{
 const f=fixture(),other=fixture(),answer=f.run(panel);
 await f.waiting;
 assert.equal(C.interrupt(other.scope),false);
 assert.equal((await f.run(auto)).ok,false);
 assert.equal((await other.run(auto)).ok,true);
 f.s.act=1;f.finish();
 assert.equal((await answer).ok,true);
 assert.deepEqual(f.calls,[]);
});
test('a stop between synchronous actions does not press the next control',async()=>{
 const f=fixture();
 setTimeout(()=>C.interrupt(f.scope),0);
 const result=await f.run(auto,auto,auto);
 assert.match(result.text,/Stopped after step 1.*Skipped 2/);
 assert.deepEqual(f.calls,['auto']);
});
test('a panel switch during the pause also prevents the next press',async()=>{
 const f=fixture();
 setTimeout(()=>{f.s.act=1;},0);
 assert.match((await f.run(auto,auto)).text,/chart changed.*Skipped 1/);
 assert.deepEqual(f.calls,['auto']);
});
test('long replay stepping yields to stop before reaching the requested count',async()=>{
 const f=fixture();
 f.s.replay={at:1};
 const cell={querySelector:()=>({click:()=>{f.s.replay.at++;}})};
 f.env.doc.querySelector=k=>k==='.cp-cell.act'?cell:null;
 setTimeout(()=>C.interrupt(f.scope),0);
 assert.equal((await f.run({a:'rp',k:'fwd',n:80})).ok,false);
 assert.equal(f.s.replay.at,9);
});

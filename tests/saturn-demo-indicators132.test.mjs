import test from 'node:test';
import assert from 'node:assert/strict';
import tasks from '../assets/pet-tasks.js';
function page(){
 let model={ind:[]};
 const env={load:()=>({}),alerts:()=>[],now:()=>1000,onDesk:()=>true,
  snap:()=>({s:JSON.stringify(model),lines:[]}),
  undesk:snap=>{model=JSON.parse(snap.s);},
  desk:s=>{assert.equal(s.do,'ind');for(const x of s.list)model.ind.push({t:x.t,p:{n:x.n??14},w:2});return 'Added';}};
 const ask=q=>tasks.run(tasks.planContext(q,env)||tasks.plan(q),env);
 return {ask,env,rows:()=>model.ind};
}
test('add RSI and EMA 200, change RSI length in place and undo',async()=>{
 const p=page();
 const add=await p.ask('add RSI and EMA 200');
 assert.equal(add.ok,true,add.text);
 assert.deepEqual(p.rows().map(x=>[x.t,x.p.n]),[['ema',200],['rsi',14]]);
 const change=await p.ask('set RSI length to 21');
 assert.equal(change.ok,true,change.text);
 assert.deepEqual(p.rows(),[{t:'ema',p:{n:200},w:2},{t:'rsi',p:{n:21},w:2}]);
 assert.equal((await p.ask('undo')).ok,true);
 assert.equal(p.rows()[1].p.n,14);
});
test('never replace multiple RSIs or silently target a changed chart',async()=>{
 const p=page();
 await p.ask('add RSI and EMA 200');
 const stale=tasks.planContext('set RSI length to 21',p.env);
 p.rows()[1].p.n=7;
 assert.equal((await tasks.run(stale,p.env)).ok,false);
 p.rows().push({t:'rsi',p:{n:10}});
 assert.equal((await p.ask('set RSI length to 21')).ok,false);
 assert.deepEqual(p.rows().map(x=>x.p.n),[200,7,10]);
});

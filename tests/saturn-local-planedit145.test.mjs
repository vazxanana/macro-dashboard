import test from 'node:test';
import assert from 'node:assert/strict';
import P from '../assets/saturn-planner.js';

async function fixture(){
 const st={market:'xau',frame:'1h',activeChart:1,layout:2,ready:true};
 const bars=Array.from({length:100},(_,i)=>({time:i*3600,open:100,high:110,low:90,close:100}));
 const writes=[];
 const env={now:()=>36e7,chartState:()=>({...st}),deskCan:()=>true,
  drawingChart:()=>({market:()=>st.market,interval:()=>st.frame,bars:()=>bars}),
  desk:async req=>{writes.push(req);return [];},previewHintsAllowed:()=>false};
 const first=await P.propose(env,{items:[10,20,30,40].map(n=>({kind:'ma',type:'ema',n}))});
 return {env,st,writes,first,ask:q=>P.turn(q,env).run()};
}
function periods(reply){
 assert.ok(reply.ok,reply.text);
 return [...reply.text.matchAll(/^\d+\. .*?EMA (\d+)/gmi)].map(m=>Number(m[1]));
}
test('insert relative to a displayed step, then edit that step and undo both revisions',async()=>{
 const {ask,env,first,writes}=await fixture();
 const q='insert EMA 15 before the second step';
 assert.equal(P.ownsReview(q,env,first.text),true);
 assert.deepEqual(periods(await ask(q)),[10,15,20,30,40]);
 assert.deepEqual(periods(await ask('replace that step with EMA 17')),[10,17,20,30,40]);
 assert.deepEqual(periods(await ask('undo')),[10,15,20,30,40]);
 assert.deepEqual(periods(await ask('undo')),[10,20,30,40]);
 assert.deepEqual(writes,[]);
});
test('resolve each block against the current preview and preserve spoken order',async()=>{
 const {ask,writes}=await fixture();
 assert.deepEqual(periods(await ask('move steps two through three after step four')),[10,40,20,30]);
 assert.deepEqual(periods(await ask('move steps 4 and 2 first')),[30,40,10,20]);
 assert.deepEqual(periods(await ask('reorder steps three, two, one and four')),[10,40,30,20]);
 assert.deepEqual(periods(await ask('reverse the preview steps')),[20,30,40,10]);
 assert.deepEqual(periods(await ask('move step 1 last')),[30,40,10,20]);
 assert.deepEqual(writes,[]);
});
test('an ambiguous rearrangement holds approval until resolved',async()=>{
 for(const q of ['reorder steps 1, 2, 2, 4','reorder steps 2, 4','move steps 2 through 3 before step 3',
   'add EMA 10 after step 2','insert EMA 15 and buy gold before step one']){
  const {ask,writes}=await fixture();
  assert.match((await ask(q)).text,/unchanged/,q);
  assert.match((await ask('approve')).text,/keep current steps/,q);
  assert.deepEqual(periods(await ask('keep current steps')),[10,20,30,40]);
  assert.deepEqual(writes,[]);
 }
});
test('a superseded insertion and a changed panel cannot revise the preview',async()=>{
 const {env,ask,st,writes}=await fixture();
 const stale=P.turn('insert EMA 15 after step one',env);
 await ask('reverse steps');
 assert.equal((await stale.run()).ok,false);
 const switched=P.turn('move steps 3 and 4 first',env);
 st.activeChart=2;
 assert.equal((await switched.run()).ok,false);
 assert.deepEqual(writes,[]);
});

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
test('an insertion renumbers neighbours without calling them reordered',async()=>{
 const {ask,env,writes}=await fixture();
 const edited=await ask('insert EMA 15 before the second step');
 const question='which steps were renumbered?';
 assert.equal(P.ownsReview(question,env,edited.text),true);
 assert.match((await ask(question)).text,/EMA 20 · renumbered · step 2 → step 3/);
 assert.match((await ask('which steps moved?')).text,/No moved steps/);
 assert.match((await ask('which steps were added?')).text,/EMA 15 · added · absent → step 2/);
 assert.match((await ask('where was current step three before?')).text,/EMA 20 · renumbered/);
 assert.deepEqual(writes,[]);
});
test('track the original step over several versions and report removals separately',async()=>{
 const {ask,writes}=await fixture();
 await ask('reverse the preview steps');
 await ask('remove step 2');
 assert.match((await ask('where did original step three go?')).text,/EMA 30 · removed · step 3 → absent/);
 assert.match((await ask('which steps were dropped since version one?')).text,/EMA 30 · removed/);
 const moved=await ask('which steps moved between versions one and two?');
 assert.match(moved.text,/EMA 10 · moved · step 1 → step 4/);
 assert.match((await ask('where did step two go?')).text,/EMA 30 · removed/);
 assert.deepEqual(writes,[]);
});
test('map reads no candles and rejects a stale chart or superseded request',async()=>{
 const {ask,env,st,writes}=await fixture();
 await ask('move step 1 last');
 const stale=P.turn('show the step map',env);
 await ask('reverse steps');
 assert.equal((await stale.run()).ok,false);
 const read=env.drawingChart;
 env.drawingChart=()=>({...read(),bars:()=>{throw Error('unexpected fetch');}});
 assert.match((await ask('show the step map')).text,/Saved requests only/);
 const changed=P.turn('where did step one go?',env);
 st.activeChart=2;
 assert.equal((await changed.run()).ok,false);
 assert.deepEqual(writes,[]);
});

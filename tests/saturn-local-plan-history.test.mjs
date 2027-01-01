import test from 'node:test';
import assert from 'node:assert/strict';
import P from '../assets/saturn-planner.js';

async function fixture(){
 const st={market:'xau',frame:'1h',activeChart:1,layout:2,ready:true};
 const bars=Array.from({length:100},(_,i)=>({time:i*3600,open:2000,high:2010,low:1990,close:2000}));
 const log=[];
 const env={now:()=>100*3600e3,chartState:()=>({...st}),deskCan:()=>true,
  drawingChart:()=>({market:()=>st.market,interval:()=>st.frame,bars:()=>bars}),
  desk:async action=>{log.push(action.do);return [];}};
 await P.propose(env,{items:[20,50].map(n=>({kind:'ma',type:'ema',n}))});
 const ask=q=>P.turn(q,env).run();
 await ask('replace step 2 with EMA 34');
 return {ask,env,log,st};
}
test('reading a saved description and refreshing a preview preserve undo and redo',async()=>{
 const {ask,log}=await fixture();
 assert.match((await ask('show version 1')).text,/EMA 50/);
 assert.match((await ask('show the plan')).text,/EMA 34/);
 assert.match((await ask('undo')).text,/EMA 50/);
 assert.match((await ask('redo')).text,/EMA 34/);
 assert.deepEqual(log,[]);
});
test('history reports item differences and current version without modifying the chart',async()=>{
 const {ask,log}=await fixture();
 assert.match((await ask('what changed?')).text,/EMA 50 → EMA 34/);
 assert.match((await ask('plan versions')).text,/2 \(current\)/);
 assert.deepEqual(log,[]);
});
test('restore and branch discard the obsolete redo path',async()=>{
 const {ask,log}=await fixture();
 await ask('swap step 1 with step 2');
 assert.match((await ask('restore version 1')).text,/EMA 50/);
 await ask('replace step 2 with EMA 89');
 assert.equal((await ask('redo')).ok,false);
 assert.doesNotMatch((await ask('plan history')).text,/EMA 34/);
 assert.deepEqual(log,[]);
});
test('a stale restore cannot replace a newer version or cross a panel switch',async()=>{
 const {ask,env,st,log}=await fixture();
 const pending=P.turn('restore version 1',env);
 await ask('swap step 1 with step 2');
 assert.equal((await pending.run()).ok,false);
 st.activeChart=2;
 assert.equal((await ask('undo')).ok,false);
 st.activeChart=1;
 assert.match((await ask('plan history')).text,/3 \(current\)/);
 assert.deepEqual(log,[]);
});
test('a failed refresh preserves both the current plan and earlier versions',async()=>{
 const {ask,st}=await fixture();
 st.ready=false;
 assert.equal((await ask('show the preview')).ok,false);
 st.ready=true;
 assert.match((await ask('show the preview')).text,/EMA 34/);
 assert.match((await ask('undo')).text,/EMA 50/);
});
test('compare chosen versions in either order without leaving the current preview',async()=>{
 const {ask,log}=await fixture();
 await ask('replace step 1 with EMA 13');
 assert.match((await ask('compare versions one and three')).text,/Preview 1 to 3[\s\S]*EMA 20 → EMA 13[\s\S]*EMA 50 → EMA 34/);
 assert.match((await ask('compare version 3 with version 1')).text,/EMA 13 → EMA 20/);
 assert.match((await ask('what changed since version two?')).text,/EMA 20 → EMA 13/);
 assert.match((await ask('plan versions')).text,/3 \(current\)/);
 assert.deepEqual(log,[]);
});
test('restore one archived setting without reverting subsequent edits to other steps',async()=>{
 const {ask,log}=await fixture();
 await ask('replace step 1 with EMA 13');
 assert.match((await ask('show version one')).text,/2\. EMA 50/);
 assert.match((await ask('explain step two from version one')).text,/EMA 50.*Recorded preview/);
 const restored=await ask('restore only step two from version one');
 assert.match(restored.text,/1\. EMA 13[\s\S]*2\. EMA 50/);
 assert.match((await ask('undo')).text,/2\. EMA 34/);
 assert.match((await ask('redo')).text,/2\. EMA 50/);
 assert.deepEqual(log,[]);
});
test('reinsert a missing step or explicitly choose its new destination',async()=>{
 const {ask,log}=await fixture();
 await ask('remove step 2');
 assert.equal((await ask('restore step 2 from version 1')).ok,false);
 assert.match((await ask('bring back step 2 from version 1')).text,/2\. EMA 50/);
 assert.match((await ask('replace step 1 with step 2 from version 2')).text,/1\. EMA 34[\s\S]*2\. EMA 50/);
 assert.deepEqual(log,[]);
});
test('invalid copies preserve the redo branch and stale edits cannot replace it',async()=>{
 const {ask,log,env}=await fixture();
 await ask('undo');
 for(const q of ['copy step 1 from version 2','restore step 2 from version 2?','add step 9 from version 1',
  'replace step 1 with step 2 from version 2 and approve','compare versions 1 and 9'])
  assert.equal((await ask(q)).ok,false,q);
 const queued=P.turn('add step 2 from version 2',env);
 await ask('show version 2');
 assert.equal((await queued.run()).ok,false);
 assert.match((await ask('redo')).text,/EMA 34/);
 assert.deepEqual(log,[]);
});

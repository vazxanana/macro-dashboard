import {test} from 'node:test';
import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
const tasks=createRequire(import.meta.url)('../assets/pet-tasks.js');
const request='mark and watch supply for breaks and demand for retests';
function page(){
 const state={market:'xau',frame:'1h',ready:true,activeChart:1,layout:1},layers=[];
 const bars=Array.from({length:60},(_,i)=>({time:1700000000+i*3600,open:10,close:10,high:11,low:9,
 ...({52:{open:12,close:11,high:15,low:10},54:{close:9},55:{open:8,close:9,high:10,low:5},57:{close:11}})[i]}));
 const cx={market:()=>state.market,interval:()=>state.frame,TZ:0,replay:()=>false,bars:()=>bars,
 series:{attachPrimitive:l=>layers.push(l),detachPrimitive:l=>layers.splice(layers.indexOf(l),1)}};
 const env={drawingChart:()=>cx,chartState:()=>state,now:()=>1000};
 const ask=q=>tasks.run(tasks.planContext(q,env)||tasks.plan(q),env);
 const advance=()=>bars.push({...bars.at(-1),time:bars.at(-1).time+3600});
 async function approve(q=request){
  const result=await ask(q);assert.ok(result.ok,result.text);
  const applied=await ask('approve drawing');assert.ok(applied.ok,applied.text);
 }
 return {state,cx,env,ask,bars,layers,advance,approve,suggest:()=>tasks.suggestZoneRoutine(env)};
}
async function corrected(){
 const p=page();await p.ask('learn my zone routines');
 for(let i=0;i<2;i++){
  assert.ok((await p.ask(request)).ok);
  await p.ask('change supply to returns');await p.ask('use forty candles');
  const receipt=await p.ask('approve drawing');assert.ok(receipt.ok,receipt.text);p.advance();
 }
 return p;
}
test('explain approvals and try removing one field without changing the selected settings',async()=>{
 const p=await corrected();await p.ask(request);
 const evidence=await p.ask('show correction evidence');
 assert.match(evidence.text,/Lookback.*50 → 40.*counted.*Supply.*breaks → returns.*Demand.*kept this setting/s);
 assert.match((await p.ask('what if I ignore the latest supply approval?')).text,/If excluded.*No matching supply suggestion.*Nothing changed/);
 assert.match((await p.ask('explain zone corrections')).text,/lookback.*2 of 2.*supply.*2 of 2/s);
 assert.equal(p.layers.length,2);
});
test('exclude one approval and restore it without extending the preview or erasing other settings',async()=>{
 const p=await corrected();await p.ask(request);
 p.env.now=()=>25000;
 const old=tasks.planContext('ignore previous lookback approval',p.env);
 assert.match((await p.ask('ignore latest supply approval')).text,/Excluded for this field only.*6 seconds/);
 assert.equal((await tasks.run(old,p.env)).ok,false);
 assert.doesNotMatch((await p.ask('explain zone corrections')).text,/supply from/);
 assert.match((await p.ask('why no supply correction?')).text,/Need two.*excluded by you/s);
 assert.match((await p.ask('restore 1 supply approval')).text,/Restored.*Suggestion.*breaks to returns/);
 assert.match((await p.ask('explain zone corrections')).text,/lookback.*supply/);
 p.env.now=()=>31000;
 assert.equal((await p.ask('approve drawing')).ok,false);
});
test('a copied suggestion never reinforces itself but a separate manual edit can teach a pattern',async()=>{
 const p=await corrected();
 for(let i=0;i<2;i++){
  await p.ask(request);
  assert.ok((await p.ask('use the supply correction')).ok);
  assert.ok((await p.ask('change demand to breaks')).ok);
  assert.ok((await p.ask('approve drawing')).ok);
  p.advance();
 }
 await p.ask(request);
 const evidence=(await p.ask('show correction evidence')).text;
 assert.match(evidence,/Supply.*2 previously suggested choices.*Demand.*visits → breaks/s);
 assert.match((await p.ask('explain zone corrections')).text,/supply.*2 of 2.*demand.*2 of 3/s);
});
test('reject feedback queued for another preview, a paused memory or unrelated chart',async()=>{
 for(const change of [async p=>{await p.ask('cancel zone plan');await p.ask(request);},
   async p=>p.ask('pause zone learning'),async p=>{p.state.activeChart=2;}]){
  const p=await corrected();await p.ask(request);
  const old=tasks.planContext('ignore the latest supply approval',p.env);
  await change(p);
  assert.equal((await tasks.run(old,p.env)).ok,false);
  assert.equal(p.layers.length,2);
 }
});

import {test} from 'node:test';
import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
const tasks=createRequire(import.meta.url)('../assets/pet-tasks.js');
const request='mark and watch supply for breaks and demand for breaks';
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
function attach(p){
 const row={market:'xau',frame:'1h',kind:'zones',count:45,watchPlan:[{side:'supply',filter:'returns'},{side:'demand',filter:'visits'}]};
 p.env.goalAccess=m=>m==='xau';
 p.env.zonePrefs=mode=>mode==='list'?[row]:false;
 return row;
}
test('retests and visits are the same zone filter, so a pin cannot invent a filter change',async()=>{
 const p=await corrected();attach(p);
 await p.ask('mark and watch supply for breaks and demand for retests');
 const r=await p.ask('what if I use my pinned demand filter and my usual lookback?');
 assert.match(r.text,/50 to 40.*unchanged/);
 assert.doesNotMatch(r.text,/retests to visits/);
 assert.match((await p.ask('review zone plan')).text,/50 candles.*breaks.*visits/);
});
test('compare pin and learning without changing the pending drawing',async()=>{
 const p=await corrected();attach(p);await p.ask(request);
 assert.match((await p.ask('compare this preview with my pin')).text,/50 candles.*pin uses 45.*Matches the pin/s);
 assert.match((await p.ask('what if I use my pinned demand filter and my usual lookback?')).text,/breaks to visits.*50 to 40.*unchanged/);
 assert.match((await p.ask('review zone plan')).text,/50 candles.*breaks.*breaks/);
});
test('combine one pin and one correction, undo together and keep the approval deadline',async()=>{
 const p=await corrected();attach(p);await p.ask(request);p.env.now=()=>25000;
 assert.match((await p.ask('use pinned lookback and my usual supply correction')).text,/45 candles.*returns.*breaks.*6 seconds/s);
 assert.match((await p.ask('undo zone plan edit')).text,/50 candles.*breaks.*breaks/);
 assert.match((await p.ask('use pinned both filters')).text,/50 candles.*returns.*visits/);
 p.env.now=()=>31000;assert.equal((await p.ask('approve drawing')).ok,false);
});
test('reject mismatched or incomplete pins and unavailable or conflicting corrections',async()=>{
 const p=page(),pin=attach(p);await p.ask(request);
 const old=tasks.planContext('use pinned supply only',p.env);
 pin.count=43;assert.equal((await tasks.run(old,p.env)).ok,false);
 pin.watchPlan.pop();
 for(const q of ['use pinned both filters','use pinned lookback and my usual supply','use pinned supply and my usual supply'])
  assert.equal((await p.ask(q)).ok,false,q);
 pin.frame='4h';assert.equal((await p.ask('does this match my pin?')).ok,false);
 assert.match((await p.ask('review zone plan')).text,/50 candles.*breaks.*breaks/);
});

import {test} from 'node:test';
import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
const tasks=createRequire(import.meta.url)('../assets/pet-tasks.js');
const both='mark supply and demand zones over the last 20 candles';
function page(){
 const bars=Array.from({length:60},(_,i)=>({time:1700000000+i*60,open:10,close:10,high:11,low:9,
  ...({52:{open:12,close:11,high:15.5,low:10},54:{close:9},55:{open:8,close:9,high:10,low:5},57:{close:11}})[i]}));
 const layers=[],state={market:'xau',frame:'1h',ready:true,activeChart:2,layout:2};
 const cx={market:()=>state.market,interval:()=>state.frame,TZ:0,replay:()=>false,bars:()=>bars,
   series:{attachPrimitive:l=>layers.push(l),detachPrimitive:l=>layers.splice(layers.indexOf(l),1)}};
 const env={drawingChart:()=>cx,chartState:()=>state,now:()=>1000};
 const plan=q=>tasks.planContext(q,env)||tasks.plan(q);
 const ask=q=>tasks.run(plan(q),env);
 return {bars,layers,state,cx,env,ask,plan};
}
async function preview(){
 const p=page(),r=await p.ask(both);
 assert.ok(r.ok,r.text);assert.match(r.text,/supply 12 to 15.5, demand 5 to 8/);
 assert.equal(p.layers.length,0);return p;
}

for(const [q,expected] of [
 ['why did you choose supply?',/supply 12 to 15.5, width 3.5.*6 completed candles.*Close 9 fell below the pivot low 10/],
 ['explain the demand zone',/demand 5 to 8, width 3.*3 completed candles.*Close 11 rose above the pivot high 10/],
 ['which one is closer',/Tie.*last completed close of 10.*Supply 2, demand 2/],
 ['which zone is wider?',/supply is wider.*Supply 3.5, demand 3/],
 ['which zone is newer?',/demand is newer.*Supply 6, demand 3/],
 ['which zone is older?',/supply is older/],
 ['which one is narrower?',/demand is narrower/],
 ['why these zones?',/supply 12.*\ndemand 5/],
 ['explain that zone',/Which zone/]
]){
 test('read-only evidence - '+q,async()=>{
  const p=await preview();p.env.now=()=>26000;
  assert.match((await p.ask(q)).text,expected);
  assert.match((await p.ask('review zone preview')).text,/5 seconds left/);
  assert.equal(p.layers.length,0);
 });
}
test('count completed touches even on an exact edge and exclude forming candle',async()=>{
 const p=await preview();p.bars[58].high=12;p.bars[59].high=13;
 assert.match((await p.ask('show retests for supply')).text,/1 completed candle touched.*most recently/);
 p.bars[58].close=12;
 assert.match((await p.ask('which zone is closer to price')).text,/supply is closer.*Supply 0, demand 4/);
 assert.match((await p.ask('how far away is supply')).text,/12 was inside/);
});
test('single-side evidence follows edits, while an old question cannot read the new preview',async()=>{
 const p=await preview(),old=p.plan('why these zones');
 await p.ask('actually demand');
 assert.equal((await tasks.run(old,p.env)).ok,false);
 assert.match((await p.ask('explain that zone')).text,/demand 5 to 8/);
 assert.match((await p.ask('which one is wider')).text,/Only demand/);
 assert.match((await p.ask('explain supply')).text,/missing/);
 assert.equal(p.layers.length,0);
});
test('provisional pivot is marked even when the forming candle supplies the exit',async()=>{
 const p=page();Object.assign(p.bars[57],{low:4,open:8,close:9,high:10});p.bars[59].close=11;
 await p.ask(both);
 assert.match((await p.ask('explain demand')).text,/Forming price 11.*Provisional/);
});

test('choose by width or age, then undo without attaching drawings',async()=>{
 const p=await preview();
 assert.match((await p.ask('keep the narrower zone')).text,/demand 5 to 8/);
 assert.doesNotMatch((await p.ask('review zone preview')).text,/supply/);
 await p.ask('undo zone preview edit');
 assert.match((await p.ask('show only the older one')).text,/supply 12 to 15.5/);
 assert.doesNotMatch((await p.ask('review zone preview')).text,/demand/);
 assert.equal(p.layers.length,0);
});
test('ties require a side and a forming candle cannot decide the closest zone',async()=>{
 const p=await preview();p.bars[59].close=9;
 assert.match((await p.ask('keep the closer one')).text,/Both zones match/);
 assert.match((await p.ask('review zone preview')).text,/supply.*demand/);
 p.bars[58].close=9;
 assert.match((await p.ask('use the nearest zone')).text,/demand 5 to 8/);
 assert.equal(p.layers.length,0);
});

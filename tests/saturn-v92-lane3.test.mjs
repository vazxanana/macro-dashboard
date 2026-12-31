import {test} from 'node:test';
import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
const tasks=createRequire(import.meta.url)('../assets/pet-tasks.js');
async function page(left=103.5,right=103.5,delay=0,layout=1){
 const bars=Array.from({length:21},(_,i)=>({time:1700000000+i*60,open:80+i,close:80+i,low:70+i,high:90+i,
   ...({20:{close:101,high:200,low:1}})[i]}));
 bars[14].high=left;bars[17].high=right;
 let view={from:1,to:16};
 const moves=[],scale={getVisibleLogicalRange:()=>({...view}),setVisibleLogicalRange:r=>{moves.push(r);view={...r};}};
 const layers=[],state={market:'xau',frame:'1h',ready:true,activeChart:1,layout};
 const cx={market:()=>state.market,interval:()=>state.frame,TZ:0,replay:()=>false,bars:()=>bars,
   chart:{timeScale:()=>scale},series:{attachPrimitive:l=>layers.push(l),detachPrimitive:l=>layers.splice(layers.indexOf(l),1)}};
 const env={drawingChart:()=>cx,chartState:()=>state,now:()=>1000};
 const plan=q=>tasks.planContext(q,env)||tasks.plan(q);
 const ask=q=>tasks.run(plan(q),env);
 const ok=async q=>{const r=await ask(q);assert.ok(r.ok,q+' • '+r.text);return r.text;};
 const finish=(close,low=close,high=close)=>{
  const t=bars.at(-1).time;
  Object.assign(bars.at(-1),{open:close,close,low,high});
  bars.push({time:t+60,open:100,close:150,low:1,high:999});
 };
 await ok('draw a trend line from low 10 candles ago to close 5 candles ago to close 2 candles ago');
 await ok('approve drawing');
 for(let i=0;i<delay;i++)finish(100+i);
 await ok('draw a trend line from high '+(6+delay)+' candles ago to high '+(3+delay)+' candles ago');
 await ok('approve drawing');
 return {bars,layers,state,cx,env,ask,plan,ok,finish,moves,scale};
}
const compare='compare trendlines 1 and 2';
async function sample(...args){
 const p=await page(...args);
 for(const price of [99,100,103,103.5,105,104])p.finish(price);
 return p;
}
const focus='zoom to the latest intersection',restore='restore my chart view';
async function ready(...args){const p=await sample(...args);await p.ok(compare);return p;}
test('between-bar intersection frames both bounding candles, before and after navigate independently',async()=>{
 const p=await ready();
 assert.match(await p.ok(focus+' with 1 bar of context'),/Intersection between.*#1 103.*#1 104.*Exact time unknown/);
 assert.deepEqual(p.moves[0],{from:20,to:26});
 await p.ok('focus on the bar before the crossing');await p.ok('zoom to the candle after the crossing');
 assert.deepEqual(p.moves.map(r=>r.from),[20,16,17]);
 await p.ok(restore);assert.deepEqual(p.moves.at(-1),{from:1,to:16});assert.equal(p.layers.length,2);
});
test('sampled intersection and adjacent positions',async()=>{
 const p=await ready(103,103);await p.ok('did they cross');
 assert.match(await p.ok('focus on the selected intersection'),/Sampled intersection.*gap 0/);
 await p.ok('focus on the bar before the crossing');await p.ok('focus on the bar after the crossing');
 assert.deepEqual(p.moves.map(r=>r.from),[16,15,17]);
});
test('closest separation respects selected and latest ties',async()=>{
 const p=await ready();await p.ok('when were they closest');
 assert.match(await p.ok('zoom in on that'),/earliest tie.*#1 103,/);
 assert.match(await p.ok('focus on the latest closest separation'),/latest tie.*#1 104,/);
 await p.ok('zoom to selected closest gap with 1 bar of context');
 assert.deepEqual(p.moves.map(r=>r.from),[16,17,21]);
 await p.ok(restore);assert.deepEqual(p.moves.at(-1),{from:1,to:16});
});
test('window excludes earlier crossing and closest evidence outside the selected history',async()=>{
 const p=await ready();await p.ok('compare last 2 shared bars');
 assert.equal((await p.ask(focus)).ok,false);
 assert.match(await p.ok('focus on the closest approach'),/#1 104,/);assert.equal(p.moves.length,1);
});
test('boundary contact cannot prove a side switch',async()=>{
 const p=await ready(103,103);await p.ok('compare last 3 shared bars');
 assert.match(await p.ok(focus),/Meeting without a verified side switch/);
 assert.equal((await p.ask('focus on the bar before the crossing')).ok,false);
});
test('parallel and coincident lines have no distinct intersection',async()=>{
 for(const args of [[96,99],[94,97]]){
  const p=await ready(...args);assert.equal((await p.ask(focus)).ok,false);
  assert.equal(p.moves.length,0);await p.ok('focus on the closest separation');
 }
});
test('no full candles, absent selection and mismatched selection leave chart untouched',async()=>{
 const p=await page();await p.ok(compare);assert.equal((await p.ask(focus)).ok,false);
 const q=await ready();await q.ok('compare their slopes');assert.equal((await q.ask('focus on that')).ok,false);
 await q.ok('when were they closest');assert.equal((await q.ask('zoom to selected intersection')).ok,false);
 assert.equal(p.moves.length+q.moves.length,0);
});
test('manual pan blocks queued focus and restore until explicit refresh',async()=>{
 const p=await ready(),plan=p.plan(focus);p.scale.setVisibleLogicalRange({from:2,to:17});
 assert.equal((await tasks.run(plan,p.env)).ok,false);
 await p.ok('refresh line comparison');await p.ok(focus);
 p.scale.setVisibleLogicalRange({from:5,to:22});
 for(const q of ['focus on closest gap',restore])assert.equal((await p.ask(q)).ok,false);
 assert.deepEqual(p.moves.at(-1),{from:5,to:22});
});
test('restore rejects interior replacement and supports prepended candles',async()=>{
 const p=await ready();await p.ok(focus);p.bars[3].time++;
 assert.equal((await p.ask(restore)).ok,false);p.bars[3].time--;
 p.bars.unshift({...p.bars[0],time:p.bars[0].time-60});
 p.scale.setVisibleLogicalRange({from:17,to:27});await p.ok(restore);
 assert.deepEqual(p.moves.at(-1),{from:2,to:17});
});
for(const [what,edit] of Object.entries({
 'early anchor':p=>p.bars[10].low++,'second anchor':p=>p.bars[17].high++,
 'new close':p=>p.finish(107),'revised close':p=>p.bars[23].high++,
 'older timeline':p=>p.bars[2].time++,'forming timestamp':p=>p.bars.at(-1).time++,
 'expired context':p=>p.env.now=()=>61000,'superseded selection':p=>p.ok('swap the lines'),
 'panel switch':p=>p.state.activeChart++,'replay':p=>p.cx.replay=()=>true,
 'hidden panel':p=>p.cx.visible=()=>false
}))test('queued focus rejects '+what,async()=>{
 const p=await ready(),plan=p.plan(focus);await edit(p);
 assert.equal((await tasks.run(plan,p.env)).ok,false);assert.equal(p.moves.length,0);
});
test('linked panels are read only',async()=>{
 const p=await ready(103,103,0,2);assert.match((await p.ask(focus)).text,/single chart/);assert.equal(p.moves.length,0);
});
test('anchor revision while zooming prevents confirmation, restore remains available',async()=>{
 const p=await ready(),set=p.scale.setVisibleLogicalRange;
 p.scale.setVisibleLogicalRange=r=>{set(r);p.scale.setVisibleLogicalRange=set;p.bars[17].high++;};
 assert.equal((await p.ask(focus)).ok,false);await p.ok(restore);assert.deepEqual(p.moves.at(-1),{from:1,to:16});
});
test('failed range application rolls back unless a manual pan intervened',async()=>{
 for(const pan of [false,true]){
  const p=await ready(),set=p.scale.setVisibleLogicalRange;
  p.scale.setVisibleLogicalRange=r=>{set(r);p.scale.setVisibleLogicalRange=set;if(pan)set({from:5,to:18});throw Error('chart failure');};
  assert.equal((await p.ask(focus)).ok,false);assert.deepEqual(p.moves.at(-1),pan?{from:5,to:18}:{from:1,to:16});
 }
});
test('refreshed timeline starts a new restore point after earlier history is replaced',async()=>{
 const p=await ready();await p.ok(focus);const previous=p.moves.at(-1);
 p.bars[3].time++;await p.ok('refresh line comparison');
 await p.ok('focus on the latest closest gap');await p.ok(restore);
 assert.deepEqual(p.moves.at(-1),previous);
});
test('already focused view creates no artificial restore point',async()=>{
 const p=await ready();p.scale.setVisibleLogicalRange({from:16,to:26});await p.ok('refresh line comparison');
 assert.match(await p.ok(focus),/already in position/);assert.equal(p.moves.length,1);
 assert.equal((await p.ask(restore)).ok,false);
});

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
const review='review the channel between trendlines 1 and 2';
const position='show channel position between trendlines 1 and 2',last='when was the last verified shift';
async function sample(prices=[101,103,104,105.5,106.5,106,108.5],left=96,right=99,layout=1){
 const p=await page(left,right,0,layout);
 p.finish(120);for(const v of prices)p.finish(v,1,200);
 await p.ok(position);return p;
}
const focus='zoom to first midpoint shift',restore='restore my chart view';
test('selected candle is the confirming close after any midpoint ties',async()=>{
 const p=await sample();await p.ok('inspect first midpoint shift');assert.equal(p.moves.length,0);
 assert.match(await p.ok('zoom in on that'),/Shift 1 of 3.*Confirmation candle.*close 105.5.*upper half at 75%/);
 assert.equal(p.moves[0].from,17);
 assert.match(await p.ok('focus on the bar before the crossing'),/close 104.*midpoint at 50%/);
 assert.match(await p.ok('focus on the prior half close'),/close 101.*lower half/);
 assert.deepEqual(p.moves.map(m=>m.from),[17,16,14]);
});
test('whole shift frames both endpoints, context padding and restore are exact',async()=>{
 const p=await sample();await p.ok(focus);
 assert.match(await p.ok('focus on both shift candles with 1 bar of context'),/close 101.*2 intervening midpoint closes.*close 105.5/);
 assert.deepEqual(p.moves.at(-1),{from:18,to:27});
 await p.ok(restore);assert.deepEqual(p.moves.at(-1),{from:1,to:16});assert.equal(p.layers.length,2);
});
test('previous and next crossings preserve cursor and one restore point',async()=>{
 const p=await sample();
 await p.ok('zoom to midpoint crossing 2');
 assert.match(await p.ok('take me to the previous crossing'),/Shift 1 of 3/);
 assert.equal((await p.ask('zoom to previous midpoint shift')).ok,false);
 await p.ok('focus on next midpoint crossing');await p.ok('zoom to the next one');
 assert.equal((await p.ask('focus on next crossing')).ok,false);
 assert.deepEqual(p.moves.map(m=>m.from),[19,17,19,20]);
 assert.match(await p.ok('show the evidence'),/Shift 3 of 3/);
 await p.ok(restore);assert.deepEqual(p.moves.at(-1),{from:1,to:16});
});
test('last verified shift and evidence preserve selection but exclude forming bar',async()=>{
 const p=await sample();await p.ok(last);
 await p.ok('focus on the selected candle');
 assert.match((await p.ask('focus on the bar after the crossing')).text,/No later completed/);
 assert.equal(p.moves.length,1);assert.equal(p.moves[0].from,20);
});
test('bar after crossing can document the end of channel continuity',async()=>{
 const p=await sample([101,104,108,104]);await p.ok(focus);
 assert.match(await p.ok('focus on the candle after the shift'),/close 108.*outside.*continuity ended/);
});
test('position summary requires an explicit selection, then window resets it',async()=>{
 const p=await sample();assert.equal((await p.ask('zoom to selected shift')).ok,false);
 await p.ok(last);await p.ok('show last 2 channel bars');
 assert.equal((await p.ask('focus on that')).ok,false);
 assert.match(await p.ok(focus),/Shift 1 of 1/);
});
test('no shift is fabricated across equality, outside, collapse or crossing',async()=>{
 for(const args of [[[102,103,104]],[[101,107,105]],[[101,102,103,104,105],103,103],[[101,102,103,104,105],103.5,103.5],[[101,102],94,97], [ [] ]]){
  const p=await sample(...args);assert.equal((await p.ask(focus)).ok,false);assert.equal(p.moves.length,0);
 }
});
test('explicit midpoint navigation after basic channel history and pending preview',async()=>{
 const p=await sample();await p.ok(review);await p.ok('draw a box around the last 10 candles');
 await p.ok('zoom to latest midpoint crossing');await p.ok('approve drawing');assert.equal(p.layers.length,3);
});
test('manual pan survives queued zoom, text evidence and attempted restore',async()=>{
 const p=await sample(),plan=p.plan(focus);p.scale.setVisibleLogicalRange({from:2,to:17});
 assert.equal((await tasks.run(plan,p.env)).ok,false);
 await p.ok(last);assert.equal((await p.ask('focus on that')).ok,false);
 await p.ok('refresh channel position');await p.ok(focus);
 p.scale.setVisibleLogicalRange({from:4,to:19});
 assert.equal((await p.ask('zoom to next crossing')).ok,false);
 assert.equal((await p.ask(restore)).ok,false);
 assert.deepEqual(p.moves.at(-1),{from:4,to:19});
});
for(const [what,edit] of Object.entries({
 'early anchor':p=>p.bars[10].low++,'second anchor':p=>p.bars[17].high++,
 'new close':p=>p.finish(107),'revised midpoint':p=>p.bars[23].close++,
 'timeline':p=>p.bars[3].time++,'forming timestamp':p=>p.bars.at(-1).time++,
 'expiry':p=>p.env.now=()=>61000,'replay':p=>p.cx.replay=()=>true,
 'panel switch':p=>p.state.activeChart++,'hidden panel':p=>p.cx.visible=()=>false,
 'superseded selection':p=>p.ok('inspect first midpoint shift')
}))test('queued navigation rejects '+what,async()=>{
 const p=await sample();await p.ok(last);const plan=p.plan('focus on that');await edit(p);
 assert.equal((await tasks.run(plan,p.env)).ok,false);assert.equal(p.moves.length,0);
});
test('linked chart allows reading only',async()=>{
 const p=await sample(undefined,96,99,2);await p.ok(last);
 assert.match((await p.ask(focus)).text,/single chart/);assert.equal(p.moves.length,0);
});
test('replacement during zoom prevents confirmation and later restore checks timeline',async()=>{
 const p=await sample(),set=p.scale.setVisibleLogicalRange;
 p.scale.setVisibleLogicalRange=r=>{set(r);p.scale.setVisibleLogicalRange=set;p.bars[23].close++;};
 assert.equal((await p.ask(focus)).ok,false);
 p.bars[3].time++;assert.equal((await p.ask(restore)).ok,false);
 p.bars[3].time--;await p.ok(restore);assert.deepEqual(p.moves.at(-1),{from:1,to:16});
});
test('range application failure rolls back only if user did not pan',async()=>{
 for(const pan of [false,true]){
  const p=await sample(),set=p.scale.setVisibleLogicalRange;
  p.scale.setVisibleLogicalRange=r=>{set(r);p.scale.setVisibleLogicalRange=set;if(pan)set({from:6,to:18});throw Error('chart failure');};
  assert.equal((await p.ask(focus)).ok,false);
  assert.deepEqual(p.moves.at(-1),pan?{from:6,to:18}:{from:1,to:16});
 }
});
test('verified restore retains selection for fresh navigation and invalidates queued jumps',async()=>{
 const p=await sample();await p.ok(focus);const queued=p.plan('zoom to next crossing');
 await p.ok(restore);assert.equal((await tasks.run(queued,p.env)).ok,false);
 assert.match(await p.ok('zoom to next crossing'),/Shift 2 of 3.*close 106 /);
 await p.ok(restore);assert.deepEqual(p.moves.at(-1),{from:1,to:16});
});
test('text-only shift inspection never moves the viewport or consumes a restore point',async()=>{
 const p=await sample();await p.ok(focus);await p.ok('show the next shift');await p.ok('show the evidence');
 assert.equal(p.moves.length,1);await p.ok(restore);
 assert.deepEqual(p.moves.at(-1),{from:1,to:16});
});

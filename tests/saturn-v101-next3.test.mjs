import {test} from 'node:test';
import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
const tasks=createRequire(import.meta.url)('../assets/pet-tasks.js');
const command='draw 2 support levels and 2 resistance levels over 20 bars';
async function page(){
 const bars=Array.from({length:21},(_,i)=>({time:1700000000+i*60,open:100,close:100,low:99,high:101,
   ...({3:{low:94},6:{high:106},9:{low:96},12:{high:104},20:{high:120,low:80,close:100}})[i]}));
 const layers=[],state={market:'xau',frame:'1h',ready:true,activeChart:2,layout:2};
 const cx={market:()=>state.market,interval:()=>state.frame,TZ:0,replay:()=>false,bars:()=>bars,
   series:{attachPrimitive:l=>layers.push(l),detachPrimitive:l=>layers.splice(layers.indexOf(l),1)}};
 const env={drawingChart:()=>cx,chartState:()=>state,now:()=>1000};
 const plan=q=>tasks.planContext(q,env)||tasks.plan(q);
 const ask=q=>tasks.run(plan(q),env);
 const ok=async q=>{const r=await ask(q);assert.ok(r.ok,q+' • '+r.text);return r.text;};
 const finish=(close,low=close,high=close)=>{
  const t=bars.at(-1).time;
  Object.assign(bars.at(-1),{open:close,close,low,high});
  bars.push({time:t+60,open:100,close:100,low:1,high:999});
 };
 Object.assign(bars[4],{close:102,high:102});Object.assign(bars[7],{close:98,low:98}); await ok(command);await ok('approve drawing');
 return {bars,layers,state,cx,env,ask,plan,ok,finish};
}
async function prepare(preview=false){
 const p=await page();
 await p.ok('mark supply and demand zones over the last 20 candles');await p.ok('approve drawing');
 await p.ok('draw fib from support 2 to resistance 2');
 if(!preview)await p.ok('approve drawing');
 return p;
}
const band='draw a Fibonacci band between 38.2% and 61.8%';
async function chart(){
 const p=await prepare();await p.ok(band);await p.ok('approve drawing');
 p.add=(open,high,low,close)=>{
  p.finish(close,low,high);p.bars.at(-2).open=open;
 };
 return p;
}
async function series(){
 const p=await chart();
 p.add(100,120,80,103);
 p.add(103,104,101,102);
 p.add(102,103,100,101);
 p.add(101,102,98,98.584);
 p.add(100,101,97,98);
 p.add(97,100,96,99);
 p.add(100,103,99,102);
 return p;
}
test('forming candle and approval extremes excluded, no invented history',async()=>{
 const p=await chart();assert.match(await p.ok('review fib band'),/Waiting for the first full/);
 p.add(100,120,80,103);assert.match(await p.ok('review Fibonacci band history'),/Waiting for the first full/);
 p.add(103,104,102,103);assert.match(await p.ok('review fib band'),/1 full completed candle. 0 contact candles.*0 entries.*0 exits/);
});
test('contacts split into wick and body without counting anchors',async()=>{
 const p=await series();assert.match(await p.ok('review fib band contacts'),/drawing 4.*6 full completed candles. 6 contact candles \(1 wick only, 5 body\).*3 closes inside including 1 on an edge/);
});
test('closing transitions count reentry separately from continuous inside closes',async()=>{
 const p=await series();assert.match(await p.ok('review fib band'),/2 entries including 1 reentry, 2 exits.*Last close 102 above/);
 assert.match(await p.ok('show first entry'),/entry 1 of 2.*close 101 \(inside\).*Previous close 102 \(above\)/);
 assert.match(await p.ok('show latest re-entry'),/close 99 \(inside\).*Previous close 98 \(below\)/);
});
test('first and last exit include evidence for opposite sides',async()=>{
 const p=await series();await p.ok('review fib band');
 assert.match(await p.ok('first exit'),/close 98 \(below\)/);
 assert.match(await p.ok('show exit 2'),/close 102 \(above\)/);
 assert.equal((await p.ask('show third exit')).ok,false);
});
test('wick-only contact has actual timestamp and OHLC',async()=>{
 const p=await series();
 assert.match(await p.ok('inspect first fib band wick'),/wick 1 of 1 .*2023-11-14.*open 103, high 104, low 101, close 102 \(above\).*contact, wick/);
});
test('edge equality counts inside, repeated close does not add an entry',async()=>{
 const p=await series();await p.ok('review fib band');
 assert.match(await p.ok('show edge close'),/98.584 \(inside\).*Previous close 101 \(inside\)/);
});
test('opposite closes outside never imply a traded crossing or inside entry',async()=>{
 const p=await chart();p.finish(104);p.finish(97);
 assert.match(await p.ok('review fib band'),/0 contact.*0 entries.*0 exits, 1 opposite-side/);
 assert.match(await p.ok('show pass through'),/do not prove a traded crossing/);
});
test('time gap retains contacts but suppresses inferred transitions',async()=>{
 const p=await chart();p.finish(104);p.bars.at(-1).time+=60;p.finish(100);
 assert.match(await p.ok('review fib band'),/1 contact.*0 entries.*1 time gap excluded/);
});
test('follow-up sees appended evidence but rejects revised prior candles',async()=>{
 const p=await series();await p.ok('review fib band');p.finish(100);
 assert.match(await p.ok('latest entry'),/entry 3 of 3/);p.bars.at(-3).high++;
 assert.equal((await p.ask('first entry')).ok,false);
});
test('read-only review and numbered scope preserve waiting second band and deadline',async()=>{
 const p=await series(),original=p.layers.slice();await p.ok('draw fib band 0 to 50');
 p.env.now=()=>26000;assert.match(await p.ok('review approved fib band on drawing 4'),/6 full completed/);
 assert.match(await p.ok('review fib band'),/5 seconds left/);assert.deepEqual(p.layers,original);
});
test('changed panel, edited original evidence and removed source history fail closed',async()=>{
 const p=await series();p.state.activeChart=1;assert.equal((await p.ask('review fib band')).ok,false);
 p.state.activeChart=2;p.bars[3].low--;assert.equal((await p.ask('review fib band')).ok,false);
 p.bars.splice(0,21);assert.equal((await p.ask('review fib band')).ok,false);
});
test('queued review cannot follow undo and replacement',async()=>{
 const p=await series();const step=p.plan('review fib band');
 await p.ok('undo Saturn drawing');await p.ok('draw fib band 0 to 50');await p.ok('approve drawing');
 assert.equal((await tasks.run(step,p.env)).ok,false);
});
test('malformed OHLC and duplicate times reject counts',async()=>{
 const p=await series();p.bars.at(-2).high=50;assert.equal((await p.ask('review fib band')).ok,false);
 p.bars.at(-2).high=104;p.bars.at(-2).time=p.bars.at(-3).time;assert.equal((await p.ask('review fib band')).ok,false);
});

test('session break immediately before approval does not hide ordinary later entries',async()=>{
 const p=await prepare();p.finish(102);p.bars.at(-1).time+=3600;
 await p.ok(band);await p.ok('approve drawing');p.finish(103);p.finish(100);
 assert.match(await p.ok('review fib band'),/1 entry including 0 reentries.*0 time gaps/);
});

test('closing streaks include boundary prices and separate ties after time gaps',async()=>{
 const p=await series();
 await p.ok('review fib band');
 assert.match(await p.ok('how long did it stay inside?'),/2 consecutive closes.*Current run • 0 closes/);
 p.add(100,101,99,100);p.add(100,101,99,100);
 assert.match(await p.ok('longest closing streak'),/2 runs tied.*Current run • 2 closes/);
 p.bars.at(-1).time+=60;p.add(100,101,99,100);
 assert.match(await p.ok('how long did price stay in the fib band?'),/2 runs tied.*Current run • 1 close\./);
});
test('no inside close means no invented holding period',async()=>{
 const p=await chart();p.add(100,120,80,103);p.add(103,104,100,102);
 assert.match(await p.ok('longest fib band closing streak'),/No completed close inside/);
});

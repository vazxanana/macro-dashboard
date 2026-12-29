import {test} from 'node:test';
import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
const tasks=createRequire(import.meta.url)('../assets/pet-tasks.js');
const cmd='preview a custom SMA 2 minus SMA 3 on close with SMA 2 signal';
const marks='mark spread signal crossings';
function page(prices=[10,10,10,12,14,12,10,12,14]){
 const bars=[...prices,999].map((close,i)=>({time:1700000000+i*60,open:10,close,low:5,high:Math.max(20,close)}));
 const layers=[],state={market:'xau',frame:'1m',ready:true,activeChart:2,layout:2};
 const cx={market:()=>state.market,interval:()=>state.frame,TZ:0,replay:()=>false,bars:()=>bars,
 chart:{timeScale:()=>({timeToCoordinate:t=>(t-bars[0].time)/60})},
 series:{priceToCoordinate:p=>200-p,attachPrimitive:l=>layers.push(l),detachPrimitive:l=>layers.splice(layers.indexOf(l),1)}};
 const env={drawingChart:()=>cx,chartState:()=>state,now:()=>1000};
 const plan=q=>tasks.planContext(q,env)||tasks.plan(q);
 const ask=q=>{const steps=plan(q);assert.ok(steps,q);return tasks.run(steps,env)};
 const ok=async q=>{const r=await ask(q);assert.ok(r.ok,q+' • '+r.text);return r.text};
 return {bars,layers,state,cx,env,plan,ask,ok};
}
async function preview(prices){const p=page(prices);await p.ok(cmd);return p;}
test('oldest crossing explains consecutive values at full precision',async()=>{
 const p=await preview();
 const text=await p.ok('show first spread crossing');
 assert.match(text,/Crossing 1 of 2.*down at 2023-11-14 22:18:20 UTC/);
 assert.match(text,/Prior side .*input 14, close 14, fast 13, slow 12, spread 1/);
 assert.match(text,/Cross .*input 12, close 12, fast 13, slow 12.666666666666666.*below/);
 assert.equal(p.layers.length,0);
});
test('step in both directions without wrapping or changing cursor on miss',async()=>{
 const p=await preview();await p.ok('inspect spread crossover 2');
 assert.equal((await p.ask('next spread crossing')).ok,false);
 assert.match(await p.ok('previous spread cross'),/Crossing 1 of 2/);
 assert.match(await p.ok('next spread crossing'),/Crossing 2 of 2/);
});
test('exact timestamp selects the event and rejects approximate times',async()=>{
 const p=await preview();assert.match(await p.ok('show spread crossing at 2023-11-14 22:20:20 UTC'),/Crossing 2 of 2/);
 assert.equal((await p.ask('show spread crossing at 2023-11-14 22:20:21 UTC')).ok,false);
 assert.match(await p.ok('explain this spread crossing'),/up at 2023-11-14 22:20:20/);
});
test('summary filters follow navigation and clear to full sample',async()=>{
 const p=await preview();await p.ok('show down spread crossings over last 4 bars');
 assert.match(await p.ok('show selected spread crossing'),/Filter .*down, last 4.*Crossing 1 of 1.*before filter/s);
 assert.equal((await p.ask('next spread crossing')).ok,false);
 assert.match(await p.ok('clear spread filters'),/all, last 5.*Crossing 2 of 2/);
});
test('empty filter is explicit, invalid size cannot reset it',async()=>{
 const p=await preview();assert.match(await p.ok('filter spread crossings to down over last 2 bars'),/0 matching/);
 assert.equal((await p.ask('filter spread crossings to all over last 6 bars')).ok,false);
 assert.match((await p.ask('show first spread crossing')).text,/down, last 2/);
});
test('adjacent historical context cannot use a forming candle',async()=>{
 const p=await preview();await p.ok('latest spread crossing');
 const text=await p.ok('show 1 bar around this spread crossing');
 assert.equal(text.split('\n').length,4);assert.doesNotMatch(text,/input 999/);
 assert.equal((await p.ask('show 2 bars after this spread crossover')).ok,false);
});
test('ties bridge strict sides without separate events',async()=>{
 const p=await preview([10,10,10,12,10,10]);
 assert.match(await p.ok('show first spread crossing'),/Intervening ties 1.*equal within tolerance.*below/s);
});
test('source comparison reports ties separately, preserves original cursor and settings',async()=>{
 const p=await preview();await p.ok('first spread crossing');
 const text=await p.ok('compare spread with open');
 assert.match(text,/source close vs open.*5 matched bars.*0 agree, 0 disagree, 5 tied.*Only original 2, only alternative 0/);
 assert.match(text,/Alternative .*input 10, spread 0, signal 0/);
 assert.match(await p.ok('selected spread crossing'),/on close.*Crossing 1 of 2/);
});
test('opposite direction on identical timestamps remains disagreement',async()=>{
 const p=page();for(const b of p.bars.slice(0,-1))b.open=24-b.close;
 await p.ok(cmd);assert.match(await p.ok('compare the spread using open'),/0 agree, 5 disagree.*0 same direction, 2 opposite/);
});
test('slow period comparison excludes extra warmup and retained reference cannot generate a crossing',async()=>{
 const p=await preview();
 assert.match(await p.ok('compare spread with slow period 5'),/3 matched bars from .*22:19:20.*reference .*22:18:20.*\nOriginal .*Crossings 1/);
 assert.equal((await p.ask('compare spread with slow period 5 over last 4 bars')).ok,false);
});
test('signal and fast sensitivity use same source and unit without creating edit history',async()=>{
 const p=await preview();await p.ok('change slow period to 4');await p.ok('use bps');
 assert.match(await p.ok('what if the spread used fast period 3'),/basis points.*fast period 2 vs 3/);
 assert.match(await p.ok('compare spread with signal period 3'),/signal period 2 vs 3.*3 matched bars/);
 assert.match(await p.ok('undo spread edit'),/price units/);
});
test('matched crossings apply current direction and history window',async()=>{
 const p=await preview();await p.ok('filter spread crossings to up over last 2 bars');
 const text=await p.ok('compare spread with typical price');
 assert.match(text,/2 matched bars.*Crossing filter .*up.*1 same direction/);
 assert.match(text,/Selected crossing .*same direction on both/);
});
test('invalid variants and short warm-up leave selection available',async()=>{
 const p=await preview();await p.ok('first spread crossing');
 for(const name of ['close','fast period 3','signal period 0','source volume','slow period 8','slow period 30'])
  assert.equal((await p.ask('compare spread with '+name)).ok,false,name);
 assert.match(await p.ok('selected spread crossing'),/Crossing 1 of 2/);
});
test('queued selectors cannot drift after a newer selection, edit or history change',async()=>{
 const p=await preview();await p.ok('first spread crossing');const queued=p.plan('next spread crossing');
 await p.ok('latest spread crossing');assert.equal((await tasks.run(queued,p.env)).ok,false);
 await p.ok('change signal to EMA 2');assert.equal((await p.ask('selected spread crossing')).ok,false);
 p.bars[1].close=11;assert.equal((await p.ask('compare spread with open')).ok,false);
});
test('marker preview remains separately authorized, comparisons never draw',async()=>{
 const p=await preview();await p.ok('compare spread with open');await p.ok(marks);
 assert.equal((await p.ask('first spread crossing')).ok,false);assert.equal(p.layers.length,0);
 await p.ok('approve drawing');assert.equal(p.layers.length,1);
});
test('explicit filtered marker preview carries only the retained direction and scope',async()=>{
 const p=await preview();assert.equal((await p.ask('mark filtered spread crossings')).ok,false);
 await p.ok('filter spread crossings to down over last 4 bars');await p.ok('compare spread with open');
 assert.match(await p.ok('mark filtered spread crossings'),/1 down signal crossing in the last 4 completed bars.*Marker preview only/);
 assert.equal(p.layers.length,0);await p.ok('cancel spread markers');assert.equal(p.layers.length,0);
});

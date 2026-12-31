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
async function sample(values=[102,106,108,105,104,106],left=96,right=99,layout=1){
 const p=await page(left,right,0,layout);
 p.finish(120);for(const v of values)p.finish(v,1,200);
 await p.ok(review);return p;
}
const focus='zoom to first channel break',restore='restore my chart view';
test('break to return then next break and boundary return share original restore',async()=>{
 const p=await sample();
 assert.match(await p.ok(focus),/Break 1 above.*close 106/);
 assert.match(await p.ok('focus on its return'),/Return candle for break 1.*close 105/);
 await p.ok('take me to the next break');
 assert.match(await p.ok('zoom to that return'),/Boundary return after 1 bar/);
 assert.deepEqual(p.moves.map(r=>r.from),[15,17,18,19]);
 await p.ok(restore);assert.deepEqual(p.moves.at(-1),{from:1,to:16});assert.equal(p.layers.length,2);
});
test('text picks never pan, contextual focus preserves selected event and user padding',async()=>{
 const p=await sample();await p.ok('show channel break 2');await p.ok('inspect its return');
 assert.equal(p.moves.length,0);
 await p.ok('zoom in on that with 1 bar of context');assert.equal(p.moves[0].from,23);
 await p.ok('focus on the selected break');assert.equal(p.moves[1].from,18);
 await p.ok('focus on the previous channel return');assert.equal(p.moves[2].from,17);
 assert.equal((await p.ask('focus on previous return')).ok,false);
});
test('latest open break never borrows a return from another break',async()=>{
 const p=await sample([102,106,104,108]);await p.ok('zoom to latest channel break');
 assert.match((await p.ask('focus on its return')).text,/No verified return for break 2/);
 await p.ok('zoom to latest channel return');assert.deepEqual(p.moves.map(r=>r.from),[17,16]);
});
test('return numbering skips interrupted breaks but keeps original break identity',async()=>{
 const p=await sample([102,106,102,105,104,106]);
 assert.match(await p.ok('zoom to channel return 1'),/Return candle for break 2/);
 assert.match(await p.ok('focus on its break'),/Break 2 below/);
 await p.ok('focus on previous break');assert.equal((await p.ask('zoom to its return')).ok,false);
});
test('sampled zero width selects one candle without inventing a return',async()=>{
 const p=await sample([102,104,103,103.5,106,105],103,103);
 await p.ok('show first channel break');assert.equal((await p.ask('focus on its return')).ok,false);
 await p.ok('show channel width');assert.equal(p.moves.length,0);
 assert.match(await p.ok('focus on that'),/Reset candle close 103/);assert.equal(p.moves[0].from,16);
});
test('between-candle width reset frames both sides of reversal',async()=>{
 const p=await sample([102,104,105,104,104],103.5,103.5);
 assert.match(await p.ok('zoom to width reset with 1 bar of context'),/Exact time unknown.*Framing both.*lower #1.*lower #2/);
 assert.deepEqual(p.moves[0],{from:20,to:26});
});
test('parallel and coincident lines do not invent width resets',async()=>{
 for(const args of [[96,99],[94,97]]){
  const p=await sample(undefined,...args);
  assert.equal((await p.ask('focus on channel width reset')).ok,false);assert.equal(p.moves.length,0);
 }
});
test('outside observation and missing selection cannot authorize a break focus',async()=>{
 const p=await sample();assert.equal((await p.ask('zoom in on that')).ok,false);
 await p.ok('inspect first outside close');assert.equal((await p.ask('focus on that break')).ok,false);
 await p.ok('show last 2 channel bars');assert.equal((await p.ask(focus)).ok,false);
 assert.equal(p.moves.length,0);
});
test('manual pan survives text followups, queued zoom and restore',async()=>{
 const p=await sample(),plan=p.plan(focus);p.scale.setVisibleLogicalRange({from:2,to:17});
 assert.equal((await tasks.run(plan,p.env)).ok,false);
 await p.ok('show first channel break');assert.equal((await p.ask('focus on that')).ok,false);
 await p.ok('refresh channel history');await p.ok(focus);
 p.scale.setVisibleLogicalRange({from:4,to:19});
 assert.equal((await p.ask(restore)).ok,false);assert.deepEqual(p.moves.at(-1),{from:4,to:19});
});
for(const [what,edit] of Object.entries({
 'anchor':p=>p.bars[10].low++,'second anchor':p=>p.bars[17].high++,
 'new close':p=>p.finish(106),'revised return':p=>p.bars[24].close++,
 'older timeline':p=>p.bars[3].time++,'forming timestamp':p=>p.bars.at(-1).time++,
 'expired context':p=>p.env.now=()=>61000,'superseded selection':p=>p.ok('show channel break 2'),
 'panel switch':p=>p.state.activeChart++,'replay':p=>p.cx.replay=()=>true,
 'hidden panel':p=>p.cx.visible=()=>false
}))test('queued focus rejects '+what,async()=>{
 const p=await sample(),plan=p.plan(focus);await edit(p);
 assert.equal((await tasks.run(plan,p.env)).ok,false);assert.equal(p.moves.length,0);
});
test('linked panels still support text, without zoom',async()=>{
 const p=await sample(undefined,96,99,2);await p.ok('show first channel break');
 assert.match((await p.ask('focus on its return')).text,/single chart/);assert.equal(p.moves.length,0);
});
test('restore rejects interior timestamp replacement and a different panel',async()=>{
 const p=await sample();await p.ok(focus);p.bars[3].time++;
 assert.equal((await p.ask(restore)).ok,false);p.bars[3].time--;p.state.activeChart++;
 assert.equal((await p.ask(restore)).ok,false);assert.equal(p.moves.length,1);
});
test('return revision during zoom blocks confirmation while preserving guarded restore',async()=>{
 const p=await sample(),set=p.scale.setVisibleLogicalRange;
 p.scale.setVisibleLogicalRange=r=>{set(r);p.scale.setVisibleLogicalRange=set;p.bars[24].close++;};
 assert.equal((await p.ask('focus on first channel return')).ok,false);
 await p.ok(restore);assert.deepEqual(p.moves.at(-1),{from:1,to:16});
});
test('relative navigation preserves return type and explicit parent break number',async()=>{
 const p=await sample();await p.ok('show the return for break 2');assert.equal(p.moves.length,0);
 assert.match(await p.ok('zoom to the previous one'),/Return candle for break 1/);
 assert.match(await p.ok('zoom to the next one'),/Return candle for break 2/);
 assert.deepEqual(p.moves.map(r=>r.from),[17,19]);
});
test('explicit parent break lookup never substitutes a differently numbered return',async()=>{
 const p=await sample([102,106,102,105,104,106]);
 assert.equal((await p.ask('focus on the return for break 1')).ok,false);
 assert.match(await p.ok('focus on the return for break 2'),/Return candle for break 2/);
 assert.equal(p.moves.length,1);
});

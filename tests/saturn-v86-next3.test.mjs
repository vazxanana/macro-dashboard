import {test} from 'node:test';
import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
const tasks=createRequire(import.meta.url)('../assets/pet-tasks.js');
const command='draw 2 support levels and 2 resistance levels over 20 bars';
async function page(price=100){
 const bars=Array.from({length:21},(_,i)=>({time:1700000000+i*60,open:100,close:100,low:99,high:101,
   ...({3:{low:94},6:{high:106},9:{low:96},12:{high:104},20:{high:120,low:80,close:price}})[i]}));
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
 await ok(command);await ok('approve drawing');
 return {bars,layers,state,cx,env,ask,plan,ok,finish};
}
test('approval range and forming extremes are never counted as new touches',async()=>{
 const p=await page();
 assert.match(await p.ok('review drawn levels'),/No completed closes/);
 p.finish(100,80,120);
 assert.match(await p.ok('which levels were touched'),/0 full candles.*No selected/);
 assert.match(await p.ok('review support 1'),/support 1 at 96.*0 range touches, 0 closing breaks/);
});
test('support break, equality, continuation and return are distinct',async()=>{
 const p=await page();
 p.finish(95,85,110);p.finish(96);p.finish(95);p.finish(98,95,100);p.finish(100,95,102);
 const r=await p.ok('what happened at support 1 since i drew it?');
 assert.match(r,/support 1 at 96.*4 above.*3 range touches, 1 closing break, 1 return close.*1 through and back inside, 1 close on level, 2 closes beyond/);
 assert.match(await p.ok('when did it break?'),/first .* at 95/);
 assert.match(await p.ok('did it recover?'),/first .* at 98/);
 assert.match(await p.ok('how far did it move?'),/Closing range 95 to 100/);
 assert.match(await p.ok('show its level history'),/closing break.*close on level.*return close/);
});
test('resistance wick and repeated crossings, filter and exact price',async()=>{
 const p=await page();p.finish(100);p.finish(102,100,105);
 assert.match(await p.ok('review resistance at 104.00'),/1 range touch, 0 closing breaks.*1 through and back/);
 p.finish(105);p.finish(102);p.finish(105);
 assert.match(await p.ok('which levels are still broken'),/resistance 1 at 104.*2 closing breaks, 1 return close/);
 assert.match(await p.ok('when did it break'),/first .* latest /);
 assert.match(await p.ok('did it recover'),/No return close after the latest breach/);
 assert.doesNotMatch(await p.ok('which levels broke'),/support|resistance 2/);
 assert.match(await p.ok('which levels recovered'),/resistance 1/);
 assert.equal((await p.ask('review resistance at 104.00000000001')).ok,false);
});
test('already beyond at approval is not a new break',async()=>{
 const p=await page(93);p.finish(92);p.finish(95);
 assert.match(await p.ok('review support 2'),/Already beyond at approval.*0 closing breaks, 1 return close/);
});
test('ties retained and rank stays fixed after close changes',async()=>{
 const p=await page();p.finish(100);
 assert.match(await p.ok('which level is closest now'),/support 1 at 96.*resistance 1 at 104/);
 p.finish(93);assert.match(await p.ok('which level is closest now'),/support 2 at 94/);
});
test('select exact drawing and reject a delayed followup after undo',async()=>{
 const p=await page();p.finish(100);await p.ok('draw 1 support level over 20 bars');await p.ok('approve drawing');
 assert.match(await p.ok('review drawn levels'),/Drawing 2/);
 assert.match(await p.ok('review support 2 on drawing 1'),/Drawing 1.*support 2 at 94/);
 const late=p.plan('when did it break');
 await p.ok('undo Saturn drawing');await p.ok('undo Saturn drawing');
 assert.equal((await tasks.run(late,p.env)).ok,false);
});
test('unrelated drawing preview survives the read-only review',async()=>{
 const p=await page();p.finish(100);
 await p.ok('draw a box around the last 10 candles');await p.ok('review drawn levels');
 await p.ok('approve drawing');assert.equal(p.layers.length,2);
});
for(const [name,change] of Object.entries({panel:p=>p.state.activeChart=1,replay:p=>p.cx.replay=()=>true,
 truncated:p=>p.bars.splice(0,21),invalid:p=>p.bars[21].low=500,duplicate:p=>p.bars[21].time=p.bars[20].time}))
 test('refuse unreliable history after '+name,async()=>{
  const p=await page();p.finish(100);p.finish(101);change(p);
  assert.equal((await p.ask('review drawn levels')).ok,false);assert.equal(p.layers.length,1);
 });
test('a later no-match report clears old focus without cancelling a new level preview',async()=>{
 const p=await page();p.finish(100);
 await p.ok('review support 1');const late=p.plan('when did it break');
 await p.ok('draw 1 support level over 20 bars');
 assert.match(await p.ok('which levels broke'),/No selected/);
 assert.equal((await tasks.run(late,p.env)).ok,false);
 await p.ok('approve drawing');assert.equal(p.layers.length,2);
});
test('a queued pronoun followup expires after 60 seconds',async()=>{
 const p=await page();p.finish(99);await p.ok('review support 1');
 const late=p.plan('did it recover');p.env.now=()=>61000;
 assert.equal((await tasks.run(late,p.env)).ok,false);
});

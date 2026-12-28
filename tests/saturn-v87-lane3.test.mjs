import {test} from 'node:test';
import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
const tasks=createRequire(import.meta.url)('../assets/pet-tasks.js');
async function page(layout=1){
 const bars=Array.from({length:21},(_,i)=>({time:1700000000+i*60,open:100,close:100,low:99,high:101,
   ...({3:{low:94},6:{high:106},9:{low:96},12:{high:104}})[i]}));
 const layers=[],state={market:'xau',frame:'1h',ready:true,activeChart:1,layout};
 let view={from:1,to:15};
 const moves=[],scale={getVisibleLogicalRange:()=>({...view}),setVisibleLogicalRange:r=>{moves.push(r);view={...r};}};
 const cx={market:()=>state.market,interval:()=>state.frame,TZ:0,replay:()=>false,bars:()=>bars,chart:{timeScale:()=>scale},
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
 await ok('draw 2 support levels and 2 resistance levels over 20 bars');await ok('approve drawing');
 finish(95,93,110);finish(96);finish(98,95,101);finish(100,94,105);finish(95,94,101);finish(99);
 await ok('review support 1');
 return {bars,layers,state,cx,env,ask,plan,ok,finish,moves,scale};
}
test('first closing break identifies approval baseline and excludes early touches',async()=>{
 const p=await page();
 assert.match(await p.ok('inspect the first break'),/break 1 of 2.*Approval price 100.*Open 95, high 110, low 93, close 95.*1 below.*excluded from touches/);
 assert.equal((await p.ask('show previous candle')).ok,false);
 assert.match(await p.ok('show next candle'),/close 96 \(on the level\)/);
 assert.match(await p.ok('show candle evidence'),/break 1 of 2/);
 assert.equal(p.moves.length,0);
});
test('step through filtered and combined event candles without double counting',async()=>{
 const p=await page();
 assert.match(await p.ok('show break 2'),/break 2 of 2.*range touch, closing break.*Previous close 100/);
 assert.match(await p.ok('previous break'),/break 1 of 2/);
 assert.match(await p.ok('next event'),/event 2 of 6.*close on level/);
 assert.match(await p.ok('next return'),/return 1 of 2.*close 98/);
 assert.match(await p.ok('next probe'),/probe 1 of 1.*through and back inside/);
 assert.match(await p.ok('previous exact close'),/close 96/);
 assert.equal((await p.ask('previous touch')).ok,false);
 assert.match(await p.ok('describe that event candle'),/close 96/);
});
test('post-event counts use only available completed candles',async()=>{
 const p=await page();await p.ok('inspect first break');
 assert.match(await p.ok('what happened in the next 10 candles'),/5\/10.*3 closes above, 1 below, 1 on.*Low 94, high 105.*Last close 99/);
 await p.ok('inspect latest return');
 assert.equal((await p.ask('show next candle')).ok,false);
 assert.equal((await p.ask('review next 5 candles')).ok,false);
});
test('resistance events retain the selected row and explain prior close',async()=>{
 const p=await page();await p.ok('review resistance 1');
 assert.match(await p.ok('inspect first touch'),/resistance 1 at 104.*Previous close 98.*4 below/);
 assert.equal((await p.ask('inspect first break')).ok,false);
 assert.match(await p.ok('show previous candle'),/close 98/);
});
test('zoom to consecutive events then restore pre-inspection view',async()=>{
 const p=await page();await p.ok('inspect first break');
 await p.ok('zoom to that event');assert.deepEqual(p.moves[0],{from:13,to:26});
 await p.ok('next break');await p.ok('focus on this event');
 assert.deepEqual(p.moves[1],{from:17,to:26});
 await p.ok('restore my chart view');assert.deepEqual(p.moves[2],{from:1,to:15});
 assert.equal(p.layers.length,1);
});
test('linked layouts permit evidence but never zoom',async()=>{
 const p=await page(2);await p.ok('show latest break');
 const r=await p.ask('zoom to that event');assert.equal(r.ok,false);assert.match(r.text,/linked panels/);
 assert.equal(p.moves.length,0);assert.equal(p.state.activeChart,1);
});
test('an appended close does not retarget an inspected break',async()=>{
 const p=await page();await p.ok('inspect latest break');p.finish(91);
 assert.match(await p.ok('show candle evidence'),/break 2 of 3.*close 95/);
 assert.match(await p.ok('next break'),/break 3 of 3.*close 91/);
});
for(const [name,change] of Object.entries({revised:p=>p.bars[20].low--,expired:p=>p.env.now=()=>61000,
 panel:p=>p.state.activeChart=2,replay:p=>p.cx.replay=()=>true,deleted:p=>p.ok('undo Saturn drawing'),reselected:p=>p.ok('review resistance 1')}))
 test('queued zoom rejects '+name+' evidence',async()=>{
  const p=await page();await p.ok('inspect first break');
  const late=p.plan('zoom to that event');await change(p);
  assert.equal((await tasks.run(late,p.env)).ok,false);assert.equal(p.moves.length,0);
 });
test('manual panning is preserved on restore',async()=>{
 const p=await page();await p.ok('inspect latest event');await p.ok('zoom to that event');
 p.scale.setVisibleLogicalRange({from:2,to:18});
 const result=await p.ask('restore my chart view');
 assert.equal(result.ok,false);assert.deepEqual(p.moves.at(-1),{from:2,to:18});
});
test('revised evidence during zoom is reported and the prior view remains recoverable',async()=>{
 const p=await page();await p.ok('inspect the latest event');
 const set=p.scale.setVisibleLogicalRange;
 p.scale.setVisibleLogicalRange=r=>{set(r);p.bars[24].low--;};
 const receipt=await p.ask('zoom to that event');
 assert.equal(receipt.ok,false);assert.match(receipt.text,/changed during zoom/);
 p.scale.setVisibleLogicalRange=set;
 await p.ok('restore my chart view');assert.deepEqual(p.moves.at(-1),{from:1,to:15});
});

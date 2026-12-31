import {test} from 'node:test';
import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
const tasks=createRequire(import.meta.url)('../assets/pet-tasks.js');
async function page(layout=1){
 const bars=Array.from({length:21},(_,i)=>({time:1700000000+i*60,open:80+i,close:80+i,low:70+i,high:90+i,
   ...({20:{close:101,high:200,low:1}})[i]}));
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
 finish(99,1,200);finish(101);finish(103,101,104);finish(105,102,106);finish(106);finish(105);finish(104);finish(100);
 await ok('show trend line crosses');
 return {bars,layers,state,cx,env,ask,plan,ok,finish,moves,scale};
}
test('zoom across filtered events and restore the original chart',async()=>{
 const p=await page();
 assert.match(await p.ok('zoom to first line event'),/event 1 of 3.*Close 99 vs projected 100/);
 assert.deepEqual(p.moves[0],{from:13,to:27});
 assert.match(await p.ok('zoom to next line event'),/event 2 of 3/);
 assert.deepEqual(p.moves[1],{from:15,to:28});
 assert.match(await p.ok('focus on latest line event'),/event 3 of 3/);
 assert.match(await p.ok('take me to the previous line event'),/event 2 of 3/);
 await p.ok('restore my chart view');assert.deepEqual(p.moves.at(-1),{from:1,to:16});assert.equal(p.layers.length,1);
});
test('text navigation does not pan and a selected event stays fixed as candles arrive',async()=>{
 const p=await page();await p.ok('inspect latest line event');p.finish(120);
 assert.equal(p.moves.length,0);
 assert.match(await p.ok('zoom to that line event'),/event 3 of 4/);
 assert.match(await p.ok('next line event'),/event 4 of 4/);assert.equal(p.moves.length,1);
});
test('numbered zoom uses requested context, event ranges select their end',async()=>{
 const p=await page();await p.ok('zoom to line event 2 with 1 bar either side');
 assert.deepEqual(p.moves.at(-1),{from:19,to:25});
 assert.match(await p.ok('zoom to line events 1 through 3'),/Events 1 through 3/);
 assert.deepEqual(p.moves.at(-1),{from:16,to:28});
 assert.match(await p.ok('review 5 candles after that line event'),/1\/5/);
 for(const q of ['zoom to line events 2 through 1','zoom to next line event','zoom to line event 8'])assert.equal((await p.ask(q)).ok,false);
 assert.equal(p.moves.length,2);
});
test('qualifying runs include the first close and the confirmation close',async()=>{
 const p=await page();await p.ok('count 3 consecutive closes above the trend line');
 assert.match(await p.ok('zoom to first line event with 1 bar of context'),/Run began.*Close 106 vs projected 104/);
 assert.deepEqual(p.moves[0],{from:19,to:27});
});
test('manual pan blocks automatic steps, explicit refocus establishes new restore point',async()=>{
 const p=await page();await p.ok('zoom to first line event');
 const pan={from:4,to:19};p.scale.setVisibleLogicalRange(pan);
 assert.match((await p.ask('zoom to next line event')).text,/kept your pan/);
 assert.equal((await p.ask('restore my chart view')).ok,false);assert.equal(p.moves.length,2);
 await p.ok('zoom to the selected line event');await p.ok('zoom to next line event');
 await p.ok('restore my chart view');assert.deepEqual(p.moves.at(-1),pan);
});
test('linked chart layouts allow text inspection only',async()=>{
 const p=await page(2);await p.ok('inspect first line event');
 assert.match((await p.ask('zoom to next line event')).text,/linked panels/);
 assert.match(await p.ok('next line event'),/event 2 of 3/);
 assert.equal(p.moves.length,0);
});
test('revised evidence during zoom fails without losing the saved view',async()=>{
 const p=await page();await p.ok('inspect first line event');
 const set=p.scale.setVisibleLogicalRange;
 p.scale.setVisibleLogicalRange=r=>{set(r);p.bars[22].close=104;};
 assert.equal((await p.ask('zoom to next line event')).ok,false);
 p.scale.setVisibleLogicalRange=set;
 await p.ok('restore my chart view');assert.deepEqual(p.moves.at(-1),{from:1,to:16});
 assert.match(await p.ok('next line event'),/event 2 of 3/);
});
for(const [name,change] of Object.entries({panel:p=>p.state.activeChart=2,timeout:p=>p.env.now=()=>61000,
 replay:p=>p.cx.replay=()=>true,correction:p=>p.bars[20].low++,removed:p=>p.ok('undo Saturn drawing'),
 reselected:p=>p.ok('inspect latest line event')}))
 test('queued zoom rejects '+name,async()=>{
  const p=await page();await p.ok('inspect first line event');const queued=p.plan('zoom to that line event');
  await change(p);assert.equal((await tasks.run(queued,p.env)).ok,false);assert.equal(p.moves.length,0);
 });
test('loading older candles shifts the saved logical range with the timeline',async()=>{
 const p=await page();await p.ok('zoom to first line event');
 const current=p.scale.getVisibleLogicalRange();
 p.bars.unshift({...p.bars[0],time:p.bars[0].time-60});
 p.scale.setVisibleLogicalRange({from:current.from+1,to:current.to+1});
 await p.ok('zoom to next line event');
 await p.ok('restore my chart view');assert.deepEqual(p.moves.at(-1),{from:2,to:17});
});
test('a concurrent zoom cannot overwrite the first selection or origin',async()=>{
 const p=await page(),set=p.scale.setVisibleLogicalRange;
 let concurrent;
 p.scale.setVisibleLogicalRange=r=>{set(r);concurrent=p.ask('zoom to latest line event');};
 await p.ok('zoom to first line event');
 assert.equal((await concurrent).ok,false);
 assert.equal(p.moves.length,1);p.scale.setVisibleLogicalRange=set;
 assert.match(await p.ok('next line event'),/event 2 of 3/);
 await p.ok('restore my chart view');assert.deepEqual(p.moves.at(-1),{from:1,to:16});
});
test('already focused event does not overwrite the saved origin',async()=>{
 const p=await page();await p.ok('zoom to latest line event');
 await p.ok('zoom to that line event');assert.equal(p.moves.length,1);
 await p.ok('restore my chart view');assert.deepEqual(p.moves.at(-1),{from:1,to:16});
});

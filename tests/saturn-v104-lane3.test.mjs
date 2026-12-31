import {test} from 'node:test';
import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
const tasks=createRequire(import.meta.url)('../assets/pet-tasks.js');
const cmd='add a custom rolling high/low channel with midpoint over the last 5 closed bars';
function page(n=12){
 const bars=Array.from({length:n+1},(_,i)=>({time:1700000000+i*60,open:10+i,close:11+i,high:12+i,low:9+i}));
 Object.assign(bars.at(-1),{high:999,low:1});
 const layers=[],state={market:'xau',frame:'1m',ready:true,activeChart:2,layout:2};
 const cx={market:()=>state.market,interval:()=>state.frame,TZ:0,replay:()=>false,bars:()=>bars,
 chart:{timeScale:()=>({timeToCoordinate:t=>(t-bars[0].time)/60})},
 series:{priceToCoordinate:x=>x,attachPrimitive:l=>layers.push(l),detachPrimitive:l=>layers.splice(layers.indexOf(l),1)}};
 const env={drawingChart:()=>cx,chartState:()=>state,now:()=>1000};
 const plan=q=>tasks.planContext(q,env)||tasks.plan(q);
 const ask=q=>{const steps=plan(q);assert.ok(steps,q);return tasks.run(steps,env)};
 const ok=async q=>{const r=await ask(q);assert.ok(r.ok,q+' • '+r.text);return r.text};
 const paint=()=>{
  const lines=[];let path;
  const context={save(){},restore(){},beginPath(){path=[]},moveTo(x,y){path.push([x,y])},lineTo(x,y){path.push([x,y])},stroke(){lines.push(path)}};
  layers[0].paneViews()[0].renderer().draw({useMediaCoordinateSpace:f=>f({context,mediaSize:{width:500}})});
  return lines;
 };
 return {bars,layers,state,cx,env,plan,ask,ok,paint};
}
test('completed high, low, midpoint, width and close await approval',async()=>{
 const p=page();assert.match(await p.ok(cmd),/5 completed bars on panel 2.*High 23, midpoint 19.5, low 16, width 7.*Close 22 above/);
 assert.equal(p.layers.length,0);
});
test('three lines start at first complete window and ignore forming spikes',async()=>{
 const p=page();await p.ok(cmd);p.bars.at(-1).high=1000;await p.ok('approve drawing');
 assert.deepEqual(p.paint().map(a=>[a[0],a.at(-1)]),[[[4,12.5],[11,19.5]],[[4,16],[11,23]],[[4,9],[11,16]]]);
});
test('new completed candle advances three lines',async()=>{
 const p=page();await p.ok(cmd);await p.ok('approve drawing');
 Object.assign(p.bars.at(-1),{high:24,low:21});p.bars.push({...p.bars.at(-1),time:p.bars.at(-1).time+60,high:500});
 assert.deepEqual(p.paint().map(a=>a.at(-1)),[[12,20.5],[12,24],[12,17]]);
});
test('direct and relative edits, compare, undo',async()=>{
 const p=page();await p.ok(cmd);assert.match(await p.ok('actually make it 7'),/low 14/);
 await p.ok('shorten it by 3');assert.match(await p.ok('compare channel periods'),/Before .*7 completed.*Now .*4 completed/);
 assert.match(await p.ok('undo channel edit'),/7 completed/);await p.ok('approve drawing');assert.equal(p.paint()[0][0][0],6);
});
test('bad period preserves deadline and original',async()=>{
 const p=page();await p.ok(cmd);p.env.now=()=>26000;
 for(const q of ['use 1','use 301','use 12'])assert.equal((await p.ask(q)).ok,false);
 assert.match(await p.ok('review channel preview'),/5 completed.*5 seconds left/);
});
test('stale approval cannot authorize revised settings and cancel clears revision',async()=>{
 const p=page();await p.ok(cmd);const old=p.plan('approve drawing');await p.ok('use 3 bars');
 assert.equal((await tasks.run(old,p.env)).ok,false);await p.ok('cancel channel preview');
 assert.equal((await p.ask('approve drawing')).ok,false);
});
test('older history revision blocks approval even with unchanged last window',async()=>{
 const p=page();await p.ok(cmd);p.bars[0].high++;assert.equal((await p.ask('approve drawing')).ok,false);assert.equal(p.layers.length,0);
});
test('panel, time, hidden chart and new bar guards',async()=>{
 for(const edit of [p=>p.state.activeChart=1,p=>p.env.now=()=>31000,p=>p.cx.visible=()=>false,p=>p.bars.at(-1).time+=60]){
  const p=page();await p.ok(cmd);edit(p);assert.equal((await p.ask('approve drawing')).ok,false);
 }
});
test('synchronous attach rollback leaves no overlay',async()=>{
 const p=page();await p.ok(cmd);p.cx.series.attachPrimitive=l=>{p.layers.push(l);p.bars[0].low--};
 assert.equal((await p.ask('approve drawing')).ok,false);assert.equal(p.layers.length,0);
});
test('approved overlay edit and undo preserve original',async()=>{
 const p=page();await p.ok(cmd);await p.ok('approve drawing');const original=p.layers[0];
 await p.ok('change closed channel period to 6');await p.ok('make it 7');assert.equal(p.layers[0],original);
 await p.ok('approve drawing');assert.equal(p.layers.length,1);assert.equal(p.paint()[0][0][0],6);
 await p.ok('undo Saturn drawing');assert.equal(p.layers[0],original);
});
test('duplicate prevented and overlay undo removes all three paths',async()=>{
 const p=page();await p.ok(cmd);await p.ok('approve drawing');assert.equal((await p.ask(cmd)).ok,false);
 await p.ok('undo Saturn drawing');assert.equal(p.layers.length,0);
});
test('legacy donchian stays two lines while explicit midpoint uses completed channel',async()=>{
 const p=page();await p.ok('draw a donchian channel over the last 10 candles');await p.ok('approve drawing');
 assert.deepEqual(p.paint()[0],[[9,21],[10,22],[11,23],[12,999],[9,9],[10,10],[11,11],[12,1]]);assert.match(await p.ok('draw a 5-period Donchian channel with midpoint'),/5 completed/);
});
test('incomplete, malformed and unordered history refused',async()=>{
 const p=page(5);assert.equal((await p.ask(cmd)).ok,false);
 const q=page();q.bars[2].high=0;assert.equal((await q.ask(cmd)).ok,false);
 q.bars[2].high=14;q.bars[2].time=q.bars[1].time;assert.equal((await q.ask(cmd)).ok,false);
});

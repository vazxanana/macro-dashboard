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
const plot='preview spread oscillator over last 4 bars';
async function plotted(prices){
 const p=await preview(prices);await p.ok(plot);await p.ok('approve drawing');return p;
}
const first='annotate first spread crossing',selected='highlight selected spread crossing',last='mark latest spread signal crossing';
async function note(p,q=first){await p.ok(q);await p.ok('approve drawing');}
function rings(p){
 const ops=[],context=new Proxy({measureText:()=>({width:90})},{get:(o,k)=>o[k]??((...a)=>ops.push([k,...a]))});
 p.layers.find(l=>l.paneViews()[0].zOrder?.()==='top').paneViews()[0].renderer().draw({useMediaCoordinateSpace:f=>f({context,mediaSize:{width:540,height:400}})});
 return ops.filter(o=>o[0]==='arc').map(o=>o.slice(1,4));
}
const next='move spread annotation to next crossing',prev='move spread crosshair to previous matching crossing';
async function ready(side=''){
 const p=await preview([10,10,10,12,14,12,10,12,14,12,10,12,14,12,10,12,14]);
 await p.ok('plot spread last 14 bars');await p.ok('approve drawing');
 if(side)await p.ok('filter spread crossings to '+side+' over last 10 bars');
 await note(p);return p;
}
async function move(p,q=next){await p.ok(q);await p.ok('approve drawing');assert.equal(p.layers.length,2);return rings(p)[0][0];}
test('inspect counts earlier and later and names frozen cutoff',async()=>{
 const p=await ready();assert.match(await p.ok('where is the spread cursor'),/fixed through .*0 earlier and 5 later.*1 of 6/);
});
test('uses approved position instead of exploratory cursor and waits for approval',async()=>{
 const p=await ready();await p.ok('latest spread crossing');const old=p.layers.slice();
 assert.match(await p.ok(next),/Move 2 completed bars later.*2 of 6.*up at/s);assert.deepEqual(p.layers,old);
 await p.ok('approve drawing');assert.deepEqual(rings(p).map(a=>a[0]),[7,7,7]);
});
test('backward restores correct evidence after a multi-step jump',async()=>{
 const p=await ready();assert.equal(await move(p,'step spread cursor forward 3 crossings'),11);assert.equal(await move(p,prev),9);
});
test('same direction skips intervening opposite crossing',async()=>{
 const p=await ready();assert.equal(await move(p,'move spread cursor to next same direction crossing'),9);
});
test('opposite direction relative to staged location and stale approval',async()=>{
 const p=await ready();await p.ok(next);const queued=p.plan('approve drawing');
 assert.match(await p.ok('spread crosshair next opposite crossing'),/3 of 6.*down/);
 assert.equal((await tasks.run(queued,p.env)).ok,false);await p.ok('approve drawing');assert.equal(rings(p)[0][0],9);
});
test('direction and sample filter constrain leaps and endpoints',async()=>{
 const p=await ready('up');assert.equal(rings(p)[0][0],7);
 assert.equal((await p.ask('spread cursor next down crossing')).ok,false);
 assert.equal(await move(p,'spread cursor last crossing'),15);assert.equal(await move(p,'spread cursor first crossing'),7);
});
test('jump by filtered rank refuses zero and positions outside sample',async()=>{
 const p=await ready('up');for(const n of [0,4])assert.equal((await p.ask('spread cursor crossing '+n)).ok,false);
 assert.equal(await move(p,'spread cursor crossing 2'),11);
});
test('backtracking to original cancels draft without adding undo history',async()=>{
 const p=await ready();const old=p.layers.slice();await p.ok(next);assert.match(await p.ok(prev),/No move pending/);
 assert.equal((await p.ask('approve drawing')).ok,false);assert.deepEqual(p.layers,old);
});
test('expiration of discussion and stopping study leave approved geometry navigable',async()=>{
 const p=await ready();p.env.now=()=>80000;await p.ok('stop spread study');assert.equal(await move(p),7);
});
test('appended candles never extend the original search window',async()=>{
 const p=await ready();for(const close of [12,10,12,14]){p.bars.at(-1).close=close;p.bars.push({...p.bars.at(-1),time:p.bars.at(-1).time+60});}
 assert.equal(await move(p,'spread annotation latest'),15);assert.equal((await p.ask(next)).ok,false);
});
test('different experimental formula remains available after move',async()=>{
 const p=await ready();await p.ok('use bps');await move(p);assert.match(await p.ok('review spread settings'),/basis points/);
});
test('undo resets reference for next movement and repeated undo',async()=>{
 const p=await ready();await move(p);await move(p);await p.ok('undo Saturn drawing');
 assert.equal(await move(p,'spread cursor next same'),11);await p.ok('undo Saturn drawing');await p.ok('undo Saturn drawing');assert.equal(rings(p)[0][0],5);
});
test('revised warmup and switched scope refuse moves',async()=>{
 for(const mutate of [p=>p.bars[0].high++,p=>p.state.activeChart=1,p=>p.cx.replay=()=>true]){
 const p=await ready();const old=p.layers.slice();mutate(p);assert.equal((await p.ask(next)).ok,false);assert.deepEqual(p.layers,old);}
});
test('failed detach keeps original and approved position',async()=>{
 const p=await ready();const old=p.layers.slice(),remove=p.cx.series.detachPrimitive;
 p.cx.series.detachPrimitive=l=>{if(l===old[1])throw Error();remove(l)};
 await p.ok(next);assert.equal((await p.ask('approve drawing')).ok,false);assert.deepEqual(p.layers,old);assert.equal(rings(p)[0][0],5);
});
test('dashed guides track candle time and price without moving the viewport',async()=>{
 const p=await ready();p.cx.chart.timeScale=()=>({timeToCoordinate:t=>(t-1700000000)/3});
 function guides(){
 const ops=[],context=new Proxy({measureText:()=>({width:90})},{get:(o,k)=>o[k]??((...a)=>ops.push([k,...a]))});
 p.layers[1].paneViews()[0].renderer().draw({useMediaCoordinateSpace:f=>f({context,mediaSize:{width:540,height:400}})});
 return ops.filter(o=>['moveTo','lineTo','setLineDash'].includes(o[0]));
 }
 const before=guides();assert.deepEqual(before,[['setLineDash',[4,4]],['moveTo',100,0],['lineTo',100,400],['moveTo',0,188],['lineTo',540,188]]);
 await p.ok('preview next spread annotation');await p.ok('cancel spread annotation');assert.deepEqual(guides(),before);
 await move(p,'spread cursor forward 2');assert.equal(guides()[1][1],180);assert.equal(guides()[3][2],188);
 await p.ok('undo Saturn drawing');assert.deepEqual(guides(),before);
});
test('expiry during move and changed candle after preview preserve the existing layer',async()=>{
 for(const change of [p=>p.env.now=()=>31000,p=>p.bars[2].high++,p=>p.state.activeChart=1]){
 const p=await ready(),old=p.layers.slice();await p.ok(next);change(p);
 assert.equal((await p.ask('approve drawing')).ok,false);assert.deepEqual(p.layers,old);}
});

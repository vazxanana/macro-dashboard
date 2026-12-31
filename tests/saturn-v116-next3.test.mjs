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
const pair='create a custom volatility envelope using EMA 3 plus or minus 1.5 times ATR 3 on close',approve='approve drawing';
function study(xs=[100,100,100,110,110,110]){
 const p=page(xs);
 for(const b of p.bars.slice(0,-1))Object.assign(b,{open:b.close,high:b.close+1,low:b.close-1});
 return p;
}
function paint(p){
 const ops=[],c={};for(const name of ['save','restore','beginPath','moveTo','lineTo','stroke','fillRect','fillText'])c[name]=(...a)=>ops.push([name,...a]);
 p.layers.at(-1).paneViews()[0].renderer().draw({useMediaCoordinateSpace:f=>f({context:c,mediaSize:{width:400,height:300}})});
 return ops;
}
const cmp='compare multipliers 0.75 and 1.5',full='compare EMA 3 ± 0.75 ATR 3 vs EMA 4 ± 1 ATR 2';
async function preview(xs){const p=study(xs);await p.ok(pair);return p;}
const sample=[100,100,100,110,110,110,90,90,90,90,110],narrow='compare multipliers 0.5 and 0.75';
test('two complete independent formulas compare only aligned history',async()=>{
 const p=study(sample);assert.match(await p.ok(full),/8 shared completed readings.*22:16:20.*22:23:20.*A .*EMA 3.*B .*EMA 4.*ATR 2/);assert.equal(p.layers.length,0);
});
test('opening outside state does not create break or return',async()=>{
 const p=study(sample);assert.match(await p.ok(full),/B .*outside closes 2, breaks 0, reentries 0.*began outside/);
});
test('outside closes and discrete excursions use separate counts',async()=>{
 const p=await preview(sample);assert.match(await p.ok(narrow),/outside closes 5, breaks 3, reentries 2.*still outside.*Different close classifications .* 2/);
});
test('first reentry comparison gives exact boundary and elapsed difference',async()=>{
 const p=await preview(sample);await p.ok(narrow);assert.match(await p.ok('which returned first'),/after 2 bars.*close 110 beyond 108.75.*22:17:20 UTC.*within 104.5 to 110.5 after 1 bar.*B earlier by 60 seconds/);
});
test('side-filtered break times distinguish simultaneous crossings from different returns',async()=>{
 const p=await preview(sample);await p.ok(narrow);assert.match(await p.ok('first lower crossing'),/lower break .*22:19:20 UTC.*after 2 bars.*after 1 bar.*Same timestamp/);
});
test('unmatched setting does not invent a reentry',async()=>{
 const p=await preview(sample);await p.ok(cmp);assert.match(await p.ok('latest upper return'),/A .*upper break.*B .*no matching reentry/);
});
test('opposite close bypasses inside return',async()=>{
 const p=await preview([100,100,100,110,90]);assert.match(await p.ok(narrow),/breaks 2, reentries 0, opposite switches 1/);
 assert.match(await p.ok('first break'),/opposite break without an inside close/);
});
test('width comparison measures paired counts, mean and last widths',async()=>{
 const p=await preview(sample);await p.ok(cmp);assert.match(await p.ok('which was wider'),/A 0, B 9, tied 0.*Mean widths 8.246684957 vs 16.49336991.*Latest widths.*A had 3 more breaks/);
});
test('ATR period alternative preserves center and seed horizon',async()=>{
 const p=await preview();assert.match(await p.ok('what if the ATR period was 2'),/A .*EMA 3.*ATR 3 .*width 10.*B .*EMA 3.*ATR 2 .*width 9.375/);
});
test('EMA lengths align without changing ATR width',async()=>{
 const p=await preview();assert.match(await p.ok('compare EMA periods 2 vs 4'),/3 shared/);assert.match(await p.ok('compare widths'),/tied 3/);
});
test('source comparison inherits plot limit and preserves true range width',async()=>{
 const p=await preview();await p.ok('show last 2 bars');assert.match(await p.ok('compare sources low and high'),/2 shared.*on low.*on high/);assert.match(await p.ok('compare widths'),/tied 2/);
});
test('read-only comparison leaves original approval intact',async()=>{
 const p=await preview();const step=p.plan(approve);await p.ok(cmp);await p.ok('first return');assert.ok((await tasks.run(step,p.env)).ok);assert.equal(p.layers.length,1);
});
test('chosen draft supersedes approval and can be undone before attachment',async()=>{
 const p=await preview();const step=p.plan(approve);await p.ok(cmp);assert.match(await p.ok('preview option A'),/± 0.75/);
 assert.equal((await tasks.run(step,p.env)).ok,false);assert.match(await p.ok('undo band edit'),/± 1.5/);
});
test('standalone selection needs approval then paints selected geometry with one undo',async()=>{
 const p=study(sample);await p.ok(full);assert.match(await p.ok('preview the second setting'),/EMA 4.*ATR 2/);assert.equal(p.layers.length,0);await p.ok(approve);
 assert.equal(paint(p).find(o=>o[0]==='moveTo')[1],3);await p.ok('undo Saturn drawing');assert.equal(p.layers.length,0);
});
test('comparison from approved overlay keeps original after undo',async()=>{
 const p=await preview();await p.ok(approve);const old=p.layers[0];await p.ok(cmp);await p.ok('choose first');await p.ok(approve);
 assert.equal(p.layers.length,2);await p.ok('undo Saturn drawing');assert.deepEqual(p.layers,[old]);
});
test('invalid and equivalent settings preserve the pending preview',async()=>{
 const p=await preview();for(const q of ['compare multipliers 1 vs 1','compare sources low and nonprice','compare ATR periods 1 and 4','compare EMA periods 3 and 20'])assert.equal((await p.ask(q)).ok,false);
 await p.ok(approve);assert.equal(p.layers.length,1);
});
test('queued selection refuses changed comparison',async()=>{
 const p=await preview();await p.ok(cmp);const step=p.plan('choose first');await p.ok(narrow);assert.equal((await tasks.run(step,p.env)).ok,false);
});
test('selection rechecks price corrections, new bars, scope and time',async()=>{
 for(const change of [p=>p.bars[3].high++,p=>p.bars.push({...p.bars.at(-1),time:p.bars.at(-1).time+60}),p=>p.state.activeChart++,p=>p.env.now=()=>31000]){
 const p=study(sample);await p.ok(full);change(p);assert.equal((await p.ask('preview second')).ok,false);assert.equal(p.layers.length,0);}
});
test('approved basis cannot drift after chart correction',async()=>{
 const p=await preview();await p.ok(approve);p.bars[2].low--;assert.equal((await p.ask(cmp)).ok,false);
});

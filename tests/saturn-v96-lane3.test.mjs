import {test} from 'node:test';
import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
const tasks=createRequire(import.meta.url)('../assets/pet-tasks.js');
const line='draw a trend line from close 3 candles ago to close 1 candle ago';
const zones='mark supply and demand zones over the last 20 candles';
const lower='draw a trend line from low 3 candles ago to low 1 candle ago';
const compare='compare channel between trendlines 1 and 2 with supply zone 3';
async function page({layout=1,reverse=false,delay=false,second=lower}={}){
 const bars=Array.from({length:20},(_,i)=>({time:1700000000+i*60,open:10,close:10,high:11,low:9,
  ...({10:{open:12,close:11,high:15,low:10},12:{close:9},13:{open:8,close:9,high:10,low:5},15:{close:11},
    16:{close:9},18:{close:11}})[i]}));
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
  bars.push({time:t+60,open:10,close:10,low:1,high:99});
 };
 const approve=async q=>{await ok(q);await ok('approve drawing');};
 if(reverse)await approve(zones);
 await approve(line);await approve(second);
 if(delay)finish(10,9,11);
 if(!reverse)await approve(zones);
 const populate=()=>{finish(12,9,14);finish(11,10,14);finish(13);finish(15);finish(11);};
 return {bars,layers,state,cx,env,ask,plan,ok,finish,moves,populate};
}
test('shared evidence distinguishes projected contact from range and closing contact',async()=>{
 const p=await page();p.populate();
 assert.match(await p.ok(compare),/supply zone 3 \[12, 15\].*4 shared completed.*overlap on 3\/4.*overlapping boundary on 2.*inside zone on 2.*Nearest upper.*Zone between.*Lower #2 9.*3 below.*Upper #1 16.*1 above/);
 assert.match(await p.ok('show the first overlap'),/Upper #1 13.*inside zone.*range reached.*close 11 outside/);
 assert.match(await p.ok('show the latest overlap'),/Upper #1 15.*on zone edge.*close 15 inside/);
 assert.match(await p.ok('did price reach the overlap'),/Latest range contact.*close 15 inside/);
 assert.deepEqual(p.moves,[]);assert.equal(p.layers.length,3);
});
test('nearest historical boundary, side switch, and individual bounds',async()=>{
 const p=await page();p.populate();await p.ok('compare trendlines 1 and 2');
 assert.match(await p.ok('which channel boundary is nearest to supply zone 3'),/Nearest upper/);
 assert.match(await p.ok('which boundary was closest'),/Closest approach.*Upper #1 13/);
 assert.match(await p.ok('show the lower boundary'),/Closest lower approach.*Lower #2 9/);
 assert.match(await p.ok('what about demand zone 3'),/demand zone 3 \[5, 8\].*overlap on 0\/4.*Nearest lower.*1 above zone/);
 assert.match(await p.ok('show the first overlap'),/No matching candle/);
});
test('later zone approval and forming prices are excluded',async()=>{
 const p=await page({delay:true});
 assert.match(await p.ok(compare),/No shared completed/);
 p.finish(12,10,15);p.finish(11,9,14);
 assert.match(await p.ok('refresh channel zone comparison'),/1 shared completed.*Upper #1 14/);
 p.bars.at(-1).high=200;assert.match(await p.ok('did they overlap'),/overlap on 1\/1/);
});
test('strict supply closing invalidation truncates both boundaries, wick alone does not',async()=>{
 const p=await page();p.finish(12);p.finish(15,9,19);p.finish(16);p.finish(12);
 assert.match(await p.ok(compare),/Invalidated by close 16.*1 shared completed.*overlap on 1\/1.*high 19/);
});
test('demand invalidation on approval candle leaves no common history',async()=>{
 const p=await page({reverse:true});p.finish(4);p.finish(7);
 assert.match(await p.ok('compare channel trendlines 2 and 3 with demand zone 1'),/Invalidated by close 4.*No shared completed/);
});
test('last shared window and reset keep approved zone',async()=>{
 const p=await page();p.populate();await p.ok(compare);
 assert.match(await p.ok('compare last 2 shared bars'),/overlap on 1\/2/);
 assert.match(await p.ok('use all shared bars'),/overlap on 3\/4/);
 assert.equal((await p.ask('compare last 8 shared bars')).ok,false);
});
test('zero-width sample cannot choose a boundary',async()=>{
 const p=await page({second:'draw a trend line from low 5 candles ago to close 3 candles ago to close 1 candle ago'});p.populate();
 assert.match(await p.ok(compare),/4 zero-width excluded.*No distinct channel/);
});
test('explicit numbers must identify two lines and a zone',async()=>{
 const p=await page();p.populate();
 for(const q of [compare.replace('zone 3','zone 2'),compare.replace('zone 3','zone 4'),compare.replace('and 2','and 1')])assert.equal((await p.ask(q)).ok,false);
});
test('linked views, manual pans and pending approvals stay intact',async()=>{
 const p=await page({layout:2});p.populate();await p.ok('draw a box around the last 10 candles');
 p.cx.chart.timeScale().setVisibleLogicalRange({from:2,to:17});
 await p.ok(compare);await p.ok('show shared candle evidence');
 assert.deepEqual(p.moves,[{from:2,to:17}]);await p.ok('approve drawing');assert.equal(p.layers.length,4);
});
for(const [what,edit] of Object.entries({
 'first anchor':p=>p.bars[16].close++,'second anchor':p=>p.bars[18].low--,
 'new close':p=>p.finish(11),'revised close':p=>p.bars[20].close++,
 'timeline':p=>p.bars[3].time++,'forming timestamp':p=>p.bars.at(-1).time++,
 'expiry':p=>p.env.now=()=>61000,'replay':p=>p.cx.replay=()=>true,
 'panel switch':p=>p.state.activeChart++,'hidden panel':p=>p.cx.visible=()=>false,
 'superseded selection':p=>p.ok('what about demand zone 3')
}))test('queued review rejects '+what,async()=>{
 const p=await page();p.populate();await p.ok(compare);const plan=p.plan('which boundary was closest');await edit(p);
 assert.equal((await tasks.run(plan,p.env)).ok,false);assert.equal(p.moves.length,0);
});

test('both boundaries in the zone tie without double counting one bar',async()=>{
 const p=await page({second:'draw a trend line from low 4 candles ago to close 1 candle ago'});
 p.finish(10);p.finish(11,10,11);
 assert.match(await p.ok(compare),/overlap on 1\/1.*overlapping boundary on 0.*Both boundaries equally near.*inside zone.*range missed/);
 assert.match(await p.ok('did price reach the overlap'),/No matching candle/);
});
test('window remains tied to valid history after a new invalidation',async()=>{
 const p=await page();p.populate();await p.ok(compare);await p.ok('compare last 2 shared bars');
 p.finish(16);p.finish(13);
 assert.match(await p.ok('refresh channel zone comparison'),/Invalidated by close 16.*2 shared completed.*Upper #1 16/);
});
test('removing the zone blocks queued evidence even if both lines remain',async()=>{
 const p=await page();p.populate();await p.ok(compare);const plan=p.plan('show the first overlap');
 await p.ok('undo Saturn drawing');assert.equal(p.layers.length,2);
 assert.equal((await tasks.run(plan,p.env)).ok,false);
});

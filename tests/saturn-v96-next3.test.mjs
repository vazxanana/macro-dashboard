import {test} from 'node:test';
import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
const tasks=createRequire(import.meta.url)('../assets/pet-tasks.js');
const line='draw a trend line from close 3 candles ago to close 1 candle ago';
const zones='mark supply and demand zones over the last 20 candles';
const lower='draw a trend line from low 3 candles ago to low 1 candle ago';
const compare='compare channel between trendlines 1 and 2 with supply zone 3';
async function page({layout=1,reverse=false,delay=false,second=lower,anchorHigh=11}={}){
 const bars=Array.from({length:20},(_,i)=>({time:1700000000+i*60,open:10,close:10,high:11,low:9,
  ...({10:{open:12,close:11,high:15,low:10},12:{close:9},13:{open:8,close:9,high:10,low:5},15:{close:11},
    16:{close:9},18:{close:11,high:anchorHigh}})[i]}));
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
const slow='draw a trend line from open 6 candles ago to close 1 candle ago';
const episodes='show overlap episodes',both='compare overlap episodes 1 and 2';
async function sample(second=slow,layout=1){
 const p=await page({second,layout});
 p.finish(10);p.finish(11,10,12.5);p.finish(13,10,14);p.finish(15,13,15);p.finish(12);p.finish(14,14,15);p.finish(10);
 await p.ok(compare);return p;
}
test('distinct boundary episodes retain simultaneous bars and duration evidence',async()=>{
 const p=await sample();
 assert.match(await p.ok(episodes),/2 boundary episodes.*Both boundaries overlapped on 3 completed bars.*Episode 1.*lower #2.*5 completed bars.*240 seconds.*Range contacts 4, closes inside 4.*Ended by separation/);
 assert.match(await p.ok('inspect latest upper overlap episode'),/Episode 2.*upper #1.*3 completed bars.*120 seconds.*Range contacts 2, closes inside 2/);
});
test('compare simultaneous duration, contact counts, and start spacing',async()=>{
 const p=await sample();
 assert.match(await p.ok(both),/Episode 1 had 2 more overlap bars.*Episode 1 had 2 more range contacts.*Simultaneous overlap on 3 completed bars.*Starts 0 seconds apart/);
 assert.match(await p.ok('which lasted longer'),/Episode 1 had 2 more overlap bars/);
 assert.match(await p.ok('which had more contacts'),/Episode 1 had 2 more range contacts/);
 assert.match(await p.ok('how far apart were they'),/Simultaneous overlap on 3/);
});
test('first and last reached candles differ from geometric overlap start',async()=>{
 const p=await sample();await p.ok('show latest overlap episode');
 assert.match(await p.ok('when did price first reach it'),/1 completed bar after start.*boundary 14.*range reached/);
 assert.match(await p.ok('show the last contact'),/2 completed bars after start.*boundary 15/);
 assert.match(await p.ok('inspect candle 1 in that overlap'),/boundary 13.*range missed.*close outside/);
});
test('individual bar readback and failed requests preserve selection',async()=>{
 const p=await sample();
 assert.match(await p.ok('show bar 4 of overlap episode 1'),/boundary 14.*range missed.*close inside/);
 for(const q of ['show bar 6 of that overlap','compare overlap episodes 1 and 1','inspect overlap episode 3'])assert.equal((await p.ask(q)).ok,false);
 assert.match(await p.ok('when did it end'),/Episode 1.*Ended by separation/);
});
test('ordered navigation and comparison work in both directions',async()=>{
 const p=await sample();await p.ok('inspect first overlap episode');
 await p.ok('inspect next overlap episode');assert.equal((await p.ask('inspect next overlap episode')).ok,false);
 assert.match(await p.ok('compare with the previous overlap'),/Episode 2.*Episode 1/);
 await p.ok('inspect latest overlap episode');await p.ok('inspect previous overlap episode');
 assert.match(await p.ok('compare with the next overlap'),/Episode 1.*Episode 2/);
});
test('disjoint episodes count clear bars and timestamp gaps separately',async()=>{
 const p=await sample('draw a trend line from close 11 candles ago to close 1 candle ago');
 p.finish(10);p.bars.at(-1).time+=3600;
 for(let i=0;i<4;i++)p.finish(10);
 await p.ok('refresh channel zone comparison');
 assert.match(await p.ok('compare first and latest overlaps'),/5 completed bars between episodes.*Starts 4080 seconds apart.*Still overlapping/);
});
test('new window discards the old selection and marks clipped starts',async()=>{
 const p=await sample();await p.ok('inspect overlap episode 2');
 await p.ok('compare last 3 shared bars');
 assert.equal((await p.ask('show the first contact')).ok,false);
 assert.match(await p.ok('show first overlap episode'),/2 completed bars.*Starts at sample boundary/);
});
test('invalidation and active observations are distinguished without forming candle evidence',async()=>{
 const p=await page();p.finish(10);p.finish(11);p.finish(10);await p.ok(compare);
 assert.match(await p.ok('which overlap lasted longest'),/2 completed bars.*Still overlapping/);
 assert.match(await p.ok('show the first contact'),/No range contact/);
 p.finish(16);p.finish(12);await p.ok('refresh line comparison');
 assert.match(await p.ok('inspect overlap episode 1'),/2 completed bars.*Ended by zone invalidation/);
});
test('one bar does not imply a measured full bar of elapsed time',async()=>{
 const p=await page();p.finish(10);p.finish(12);await p.ok(compare);
 assert.match(await p.ok(episodes),/1 boundary episode.*1 completed bar.*0 seconds between bar starts/);
 assert.equal((await p.ask('compare first and latest overlaps')).ok,false);
});
test('supply to demand switch removes selection and identifies absence of overlaps',async()=>{
 const p=await sample();await p.ok('inspect overlap episode 1');await p.ok('what about demand zone 3');
 assert.match(await p.ok(episodes),/No boundary overlap/);
});
test('read-only evidence preserves manual pan, pending preview and linked panels',async()=>{
 const p=await sample(slow,2);await p.ok('draw a box around the last 10 candles');
 p.cx.chart.timeScale().setVisibleLogicalRange({from:2,to:17});await p.ok(episodes);await p.ok(both);
 assert.deepEqual(p.moves,[{from:2,to:17}]);assert.equal(p.layers.length,3);
 await p.ok('approve drawing');assert.equal(p.layers.length,4);
});
for(const [what,edit] of Object.entries({
 'early anchor':p=>p.bars[16].close++,'second anchor':p=>p.bars[13].open++,
 'new close':p=>p.finish(11),'revised range':p=>p.bars[20].high++,
 'timeline':p=>p.bars[3].time++,'forming timestamp':p=>p.bars.at(-1).time++,
 'expiry':p=>p.env.now=()=>61000,'replay':p=>p.cx.replay=()=>true,
 'panel switch':p=>p.state.activeChart++,'hidden panel':p=>p.cx.visible=()=>false,
 'removed zone':p=>p.ok('undo Saturn drawing'),'superseded selection':p=>p.ok('inspect overlap episode 2')
}))test('queued evidence rejects '+what,async()=>{
 const p=await sample();await p.ok('inspect overlap episode 1');const plan=p.plan('when did price first reach it');await edit(p);
 assert.equal((await tasks.run(plan,p.env)).ok,false);assert.equal(p.moves.length,0);
});

test('equal projections interrupt both boundaries and separate the next episode',async()=>{
 const p=await page({second:'draw a trend line from high 4 candles ago to high 1 candle ago',anchorHigh:12.5});
 p.finish(10);p.finish(13);p.finish(14);p.finish(15);await p.ok(compare);
 assert.match(await p.ok(episodes),/1 zero-width excluded.*4 boundary episodes/);
 assert.match(await p.ok('inspect overlap episode 1'),/1 completed bar.*Ended by zero width/);
 assert.match(await p.ok('inspect overlap episode 3'),/1 completed bar.*Still overlapping/);
});
test('forming price and range changes cannot extend a completed episode',async()=>{
 const p=await page();p.finish(10);p.finish(12);await p.ok(compare);
 Object.assign(p.bars.at(-1),{low:1,high:199,close:16});
 assert.match(await p.ok('inspect first overlap episode'),/1 completed bar.*Range contacts 0.*Still overlapping/);
});

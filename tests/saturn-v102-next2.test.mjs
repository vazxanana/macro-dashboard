import {test} from 'node:test';
import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
const tasks=createRequire(import.meta.url)('../assets/pet-tasks.js');

function page(prices=[10,12,10,12,10,12]){
 const bars=[...prices,999].map((close,i)=>({time:1700000000+i*60,open:10,close,low:5,high:Math.max(20,close)}));
 const layers=[],state={market:'xau',frame:'1m',ready:true,activeChart:2,layout:2};
 const cx={market:()=>state.market,interval:()=>state.frame,TZ:0,replay:()=>false,bars:()=>bars,
 series:{attachPrimitive:l=>layers.push(l),detachPrimitive:l=>layers.splice(layers.indexOf(l),1)}};
 const env={drawingChart:()=>cx,chartState:()=>state,now:()=>1000};
 const plan=q=>tasks.planContext(q,env)||tasks.plan(q);
 return {bars,layers,state,env,plan};
}
import {talk35} from './helpers/talk.mjs';
const start='show smoothed are ess eye fourteen with e m a five';
const canonical='show smoothed rsi 14 with ema 5 on close';
async function session(t){
 const chart=page(Array.from({length:65},(_,i)=>10+i%6));
 let now=1000;chart.env.now=()=>now;
 const routes=[];
 const p=await talk35(false,{speechChart:()=>chart.state,chartState:()=>chart.state,
  setup(w){w.Date=class extends Date{static now(){return now;}};},
  receipt:async(q,check)=>{
   const plan=chart.plan(q);routes.push([plan?.[0]?.kind,typeof check]);
   if(plan?.length!==1||plan[0].kind!=='rsiStudy')return {ok:false,text:'Wrong route.'};
   return tasks.run(plan,chart.env);
  }});
 t.after(()=>{p.live.dispose();assert.deepEqual(chart.layers,[]);for(const row of routes)assert.deepEqual(row,['rsiStudy','undefined']);});
 return {...p,...chart,expire:()=>now+=30000};
}
test('explicit two-period calculation reads settings without drawing',async t=>{
 const p=await session(t);assert.match(await p.voice(start),/EMA 5 of Wilder RSI 14 on close/i);
 assert.deepEqual(p.asked,[canonical]);
});
test('average-first order and composite source',async t=>{
 const p=await session(t);assert.match(await p.voice('read weighted moving average seven of r s i twenty on typical price'),/WMA 7 of Wilder RSI 20 on hlc3/i);
});
test('read standard defaults',async t=>{
 const p=await session(t);assert.match(await p.voice('show smoothed RSI'),/SMA 9 of Wilder RSI 14/i);
});
test('changing only signal preserves RSI and vice versa',async t=>{
 const p=await session(t);await p.voice(start);
 assert.match(await p.voice('set smoothing length to eight'),/EMA 8 of Wilder RSI 14/i);
 assert.match(await p.voice('change the RSI period to twenty'),/EMA 8 of Wilder RSI 20/i);
});
for(const [name,re] of [['rsi',/EMA 5 of Wilder RSI 10/i],['smoothing',/EMA 10 of Wilder RSI 14/i]])test('which period, '+name,async t=>{
 const p=await session(t);await p.voice(start);
 assert.match(await p.voice('make the period ten'),/RSI period or smoothing/i);assert.equal(p.asked.length,1);
 assert.match(await p.voice(name),re);
});
test('two misheard names require two explicit answers',async t=>{
 const p=await session(t);
 assert.match(await p.voice('show smooth our sigh fourteen with email five'),/did you mean RSI/i);
 assert.match(await p.voice('are ess eye'),/which smoothing/i);assert.deepEqual(p.asked,[]);
 assert.match(await p.voice('ee em ay'),/EMA 5 of Wilder RSI 14/i);
});
test('uncertain smoothing count keeps the RSI number',async t=>{
 const p=await session(t);assert.match(await p.voice('show smoothed RSI fourteen with EMA for'),/which smoothing period/i);
 assert.deepEqual(p.asked,[]);assert.match(await p.voice('four'),/EMA 4 of Wilder RSI 14/i);
});
test('uncertain RSI count keeps the smoothing number',async t=>{
 const p=await session(t);assert.match(await p.voice('read smoothed RSI won four with SMA five'),/which RSI period/i);
 assert.deepEqual(p.asked,[]);assert.match(await p.voice('fourteen'),/SMA 5 of Wilder RSI 14/i);
});
test('switch method and data source',async t=>{
 const p=await session(t);await p.voice(start);
 assert.match(await p.voice('smooth with double you em ay seven'),/WMA 7 of Wilder RSI 14/i);
 assert.match(await p.voice('use median price'),/WMA 7 of Wilder RSI 14 on hl2/i);
});
test('history and crossings',async t=>{
 const p=await session(t);await p.voice(start);
 await p.voice('read the last three readings');await p.voice('when did it last cross its average?');
 assert.deepEqual(p.asked.slice(1),['show last 3 rsi readings','last rsi crossover']);
});
test('compare and undo the latest change',async t=>{
 const p=await session(t);await p.voice(start);await p.voice('set smoothing period to ten');
 await p.voice('what changed in the RSI?');assert.match(await p.voice('undo the last smoothing change'),/EMA 5 of Wilder RSI 14/i);
 assert.deepEqual(p.asked.slice(-2),['compare rsi settings','undo rsi edit']);
});
for(const q of ['approve drawing','cancel','delete all drawings','smoothing then add EMA','yes'])test('clarification cannot dispatch '+q,async t=>{
 const p=await session(t);await p.voice(start);await p.voice('set period to eight');await p.voice(q);
 assert.deepEqual(p.asked,[canonical]);
});
for(const q of ['add smoothed RSI fourteen','show smoothed RSI 14 with EMA 9 then approve drawing','show smoothed RSI 1 with SMA 2','show smoothed RSI 14 with EMA 301','show smoothed RSI 14 with EMA 2.5','show smoothed RSI 14 or 15 with EMA 5'])test('no dispatch for '+q,async t=>{
 const p=await session(t);await p.voice(q);assert.deepEqual(p.asked,[]);
});
for(const event of ['panel','expiry'])test('discard pending answer after '+event,async t=>{
 const p=await session(t);await p.voice(start);await p.voice('set period to eight');
 if(event==='panel')p.state.activeChart++;else p.expire();
 await p.voice('smoothing');assert.deepEqual(p.asked,[canonical]);
});
for(const q of ['show a five-period EMA of RSI fourteen','smooth RSI fourteen with a five period EMA','smooth RSI with EMA five','show EMA five of fourteen-period RSI','show smoothed relative strength index period fourteen with EMA length five']){
 test('natural order '+q,async t=>{
  const p=await session(t);await p.voice(q);assert.deepEqual(p.asked,[canonical]);
 });
}
test('a named method without a number asks for the missing smoothing period',async t=>{
 const p=await session(t);assert.match(await p.voice('read smoothed RSI fourteen with EMA'),/which smoothing period/i);
 assert.deepEqual(p.asked,[]);await p.voice('five');assert.deepEqual(p.asked,[canonical]);
});
test('a replacement labelled for the other slot never fills an uncertain period',async t=>{
 const p=await session(t);await p.voice('read smoothed RSI fourteen with EMA for');
 await p.voice('RSI period eight');assert.deepEqual(p.asked,[]);
});

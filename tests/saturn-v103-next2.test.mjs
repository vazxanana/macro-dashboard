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


const list='list rsi presets';
async function session(t){
 const chart=page(Array.from({length:65},(_,i)=>10+i%6));
 let now=1000;chart.env.now=()=>now;
 const run=q=>tasks.run(chart.plan(q),chart.env);
 for(const [i,name] of ['London','Night','Knight','Wave-2','Wave Two'].entries()){
  assert.ok((await run('show smoothed rsi 14 with ema '+(5+i)+' on close')).ok);
  assert.ok((await run('save rsi preset '+name)).ok);
 }
 const p=await talk35(false,{speechChart:()=>chart.state,chartState:()=>chart.state,
  setup(w){w.Date=class extends Date{static now(){return now;}};},
  receipt:async q=>run(q)});
 t.after(async()=>{p.live.dispose();assert.deepEqual(chart.layers,[]);assert.match((await run(list)).text,/5\/5/);});
 const result=await p.voice('could you show me my study presets');
 assert.deepEqual(p.asked,[list]);assert.match(result,/London/);
 return {...p,...chart,expire:()=>now+=30000};
}
test('select a saved name without calculating',async t=>{
 const p=await session(t);assert.match(await p.voice('use the preset called London'),/London.*EMA 5/i);
 assert.deepEqual(p.asked,[list]);
});
test('explicit use resolves the displayed engine spelling',async t=>{
 const p=await session(t);await p.voice('choose London');assert.match(await p.voice('use it'),/Applied/i);
 assert.deepEqual(p.asked,[list,'apply rsi preset London']);
});
test('phonetic collision even with exact spelling',async t=>{
 const p=await session(t);assert.match(await p.voice('select Night'),/sound alike.*EMA 6.*EMA 7/i);
 assert.deepEqual(p.asked,[list]);
});
test('short numbered choice indexes only the conflicting pair',async t=>{
 const p=await session(t);await p.voice('apply wave two');assert.match(await p.voice('the second one'),/Wave Two.*EMA 9/i);
 await p.voice('apply that');assert.equal(p.asked[1],'apply rsi preset Wave Two');
});
test('clarification recap preserves options',async t=>{
 const p=await session(t);await p.voice('choose knight');assert.match(await p.voice('read the choices'),/Night.*Knight/i);
 assert.match(await p.voice('number one'),/Night.*EMA 6/i);
});
test('correct selected position by name',async t=>{
 const p=await session(t);assert.match(await p.voice('the last one'),/EMA 9/);
 await p.voice('no I meant London');assert.match(await p.voice('what did you select'),/London/i);
});
test('unknown name clears prior selection',async t=>{
 const p=await session(t);await p.voice('choose London');await p.voice('choose Paris');await p.voice('use it');
 assert.deepEqual(p.asked,[list]);
});
test('cancel ambiguous choice',async t=>{
 const p=await session(t);await p.voice('choose Night');assert.equal(await p.voice('cancel'),'');assert.match(await p.voice('use rsi preset London'),/list RSI presets first/i);
 assert.deepEqual(p.asked,[list]);
});
for(const q of ['delete rsi preset London','rename rsi preset Night to London','save rsi preset London','use London and delete Knight'])test('protect '+q,async t=>{
 const p=await session(t);assert.match(await p.voice(q),/nothing changed/i);assert.deepEqual(p.asked,[list]);
});
for(const stale of ['time','panel'])test('reject changed '+stale,async t=>{
 const p=await session(t);await p.voice('choose London');if(stale==='time')p.expire();else p.state.activeChart++;
 assert.match(await p.voice('use it'),/list RSI presets/i);assert.deepEqual(p.asked,[list]);
});

test('bare name follows a spoken list',async t=>{
 const p=await session(t);assert.match(await p.voice('London'),/London.*EMA 5/);assert.deepEqual(p.asked,[list]);
});
test('drawing preset list remains independent',async t=>{
 const p=await session(t);await p.voice('list drawing presets');assert.equal(p.asked.at(-1),'list drawing presets');
});
test('save-as shorthand cannot bypass the preset boundary without a menu',async t=>{
 const p=await session(t);await p.voice('cancel');
 assert.match(await p.voice('save smoothed RSI as London'),/nothing changed/i);assert.deepEqual(p.asked,[list]);
});

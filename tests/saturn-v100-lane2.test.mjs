import {test} from 'node:test';
import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
const tasks=createRequire(import.meta.url)('../assets/pet-tasks.js');
async function page(command='draw fibonacci retracement over the last 20 candles'){
 const bars=Array.from({length:20},(_,i)=>({time:1700000000+i*60,open:100,close:101,high:110,low:90,
   ...({4:{low:80},10:{high:120},12:{low:85},14:{high:112},16:{high:115}})[i]}));
 const layers=[],state={market:'xau',frame:'1h',ready:true,activeChart:2,layout:2};
 const cx={market:()=>state.market,interval:()=>state.frame,TZ:0,replay:()=>false,bars:()=>bars,
   chart:{timeScale:()=>({timeToCoordinate:t=>(t-bars[0].time)/60,getVisibleRange:()=>({to:bars.at(-1).time})})},
   series:{attachPrimitive:l=>layers.push(l),detachPrimitive:l=>layers.splice(layers.indexOf(l),1),priceToCoordinate:p=>200-p}};
 const env={drawingChart:()=>cx,chartState:()=>state,now:()=>1000};
 const plan=q=>tasks.planContext(q,env)||tasks.plan(q);
 const ask=q=>tasks.run(plan(q),env);
 const ok=async q=>{const r=await ask(q);assert.ok(r.ok,q+' - '+r.text);return r.text;};
 await ok(command);
 return {env,plan,bars,layers,state,ok};
}
import {talk35} from './helpers/talk.mjs';
async function session(t,extensions=false){
 const chart=await page();let now=1000;
 chart.env.now=()=>now;
 if(extensions)await chart.ok('switch to extensions');
 const p=await talk35(false,{setup(w){w.Date=class extends Date{static now(){return now;}};},
  chartState:()=>chart.state,speechChart:()=>chart.state,receipt:async(text,guard)=>{
   assert.ok(!guard||guard());const plan=chart.plan(text);
   return plan?tasks.run(plan,chart.env):{ok:false,text:'No route.'};
  }});
 t.after(()=>p.live.dispose());return {...chart,...p,expire:()=>now+=30000};
}
for(const [q,expected] of [
 ['Where is the sixty one point eight percent Fibonacci level?',/61.8 percent is at 95.28/],
 ['read fib a nachi level thirty eight dot two per cent',/38.2 percent is at 104.72/],
 ['show fib uh nachi at 23.60%',/23.6 percent is at 110.56/],
 ['where is the fib level at fifty percent',/50 percent is at 100/],
 ['read fib level zero percent',/0 percent is at 120/],
 ['check fibonachi level seventy-eight decimal six',/78.6 percent is at 88.56/]
])test(q,async t=>{
 const p=await session(t);const answer=await p.voice(q);assert.match(answer,expected);
 assert.deepEqual(p.asked,['show fib levels']);assert.equal(p.layers.length,0);
});
test('extension percentage on an extension preview',async t=>{
 const p=await session(t,true);
 assert.match(await p.voice('read fib level one hundred and sixty one point eight percent'),/161.8 percent is at 144.72/);
 assert.match(await p.voice('what about 200%'),/200 percent is at 160/);
 assert.equal(p.layers.length,0);
});
test('an absent percentage is identified without switching drawing types',async t=>{
 const p=await session(t);assert.match(await p.voice('show fib level 161.8%'),/not in this preview/);
 assert.match(await p.ok('review fib anchors'),/retracement/);assert.equal(p.layers.length,0);
});
for(const q of ['read fib level sixty one eight percent','read fib level 618','where is fib level sixty one point ate','show fib 61.81%','read fib level thirty eight point']){
 test('clarify '+q,async t=>{
  const p=await session(t);assert.match(await p.voice(q),/which fibonacci percentage/i);
  assert.deepEqual(p.asked,[]);assert.match(await p.voice('I meant sixty one point eight'),/95.28/);
  assert.deepEqual(p.asked,['show fib levels']);assert.equal(p.layers.length,0);
 });
}
const pair='set Fibonacci anchors from the lower wick seven candles back to the upper wick three bars ago';
test('spoken pair edits only the preview and old approval fails',async t=>{
 const p=await session(t);assert.match(await p.voice(pair),/from 85 to 115/i);assert.equal(p.layers.length,0);
 await p.voice('confirm fib retracement from 80 to 120 on panel 2');assert.equal(p.layers.length,0);
 await p.voice('approve drawing');assert.equal(p.layers.length,1);
});
test('single anchor and relative shift',async t=>{
 const p=await session(t);await p.voice(pair);
 assert.match(await p.voice('shift fib anchor B two bars earlier'),/from 85 to 112/);
 assert.match(await p.voice('move the first fib anchor to the open eight candles ago'),/from 100 to 112/);
 assert.equal(p.layers.length,0);
});
for(const q of ['move fib anchor a to low for bars ago','set fib anchors from low seven bars ago to high 3.5 candles ago','move fib anchor b to high two or three bars ago','shift fib anchor b too bars earlier','set fib anchors from low seven bars ago to high three bars ago then approve drawing']){
 test('no action for '+q,async t=>{
  const p=await session(t);assert.match(await p.voice(q),/nothing changed/i);assert.deepEqual(p.asked,[]);
  assert.match(await p.ok('review fib anchors'),/from 80 to 120/);assert.equal(p.layers.length,0);
 });
}
for(const reason of ['panel','time','approval','cancel'])test('block pending percentage after '+reason,async t=>{
 const p=await session(t);await p.voice('read fib level sixty one point ate');
 if(reason==='time')p.expire();if(reason==='panel')p.state.activeChart++;
 await p.voice(reason==='approval'?'approve drawing':reason==='cancel'?'cancel':'61.8%');
 assert.deepEqual(p.asked,[]);assert.equal(p.layers.length,0);
});
for(const q of ['move fib anchor bee to high two bars ago','move fib anchor a to clothes two bars ago','move fib anchor three to high seven bars ago','shift fib anchor a 1.5 candles later']){
 test('request a complete anchor edit for '+q,async t=>{
  const p=await session(t);assert.match(await p.voice(q),/repeat the full fibonacci edit/i);
  assert.deepEqual(p.asked,[]);assert.equal(p.layers.length,0);
 });
}
test('a different chart question is not treated as a Fibonacci percentage',async t=>{
 const p=await session(t);await p.voice('read fib level 38.2%');
 await p.voice('what about the last 20 candles');
 assert.deepEqual(p.asked,['show fib levels','what about the last 20 candles']);
});
test('fresh lookup uses revised anchors',async t=>{
 const p=await session(t);
 await p.voice('move fib anchor b to high three bars ago');
 assert.match(await p.voice('where is fib level fifty percent'),/50 percent is at 97.5/);
 assert.match(await p.voice('read back the Fibonacci anchors'),/from 80 to 115/);
 assert.equal(p.layers.length,0);
});
test('outdated candles cannot produce a focused price',async t=>{
 const p=await session(t);p.bars[4].low=78;
 assert.match(await p.voice('read fib level 61.8%'),/changed/i);assert.equal(p.layers.length,0);
});

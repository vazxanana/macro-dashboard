import {test} from 'node:test';
import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
const tasks=createRequire(import.meta.url)('../assets/pet-tasks.js');
const command='draw 2 support levels and 2 resistance levels over 20 bars';
async function page(){
 const bars=Array.from({length:21},(_,i)=>({time:1700000000+i*60,open:100,close:100,low:99,high:101,
   ...({3:{low:94},6:{high:106},9:{low:96},12:{high:104},20:{high:120,low:80,close:100}})[i]}));
 const layers=[],state={market:'xau',frame:'1h',ready:true,activeChart:2,layout:2};
 const cx={market:()=>state.market,interval:()=>state.frame,TZ:0,replay:()=>false,bars:()=>bars,
   series:{attachPrimitive:l=>layers.push(l),detachPrimitive:l=>layers.splice(layers.indexOf(l),1)}};
 const env={drawingChart:()=>cx,chartState:()=>state,now:()=>1000};
 const plan=q=>tasks.planContext(q,env)||tasks.plan(q);
 const ask=q=>tasks.run(plan(q),env);
 const ok=async q=>{const r=await ask(q);assert.ok(r.ok,q+' - '+r.text);return r.text;};
 Object.assign(bars[4],{close:102,high:102});Object.assign(bars[7],{close:98,low:98}); await ok(command);await ok('approve drawing');
 return {bars,layers,state,env,plan,ok};
}
async function prepare(preview=false){
 const p=await page();
 await p.ok('mark supply and demand zones over the last 20 candles');await p.ok('approve drawing');
 await p.ok('draw fib from support 2 to resistance 2');
 if(!preview)await p.ok('approve drawing');
 return p;
}
import {talk35} from './helpers/talk.mjs';
const line='Preview a fib a nachi band between thirty eight point two and sixty one point eight percent';
const commandBand='preview fib band from 38.2% to 61.8%';
const approve='confirm fib band 38.2% to 61.8% from 98.584 to 101.416 on panel 2';
async function session(t){
 const p=await prepare();let now=1000,freeze,late;
 p.env.now=()=>now;
 const heard=[];
 const f=await talk35(false,{speechChart:()=>p.state,chartState:()=>p.state,setup(w){w.Date=class extends Date{static now(){return now;}};},
  receipt:async(q,check)=>{
   assert.equal(check,undefined);
   const plan=p.plan(q);return plan?tasks.run(plan,p.env):{ok:false,text:'No route.'};
  },player:{quiet(){},aloud(text,done){heard.push(text);if(freeze){freeze=false;late=done;}else done(true);return true;}}});
 t.after(()=>f.live.dispose());
 return {...f,...p,expire:()=>now+=30000,late:()=>late(true),heard,async say(q,stop=false){
  heard.length=0;freeze=stop;await f.voice(q);if(stop)assert.ok(late);return heard.join(' ');
 }};
}
test('spoken decimal pair yields compact preview, exact approval separate',async t=>{
 const p=await session(t);const answer=await p.say(line);
 assert.match(answer,/drawing 3.*panel 2.*38.2 to 61.8 percent.*lower price 98.584.*upper price 101.416.*width 2.832.*30 seconds/i);
 assert.doesNotMatch(answer,/confirm fib/i);assert.equal(p.layers.length,3);
 assert.deepEqual(p.asked,[commandBand]);await p.say(approve);assert.equal(p.layers.length,4);
});
test('explicit drawing with descending bounds',async t=>{
 const p=await session(t);
 assert.match(await p.say('draw fib box from 61.80% to 38.2 on drawing three'),/38.2 to 61.8/);
 assert.deepEqual(p.asked,['preview fib band from 61.8% to 38.2% on drawing 3']);
});
test('width, edges, included levels and excluded percentage each request a fresh review',async t=>{
 const p=await session(t);await p.say(line);
 assert.match(await p.say('how wide is it?'),/width 2.832/i);
 assert.match(await p.say('lower price?'),/98.584/);
 assert.match(await p.say('upper edge?'),/101.416/);
 assert.match(await p.say('which levels are inside?'),/38.2 percent at 101.416.*50 percent at 100.*61.8 percent at 98.584/);
 assert.match(await p.say('what about fifty percent?'),/at 100/);
 assert.match(await p.say('what about 78.6%?'),/outside/i);
 assert.deepEqual(p.asked.slice(1),Array(6).fill('review fib band'));
});
test('interrupted question rechecks the preview, late callback stays quiet',async t=>{
 const p=await session(t);await p.say(line,true);assert.match(await p.say('how wide is it?'),/width 2.832/i);
 const heard=p.heard.slice();p.late();assert.deepEqual(p.heard,heard);assert.equal(p.layers.length,3);
});
test('replace just the second percentage with explicit preview',async t=>{
 const p=await session(t);await p.say(line);
 assert.match(await p.say('make the second one seventy eight dot six'),/first 38.2 percent, second 78.6/i);
 assert.equal(p.asked.length,1);assert.match(await p.say('preview those percentages'),/38.2 to 78.6/);
 assert.equal(p.layers.length,3);
});
test('repair the first percentage and undo the preview edit',async t=>{
 const p=await session(t);await p.say(line);await p.say('change the first level to 23.6%');
 assert.match(await p.say('preview the correction'),/23.6 to 61.8/);
 assert.match(await p.say('undo the last band change'),/38.2 to 61.8/);
});
test('reverse and cancel without detaching sources',async t=>{
 const p=await session(t);const before=p.layers.slice();await p.say(line);
 assert.match(await p.say('flip the Fibonacci band'),/reversed/i);
 assert.match(await p.say('discard the band preview'),/cancelled/i);
 assert.deepEqual(p.layers,before);
});
for(const bad of ['sixty one point ate','618','61.81','61 point','one hundred sixty one point eight']){
 test('clarify second percentage '+bad,async t=>{
  const p=await session(t);assert.match(await p.say('draw fib band between 38.2 and '+bad),/second percentage/i);
  assert.match(await p.say('sixty one point eight'),/preview those percentages/i);
  assert.deepEqual(p.asked,[]);await p.say('preview those percentages');assert.deepEqual(p.asked,[commandBand]);
 });
}
for(const cause of ['panel','expiry','approval','cancel'])test('do not stage pending correction after '+cause,async t=>{
 const p=await session(t);await p.say(line);await p.say('make the first percentage 23.6');
 if(cause==='panel')p.state.activeChart++;if(cause==='expiry')p.expire();
 await p.say(cause==='cancel'?'cancel the correction':cause==='approval'?'approve drawing':'preview the correction');
 assert.deepEqual(p.asked,[commandBand]);assert.equal(p.layers.length,3);
});
for(const q of ['draw fib band from 50 to 50','preview fib band 38.2 to 61.8 then approve drawing','draw fib band 38.2 to 61.8 on drawing for','draw fib band from 23.6 to 38.2 to 61.8']){
 test('reject '+q,async t=>{const p=await session(t);await p.say(q);assert.deepEqual(p.asked,[]);assert.equal(p.layers.length,3);});
}
test('approval during playback never reaches the chart',async t=>{
 const p=await session(t);await p.say(line,true);await p.say('approve drawing');p.late();
 assert.deepEqual(p.asked,[commandBand]);assert.equal(p.layers.length,3);
});
test('a stale confirmation fails after correction and the source remains intact',async t=>{
 const p=await session(t);await p.say(line);await p.say('change the fib band to 23.6 and 78.6');
 await p.say(approve);assert.equal(p.layers.length,3);
 assert.match(await p.ok('review fib band'),/23.6%.*78.6%/);
});
test('changed candle evidence blocks a short price question',async t=>{
 const p=await session(t);await p.say(line);p.bars[3].low--;
 assert.match(await p.say('lower price?'),/check the approved/i);assert.equal(p.layers.length,3);
});
test('brief audio cannot answer a prior question while a band question is open',async t=>{
 const p=await talk35(false,{speechChart:()=>({market:'xau',frame:'1h',layout:1,activeChart:1,ready:true})});
 t.after(()=>p.live.dispose());
 await p.voice('give me a setup brief');await p.voice('how wide is supply?');
 assert.equal(p.asked.at(-1),'how wide is supply');
 assert.match(await p.voice('draw fib band from 38.2 to sixty one point ate'),/second percentage/i);
 const count=p.requests.length;
 p.scheduled.get(260)?.();
 for(let i=0;i<30;i++)p.feed(.001,33);
 for(const x of [540,810,1090,970,720,810,690,520])p.feed(x/32768,x);
 for(let i=0;i<24;i++)p.feed(.001,33);
 assert.equal(p.requests.length,count);assert.equal(p.asked.length,2);
});

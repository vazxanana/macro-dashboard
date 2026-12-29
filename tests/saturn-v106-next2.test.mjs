import {test} from 'node:test';
import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
const tasks=createRequire(import.meta.url)('../assets/pet-tasks.js');
function page(prices=[10,10,10,12,14,12,10,12,14]){
 const bars=[...prices,999].map((close,i)=>({time:1700000000+i*60,open:10,close,low:5,high:Math.max(20,close)}));
 const layers=[],state={market:'xau',frame:'1m',ready:true,activeChart:2,layout:2};
 const cx={market:()=>state.market,interval:()=>state.frame,TZ:0,replay:()=>false,bars:()=>bars,
 chart:{timeScale:()=>({timeToCoordinate:t=>(t-bars[0].time)/60})},
 series:{priceToCoordinate:p=>200-p,attachPrimitive:l=>layers.push(l),detachPrimitive:l=>layers.splice(layers.indexOf(l),1)}};
 const env={drawingChart:()=>cx,chartState:()=>state,now:()=>1000};
 const plan=q=>tasks.planContext(q,env)||tasks.plan(q);
 return {bars,layers,state,env,plan};
}
import {talk35} from './helpers/talk.mjs';
const initial='preview a spread between s m a two and s m a three on close with s m a two signal';
async function session(t){
 const p=page();let now=1000,hold=false,late;

 p.env.now=()=>now;
 const heard=[],routes=[],s=await talk35(false,{speechChart:()=>p.state,frameSize:320,
  setup(w){w.Date=class extends Date{static now(){return now;}};},
  receipt:async q=>{const steps=p.plan(q);routes.push(steps?.[0]?.kind);return tasks.run(steps,p.env);},
  player:{quiet(){},aloud(text,done){heard.push(text);if(hold){hold=false;late=done;}else done(true);return true;}}});
 t.after(()=>{s.live.dispose();assert.equal(p.layers.length,0);for(const route of routes)assert.equal(route,'spreadTurn');});
 return {...s,...p,heard,expire:()=>now+=30000,late:()=>late(true),async say(q,freeze=false){
  heard.length=0;hold=freeze;await s.voice(q);return heard.join(' ');
 },async short(q){
  s.scheduled.get(260)?.();heard.length=0;const n=s.requests.length;
  for(let i=0;i<30;i++)s.feed(.001,33);
  for(const x of [540,810,1090,970,720,810,690,520])s.feed(x/32768,x);
  for(let i=0;i<23;i++)s.feed(.001,33);
  assert.equal(s.requests.length,n+1);s.requests.at(-1).finish(q);await s.flush();return heard.join(' ');
 }};
}

async function preview(t){const p=await session(t);await p.say(initial);return p;}
test('dictated spread reads signed signal and histogram',async t=>{
 const p=await preview(t);assert.match(p.heard.join(' '),/SMA 2 minus SMA 3 on close.*spread 1, signal 0.3333333333, histogram 0.6666666667/i);
});
test('period first, mixed averages and typical price',async t=>{
 const p=await session(t);assert.match(await p.say('build a spread between two period EMA and four period weighted moving average on typical price with a three period EMA signal line'),/EMA 2 minus WMA 4 on hlc3.*EMA 3 signal/i);
});
test('missing slow count repaired by a short answer',async t=>{
 const p=await session(t);assert.match(await p.say(initial.replace('three','too')),/slow period/i);
 assert.equal(p.asked.length,0);assert.match(await p.short('three'),/SMA 3 on close/i);
});
test('order conflict keeps the other two periods',async t=>{
 const p=await session(t);await p.say(initial.replace('three','two'));assert.match(await p.say('what did you hear'),/slow sma 2/i);
 assert.match(await p.say('change slow to four'),/SMA 2 minus SMA 4.*SMA 2 signal/i);
});
test('unlabelled edit needs named slot',async t=>{
 const p=await preview(t);assert.match(await p.say('make it four'),/fast, slow or signal/i);
 assert.equal(p.asked.length,1);assert.match(await p.short('signal'),/SMA 4 signal/);
});
test('edit method and period then undo',async t=>{
 const p=await preview(t);assert.match(await p.say('make the signal weighted moving average two'),/WMA 2 signal.*0.5555555556/);
 assert.match(await p.say('undo that change'),/SMA 2 signal/);
});
test('source change preserves the exact formula',async t=>{
 const p=await preview(t);assert.match(await p.say('use open for the spread'),/on open.*spread 0, signal 0, histogram 0/i);
});
test('unit readback is relative to slow average',async t=>{
 const p=await preview(t);assert.match(await p.say('show spread in percent'),/percent relative.*8.333333333/);
 assert.match(await p.say('use b p s'),/basis points relative.*833.3333333/);
});
test('preview wording never stages markers',async t=>{
 const p=await preview(t);assert.match(await p.say('preview downward spread crossings over the last four bars'),/1 down signal crossing/i);
 assert.equal(p.asked.at(-1),'show down spread signal crossings over last 4 bars');
 assert.equal((await tasks.run(p.plan('approve drawing'),p.env)).ok,false);
});
test('repeated clarification after invalid fast length',async t=>{
 const p=await preview(t);await p.say('set fast to four');assert.equal(p.asked.length,1);
 await p.say('two');assert.equal(p.asked.at(-1),'change fast to 2');
});
test('interruption keeps a correction and rejects stale audio',async t=>{
 const p=await session(t);await p.say(initial,true);assert.match(await p.say('wait I meant slow EMA four'),/EMA 4/);
 const log=p.heard.slice();p.late();assert.deepEqual(p.heard,log);
});
test('sample revision requires refresh',async t=>{
 const p=await preview(t);p.bars.at(-2).close=13;
 assert.match(await p.say('review spread settings'),/sample changed/i);assert.match(await p.say('refresh it'),/SMA 2 minus/i);
});
for(const q of ['approve drawing','mark spread signal crossings','signal three then delete','add an alert','yes','change slow to four [noise]'])test('no side effects for '+q,async t=>{
 const p=await preview(t);await p.say(q);assert.equal(p.asked.length,1);
});
for(const change of ['panel','time'])test('slot stale on '+change,async t=>{
 const p=await preview(t);await p.say('make it four');if(change==='time')p.expire();else p.state.activeChart++;
 await p.say('signal');assert.equal(p.asked.length,1);
});

test('method-only edit retains confirmed signal period',async t=>{
 const p=await preview(t);assert.match(await p.say('change the signal to EMA'),/EMA 2 signal/);
});
test('uncertain digits cannot reuse an old count in a draft',async t=>{
 const p=await session(t);await p.say(initial.replace('three','two'));await p.say('fast EMA two or three');
 await p.say('slow four');assert.equal(p.asked.length,0);assert.match(await p.say('fast two'),/EMA 2 minus SMA 4/);
});
test('repair source without re-dictating the averages',async t=>{
 const p=await session(t);assert.match(await p.say(initial.replace('close','clothes')),/which price source/i);
 assert.equal(p.asked.length,0);assert.match(await p.say('use h l c three'),/on hlc3/);
});
test('save method through a missing period edit',async t=>{
 const p=await preview(t);await p.say('change slow to EMA four or five');assert.equal(p.asked.length,1);
 assert.match(await p.say('four'),/EMA 4/);
});
test('crossing readback includes gap warning',async t=>{
 const p=await session(t);for(const b of p.bars.slice(4))b.time+=60;
 await p.say(initial);assert.match(await p.say('show signal crossings'),/0 signal crossings.*time gap/i);
});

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
 t.after(()=>{s.live.dispose();for(const route of routes)assert.equal(route,'spreadTurn');});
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
const plot='preview the spread oscillator over the last four completed bars';
async function staged(t){const p=await preview(t);await p.say(plot);assert.equal(p.layers.length,0);return p;}
test('read settings before exact approval',async t=>{
 const p=await staged(t);assert.match(p.heard.join(' '),/panel 2.*4 completed.*SMA 2 minus SMA 3.*SMA 2 signal.*own scale/i);
 await p.say('approve drawing');assert.equal(p.layers.length,1);
});
test('misheard oscillator and missing duration',async t=>{
 const p=await preview(t);assert.match(await p.say('preview spread oscillate or'),/how many/i);
 assert.match(await p.say('four candles'),/4 completed/);
});
test('duration ambiguity requires a single count',async t=>{
 const p=await preview(t);await p.say('preview spread inset for three or four bars');await p.say('five minutes');
 assert.equal(p.asked.length,1);await p.say('no I meant five bars');assert.equal(p.asked.at(-1),'preview spread oscillator over last 5 bars');
});
test('explicit preview only',async t=>{
 const p=await preview(t);await p.say('draw spread panel');assert.equal(p.asked.length,1);
});
test('values and time range are local',async t=>{
 const p=await staged(t);assert.match(await p.say('latest values'),/Spread 1.*signal 0.333.*histogram 0.666/);
 assert.match(await p.say('which bars'),/4 completed.*through/);assert.equal(p.asked.length,2);
});
test('color key and deadline',async t=>{
 const p=await staged(t);assert.match(await p.say('which line is which'),/cyan.*amber/i);
 assert.match(await p.say('time left'),/30 seconds/);
});
test('cancel the pending plot',async t=>{
 const p=await staged(t);await p.say('discard the inset');assert.equal(p.asked.at(-1),'cancel spread plot');
 assert.equal((await tasks.run(p.plan('approve drawing'),p.env)).ok,false);
});
test('cancel pending duration locally',async t=>{
 const p=await preview(t);await p.say('preview spread oscillator');await p.say('cancel inset');assert.equal(p.asked.length,1);
});
for(const q of ['yes','please approve drawing','approve the drawing','approve drawing then delete','approve drawing [noise]','approve drawing and mark crossings'])test('do not approve '+q,async t=>{
 const p=await staged(t);await p.say(q);assert.equal(p.layers.length,0);assert.equal(p.asked.length,2);
});
test('interrupted readback requires fresh review',async t=>{
 const p=await preview(t);await p.say(plot,true);await p.say('approve drawing');p.late();await p.say('approve drawing');
 assert.equal(p.asked.length,2);assert.equal(p.layers.length,0);
 await p.say('review settings');await p.say('approve drawing');assert.equal(p.layers.length,1);
});
test('changed window is not silently applied',async t=>{
 const p=await staged(t);await p.say('make it five bars');await p.say('approve drawing');assert.equal(p.layers.length,0);
 await p.say('cancel spread plot');assert.equal(p.asked.at(-1),'cancel spread plot');
});
for(const change of ['panel','deadline'])test('block changed '+change,async t=>{
 const p=await staged(t);if(change==='panel')p.state.activeChart++;else p.expire();
 await p.say('approve drawing');assert.equal(p.layers.length,0);assert.equal(p.asked.length,2);
});
test('engine rejects revised sample',async t=>{
 const p=await staged(t);p.bars.at(-2).close=13;await p.say('approve drawing');assert.equal(p.layers.length,0);
});
test('brief count fills only a pending window',async t=>{
 const p=await preview(t);await p.say('preview spread oscillator');await p.short('four');
 assert.equal(p.asked.at(-1),'preview spread oscillator over last 4 bars');
});
test('shorthand plot cannot silently use a default window',async t=>{
 const p=await preview(t);await p.say('plot spread last 4 bars');assert.equal(p.asked.length,1);
});
test('switching back cannot revive a stale approval',async t=>{
 const p=await staged(t);p.state.activeChart++;await p.say('approve drawing');p.state.activeChart--;
 await p.say('approve drawing');assert.equal(p.asked.length,2);assert.equal(p.layers.length,0);
});

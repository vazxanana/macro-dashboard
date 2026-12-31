import {test} from 'node:test';
import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
const tasks=createRequire(import.meta.url)('../assets/pet-tasks.js');
const cmd='add a custom rolling high/low channel with midpoint over the last 5 closed bars';
function page(n=12){
 const bars=Array.from({length:n+1},(_,i)=>({time:1700000000+i*60,open:10+i,close:11+i,high:12+i,low:9+i}));
 Object.assign(bars.at(-1),{high:999,low:1});
 const layers=[],state={market:'xau',frame:'1m',ready:true,activeChart:2,layout:2};
 const cx={market:()=>state.market,interval:()=>state.frame,TZ:0,replay:()=>false,bars:()=>bars,
 chart:{timeScale:()=>({timeToCoordinate:t=>(t-bars[0].time)/60})},
 series:{priceToCoordinate:x=>x,attachPrimitive:l=>layers.push(l),detachPrimitive:l=>layers.splice(layers.indexOf(l),1)}};
 const env={drawingChart:()=>cx,chartState:()=>state,now:()=>1000};
 const plan=q=>tasks.planContext(q,env)||tasks.plan(q);
 const ask=q=>{const steps=plan(q);assert.ok(steps,q);return tasks.run(steps,env)};
 const ok=async q=>{const r=await ask(q);assert.ok(r.ok,q+' ? '+r.text);return r.text};
 const paint=()=>{
  const lines=[];let path;
  const context={save(){},restore(){},beginPath(){path=[]},moveTo(x,y){path.push([x,y])},lineTo(x,y){path.push([x,y])},stroke(){lines.push(path)}};
  layers[0].paneViews()[0].renderer().draw({useMediaCoordinateSpace:f=>f({context,mediaSize:{width:500}})});
  return lines;
 };
 return {bars,layers,state,cx,env,plan,ask,ok,paint};
}
const report='review rolling channel breaks';
async function setup(draw=true){
 const p=page(9);
 const prices=[[10,12,8,10],[10,11,9,10],[10,11,9,10],[11,14,10,13],[10,15,7,9],[8,12,6,6.5],
   [7,15,6,6],[16,18,16,17],[19,20,10,15]];
 prices.forEach(([open,high,low,close],i)=>Object.assign(p.bars[i],{open,high,low,close}));
 if(draw){await p.ok('draw a 3-period closed channel');await p.ok('approve drawing');}
 return p;
}

import {talk35} from './helpers/talk.mjs';
const initial='review three period rolling channel breaks over the last six candles';
async function session(t,draw=false){
 const p=await setup(draw);let now=1000,hold=false,late;
 p.env.now=()=>now;
 const heard=[],routes=[],s=await talk35(false,{speechChart:()=>p.state,frameSize:320,
  setup(w){w.Date=class extends Date{static now(){return now;}};},
  receipt:async q=>{const steps=p.plan(q);routes.push(steps?.[0]?.kind);return tasks.run(steps,p.env);},
  player:{quiet(){},aloud(text,done){heard.push(text);if(hold){hold=false;late=done;}else done(true);return true;}}});
 t.after(()=>{s.live.dispose();assert.equal(p.layers.length,draw?1:0);for(const route of routes)assert.equal(route,'rollingReport');});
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
test('spoken period and window use verified candles only',async t=>{
 const p=await session(t);assert.match(await p.say(initial),/Prior 3 bars.*6 verified.*2 above, 1 below/i);
 assert.deepEqual(p.asked,['review 3-period rolling channel breaks over last 6 bars']);
});
test('accent-like roll in and brakes recover approved drawing',async t=>{
 const p=await session(t,true);assert.match(await p.say('check roll in channel brakes on drawing one'),/2 above/);
 assert.equal(p.asked[0],report+' on drawing 1');
});
test('latest completed candle includes an opening gap and body return',async t=>{
 const p=await session(t,true);assert.match(await p.say('did the latest completed candle break the rolling channel'),/close 15.*inside.*body return.*opening gap/i);
});
test('brief side and opposite side',async t=>{
 const p=await session(t);await p.say(initial);assert.match(await p.short('above'),/close 17/i);
 assert.match(await p.say('the other side'),/close 6.5/i);
});
test('direction follows upper filter and keeps it on a miss',async t=>{
 const p=await session(t);await p.say(initial);await p.say('show first upper break');await p.say('previous');
 assert.match(await p.say('next'),/close 17/i);assert.equal(p.asked.at(-1),'show next channel upper break');
});
test('side correction while answer plays',async t=>{
 const p=await session(t);await p.say(initial,true);assert.match(await p.say('no, I meant below'),/close 6.5/i);
 const heard=p.heard.slice();p.late();assert.deepEqual(p.heard,heard);
});
test('scope edit leaves the prior period intact',async t=>{
 const p=await session(t);await p.say(initial);assert.match(await p.say('last two candles'),/1 above, 0 below/);
 assert.match(await p.say('what did you hear'),/prior 3 bars.*last 2/i);assert.equal(p.asked.length,2);
});
test('period edit carries the shorter scope',async t=>{
 const p=await session(t);await p.say(initial);await p.say('over the last two bars');await p.say('change the period to four');
 assert.equal(p.asked.at(-1),'review 4-period rolling channel breaks over last 2 bars');
});
test('unlabelled number asks before selecting scope',async t=>{
 const p=await session(t);await p.say(initial);assert.match(await p.say('make it five'),/period or/i);
 assert.equal(p.asked.length,1);await p.say('window');assert.equal(p.asked[1],'review last 5 bars for that channel');
});
test('local counts are not extra engine requests',async t=>{
 const p=await session(t);await p.say(initial);assert.match(await p.say('how many below'),/1 below/);
 assert.match(await p.say('how many above'),/2 above/);assert.equal(p.asked.length,1);
});
test('wick readback preserves unknown order',async t=>{
 const p=await session(t);await p.say(initial);assert.match(await p.say('latest wick'),/upper wick.*lower wick.*unknown/i);
});
test('ambiguous gap distinguishes opening gaps from data gaps',async t=>{
 const p=await session(t);await p.say(initial);assert.match(await p.say('gap'),/opening gap or time gap/i);
 assert.match(await p.say('opening gap'),/opening gap/i);assert.equal(p.asked.length,2);
});
test('missing sample never implies a break',async t=>{
 const p=await session(t);p.bars[8].time+=30;await p.say(initial);assert.match(await p.say('time gap'),/no break inferred/i);
});
for(const q of ['approve drawing','lower then draw a channel','three [noise]','yes','mark channel breaks'])test('read only after '+q,async t=>{
 const p=await session(t);await p.say(initial);await p.say(q);assert.deepEqual(p.asked.slice(1),[]);
});
for(const change of ['panel','timeout'])test('stale '+change,async t=>{
 const p=await session(t);await p.say(initial);if(change==='panel')p.state.activeChart++;else p.expire();
 await p.say('upper');assert.equal(p.asked.length,1);
});

test('contrast preserves first and checks the rejected side',async t=>{
 const p=await session(t);await p.say(initial);await p.say('first upper break');
 await p.say('upper not lower');assert.equal(p.asked.length,2);
 await p.say('lower not upper');assert.equal(p.asked.at(-1),'show first channel lower break');
});
test('competing sides require one clear answer',async t=>{
 const p=await session(t);await p.say(initial);assert.match(await p.say('above or below'),/upper or lower/i);
 assert.equal(p.asked.length,1);await p.say('lower');assert.equal(p.asked.at(-1),'show latest channel lower break');
});
test('use with a bare number never sets a period automatically',async t=>{
 const p=await session(t);await p.say(initial);await p.say('use two');assert.equal(p.asked.length,1);
 await p.say('period');assert.equal(p.asked.at(-1),'review 2-period rolling channel breaks over last 6 bars');
});

test('voice explains coverage and closing counts from the same report',async t=>{
 const p=await session(t);await p.say(initial);
 assert.match(await p.say('how many candles did you verify'),/6 of 6 comparisons were verified/);
 assert.match(await p.say('how many closed outside'),/3 of 6 verified closes/);
 assert.match(await p.say('how many closed inside or on the boundary'),/3 verified closes/);
 assert.match(await p.say('which side had more breaks'),/1 more closed above/);
 assert.match(await p.say('why did you skip bars'),/No comparisons were skipped/);
 assert.equal(p.asked.length,1);
});
test('voice omits time gaps from inside totals and explains exclusions',async t=>{
 const p=await session(t);p.bars[8].time+=30;await p.say(initial);
 assert.match(await p.say('how many were skipped'),/1 of 6/);
 assert.match(await p.say('why were some candles skipped'),/time gap/i);
 assert.match(await p.say('how many closed inside or on the boundary'),/2 verified closes/);
 assert.equal(p.asked.length,1);
});

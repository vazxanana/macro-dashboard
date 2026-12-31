import {test} from 'node:test';
import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
const tasks=createRequire(import.meta.url)('../assets/pet-tasks.js');
function page(n=12){
 const bars=Array.from({length:n+1},(_,i)=>({time:1700000000+i*60,open:10+i,close:11+i,high:12+i,low:9+i}));
 Object.assign(bars.at(-1),{high:999,low:1});
 const layers=[],state={market:'xau',frame:'1m',ready:true,activeChart:2,layout:2};
 const cx={market:()=>state.market,interval:()=>state.frame,TZ:0,replay:()=>false,bars:()=>bars,
 chart:{timeScale:()=>({timeToCoordinate:t=>(t-bars[0].time)/60})},
 series:{priceToCoordinate:x=>x,attachPrimitive:l=>layers.push(l),detachPrimitive:l=>layers.splice(layers.indexOf(l),1)}};
 const env={drawingChart:()=>cx,chartState:()=>state,now:()=>1000};
 const plan=q=>tasks.planContext(q,env)||tasks.plan(q);
 return {bars,layers,state,env,plan};
}
const prices=[[10,12,8,10],[10,11,9,10],[10,11,9,10],[11,14,10,13],
 [13,16,12.5,15],[15,17,12,14],[14,15,11,12],[12,13,10,11],
 [11,12.5,10,11.5],[11.5,14,10,13],[13,14,11.5,13.5]];
import {talk35} from './helpers/talk.mjs';
const initial='review three period rolling channel breaks';
async function session(t,data=prices){
 const p=page(data.length);let now=1000,hold=false,late;
 data.forEach(([open,high,low,close],i)=>Object.assign(p.bars[i],{open,high,low,close}));
 p.env.now=()=>now;
 const heard=[],routes=[],s=await talk35(false,{speechChart:()=>p.state,frameSize:320,
  setup(w){w.Date=class extends Date{static now(){return now;}};},
  receipt:async q=>{const steps=p.plan(q);routes.push(steps?.[0]?.kind);return tasks.run(steps,p.env);},
  player:{quiet(){},aloud(text,done){heard.push(text);if(hold){hold=false;late=done;}else done(true);return true;}}});
 t.after(()=>{s.live.dispose();assert.equal(p.layers.length,0);for(const route of routes)assert.equal(route,'rollingReport');});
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

const first='review re tests after the first upper channel brake';
async function review(t,custom){
 const p=await session(t,custom);await p.say(initial);await p.say(first);return p;
}
test('re tests and brake resolve to the original frozen high',async t=>{
 const p=await session(t);await p.say(initial);
 assert.match(await p.say(first),/upper break at 13.*frozen high 12.*7 completed.*first retest after 2 bars/i);
});
test('mirrored lower break uses the frozen low',async t=>{
 const p=await session(t,prices.map(([o,h,l,c])=>[20-o,20-l,20-h,20-c]));await p.say(initial);
 assert.match(await p.say('review retests after the first lower break'),/lower break.*frozen low 8/i);
 assert.match(await p.say('first reclaim'),/close 7.*below/i);
});
test('brief next follows the same evidence filter',async t=>{
 const p=await review(t);assert.match(await p.say('first weak touch'),/wick touch 1 of 2/i);
 assert.match(await p.short('next'),/wick touch 2 of 2.*7 bars/i);
});
test('numbered contact and corrective selection',async t=>{
 const p=await review(t);assert.match(await p.say('contact number four'),/opposite side/i);
 assert.match(await p.say('no I meant boundary close'),/on boundary/i);
});
test('origin preserves the event cursor',async t=>{
 const p=await review(t);await p.say('first failed retest');
 assert.match(await p.say('review the break candle'),/open 11.*high 14.*low 10.*close 13/i);
 assert.match(await p.say('next event'),/5 bars after/i);
});
test('no match keeps last selected event',async t=>{
 const p=await review(t);await p.say('next retest');assert.match(await p.say('retest ninety nine'),/no retest there/i);
 assert.match(await p.say('previous'),/2 bars after/i);
});
test('new horizon uses selected anchor and preserves scope on switch',async t=>{
 const p=await review(t);assert.match(await p.say('within three bars'),/3 completed.*0 failed/i);
 assert.match(await p.say('switch to the latest upper break'),/upper break at 15.*3 completed/i);
});
test('incomplete horizon and local recap',async t=>{
 const p=await review(t);assert.match(await p.say('over the next twelve candles'),/7 completed bars examined of 12.*incomplete/i);
 assert.match(await p.say('how far did you look'),/incomplete/i);assert.match(await p.say('which break'),/frozen high 12/i);assert.equal(p.asked.length,3);
});
test('gaps without contact are not retests',async t=>{
 const p=await review(t,[...prices.slice(0,4),[11,11,10,10],[13,14,13,14]]);
 assert.match(p.heard.join(' '),/no retest observed.*2 gaps without contact/i);
 assert.match(await p.say('next gap across'),/back on break side/i);
});
test('stop at missing time data',async t=>{
 const p=await session(t);p.bars[7].time+=30;await p.say(initial);assert.match(await p.say(first),/stopped at a time gap/i);
});
test('forming bar is excluded',async t=>{
 const p=await review(t,prices.slice(0,4));assert.match(p.heard.join(' '),/no continuous completed/i);
});
test('interruption and correction suppress old audio',async t=>{
 const p=await review(t);await p.say('first wick touch',true);
 assert.match(await p.say('wait I meant the first re claim'),/reclaim.*close 13/i);
 const heard=p.heard.slice();p.late();assert.deepEqual(p.heard,heard);
});
test('return to next original channel break',async t=>{
 const p=await review(t);await p.say('latest wick touch');assert.match(await p.say('next channel break'),/close 15/i);
});
for(const q of ['retest two or three','within zero bars','show retests then approve drawing','add a retest alert','approve drawing','first retest [noise]'])test('block '+q,async t=>{
 const p=await review(t);await p.say(q);assert.equal(p.asked.length,2);
});
test('expire before event lookup',async t=>{
 const p=await review(t);p.expire();await p.say('first failure');assert.equal(p.asked.length,2);
});

test('event selection keeps counts with incomplete evidence',async t=>{
 const p=await review(t);await p.say('within twelve bars');await p.say('latest reclaim');
 assert.match(await p.say('did it fail'),/incomplete.*failed retests, 1/i);
 assert.match(await p.say('did price reclaim the level'),/incomplete.*reclaims, 1/i);
 assert.equal(p.asked.length,4);
});
test('fresh counts after shortening the retest window',async t=>{
 const p=await review(t);await p.say('within three bars');
 assert.match(await p.say('how many wick touches'),/wick touches, 1/i);
 assert.match(await p.say('how many failures'),/failed retests, 0/i);
 assert.equal(p.asked.length,3);
});
test('missing sample does not give a zero count',async t=>{
 const p=await review(t,prices.slice(0,4));assert.match(await p.say('did it reclaim'),/no continuous/i);
});
test('last bars still revises original report scope',async t=>{
 const p=await review(t);await p.say('over the last four candles');
 assert.equal(p.asked.at(-1),'review last 4 bars for that channel');
});
test('unavailable new anchor leaves earlier evidence selected',async t=>{
 const p=await review(t);await p.say('switch to first lower break');
 assert.match(await p.say('which break'),/frozen high 12/i);
});

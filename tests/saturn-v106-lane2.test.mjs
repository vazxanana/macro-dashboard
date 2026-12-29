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


const later=[...prices,[13,14,8,9],[9,10,8,9],[9,12,8,11]];
const compare='compare re tests after brakes one and two';
async function report(t,data){
 const p=await session(t,data);await p.say(initial);return p;
}
async function pair(t,data){
 const p=await report(t,data);await p.say(compare);return p;
}
test('numbered dated breaks from the current scope',async t=>{
 const p=await report(t,later);assert.match(await p.say('list break numbers'),/oldest first.*UTC.*upper.*lower/i);
});
test('spoken number pair includes both boundaries and overlap',async t=>{
 const p=await pair(t);assert.match(p.heard.join(' '),/break 1.*high 12.*break 2.*high 14.*6 matched.*overlap.*B retested sooner/i);
});
test('first and latest resolve to engine IDs before reversing order',async t=>{
 const p=await report(t,later);assert.match(await p.say('compare breaks first versus latest'),/break 1.*break 3.*low 10/i);
 await p.say('compare breaks three with one');assert.match(await p.say('what did you compare'),/A, break 3.*B, break 1/);
});
test('first contact timing from matched candles',async t=>{
 const p=await pair(t);assert.match(await p.say('which path made contact first'),/A after 2, B after 1.*B sooner by 1/i);
 assert.equal(p.asked.length,2);
});
test('ambiguous second ID accepts a brief repair without starting over',async t=>{
 const p=await report(t,later);assert.match(await p.say('compare breaks one and two or three'),/which different/i);
 assert.equal(p.asked.length,1);await p.short('three');assert.equal(p.asked[1],'compare retests after breaks 1 and 3');
});
test('duplicate IDs prompt for a different break',async t=>{
 const p=await report(t);await p.say('compare breaks one and one');assert.equal(p.asked.length,1);
 await p.say('break number two');assert.equal(p.asked[1],'compare retests after breaks 1 and 2');
});
test('change path B only and retain horizon',async t=>{
 const p=await report(t,later);await p.say('compare breaks one and two within two candles');
 await p.say('no I meant path bee should be three');assert.equal(p.asked.at(-1),'compare retests after breaks 1 and 3 over 2 bars');
});
test('conflict on A keeps B for correction',async t=>{
 const p=await pair(t,later);await p.say('make path a two');assert.equal(p.asked.length,2);
 await p.say('three');assert.equal(p.asked[2],'compare retests after breaks 3 and 2');
});
test('bar number yields two closes at matched elapsed offsets',async t=>{
 const p=await pair(t);assert.match(await p.say('show bar plus one on both paths'),/bar 1.*A closed 15.*no contact.*B closed 14 on boundary/i);
});
test('navigate to first contact then switch path',async t=>{
 const p=await pair(t);assert.match(await p.say('first contact on path a'),/bar 2/i);
 assert.match(await p.say('the other path'),/bar 1/i);
});
test('miss leaves event filter and cursor in place',async t=>{
 const p=await pair(t);await p.say('first paired failure on path a');await p.say('next');
 assert.equal(p.asked.at(-1),'next paired failed retest on path a');
 assert.match(await p.say('previous event'),/bar 3/i);
});
test('short horizon cannot imply a timing winner',async t=>{
 const p=await pair(t);assert.match(await p.say('use one bar per path'),/both paths need/i);
 assert.doesNotMatch(await p.say('compare first contact times'),/sooner/);
});
test('request longer than available names the matched and requested windows',async t=>{
 const p=await pair(t);assert.match(await p.say('compare both over twenty bars each'),/6 matched.*requested 20/i);
});
test('gap stops shared window',async t=>{
 const p=await session(t);for(const b of p.bars.slice(7))b.time+=60;
 await p.say(initial);assert.match(await p.say(compare),/2 matched.*time gap/i);
});
test('rejected pair preserves the confirmed paths',async t=>{
 const p=await pair(t);await p.say('change path b to ninety nine');assert.match(await p.say('which breaks'),/break 1.*break 2/);
});
test('interrupted comparison does not speak stale evidence',async t=>{
 const p=await report(t);await p.say(compare,true);assert.match(await p.say('show bar two'),/bar 2/i);
 const log=p.heard.slice();p.late();assert.deepEqual(p.heard,log);
});
for(const change of ['panel','expiry'])test('invalidate pending pair on '+change,async t=>{
 const p=await report(t);await p.say('compare breaks one and too');
 if(change==='panel')p.state.activeChart++;else p.expire();
 await p.say('two');assert.equal(p.asked.length,1);
});
for(const q of ['compare breaks one and two then approve drawing','show bar two and delete','approve drawing','mark both paths','first contact [noise]'])test('block '+q,async t=>{
 const p=await pair(t);await p.say(q);assert.equal(p.asked.length,2);
});

test('a jump across both edges requires separate contact evidence',async t=>{
 const p=await pair(t,[...prices.slice(0,5),[11,11,10,10],[10,14,10,13],...prices.slice(7)]);
 assert.match(await p.say('compare first contact times'),/check first contact on path A/i);
 await p.say('first contact on path A');
 assert.match(await p.say('compare first contact times'),/check first contact on path B/i);
 await p.say('first contact on path B');await p.say('which path retested sooner');
 assert.match(await p.say('compare first contact times'),/A after 3, B after 2.*B sooner by 1 bar\./i);
});
test('first contact remains absent in cropped evidence',async t=>{
 const p=await pair(t);await p.say('use one bar per path');
 assert.match(await p.say('which one touched first'),/no contact.*path A/i);
});
test('panel switch blocks even a local timing recap',async t=>{
 const p=await pair(t);p.state.activeChart++;assert.match(await p.say('compare first contact times'),/current chart/i);
 assert.equal(p.asked.length,2);
});

test('uncertain first break preserves second break and time limit through duplicate reply',async t=>{
 const p=await report(t,later);
 assert.match(await p.say('compare breaks one or two and three over two bars'),/break 3 for B/i);
 assert.match(await p.say('three'),/different break for A/i);
 await p.short('two');assert.equal(p.asked[1],'compare retests after breaks 2 and 3 over 2 bars');
});
test('explicit reply to missing second path overrides earlier active pair',async t=>{
 const p=await pair(t,later);
 await p.say('compare breaks three and one or two over two bars');
 await p.say('path bee should be one');assert.equal(p.asked.at(-1),'compare retests after breaks 3 and 1 over 2 bars');
});
test('repair and revise horizon together',async t=>{
 const p=await pair(t,later);await p.say('make path a two');
 await p.say('path ay three over one bar');assert.equal(p.asked.at(-1),'compare retests after breaks 3 and 2 over 1 bars');
});

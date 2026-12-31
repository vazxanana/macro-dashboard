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
test('spoken crossover and local exact close',async t=>{
 const p=await preview(t);assert.match(await p.say('take me to the first spread cross over'),/Crossing 1 of 2.*down/i);
 assert.match(await p.say('what was the close'),/12/);assert.equal(p.asked.length,2);
});
test('short next and previous across a miss',async t=>{
 const p=await preview(t);await p.say('first crossing');assert.match(await p.short('next'),/Crossing 2/);
 await p.say('next');assert.match(await p.say('previous'),/Crossing 1/);
});
test('ordinal clarification keeps an ambiguous number local',async t=>{
 const p=await preview(t);await p.say('crossing one or two');assert.equal(p.asked.length,1);
 assert.match(await p.short('two'),/Crossing 2/);
});
test('change crossing by ordinal',async t=>{
 const p=await preview(t);await p.say('first crossing');await p.say('no I meant two');assert.equal(p.asked.at(-1),'show spread crossing 2');
});
test('directional filter readback and reset',async t=>{
 const p=await preview(t);await p.say('only down over the last four candles');assert.match(await p.say('what filter'),/down, last 4/);
 assert.match(await p.say('clear filters'),/Crossing 2 of 2/);
});
test('empty filter cannot invent an event',async t=>{
 const p=await preview(t);assert.match(await p.say('only down over last two bars'),/0 matching/);
});
test('around shows completed closes in order',async t=>{
 const p=await preview(t);await p.say('latest crossing');assert.match(await p.say('one bar around it'),/close 10.*close 12.*close 14/i);
});
test('unavailable future context preserves selection',async t=>{
 const p=await preview(t);await p.say('latest crossing');await p.say('two bars after it');assert.match(await p.say('which crossing'),/Crossing 2/);
});
test('alternative source preserves actual selection and reads ties locally',async t=>{
 const p=await preview(t);await p.say('first crossing');assert.match(await p.say('what if we used open'),/close vs open.*5 tied/i);
 assert.match(await p.say('how many ties'),/5 tied/);assert.match(await p.say('which crossings changed'),/only original 2/i);
 assert.match(await p.say('did this one match'),/no matching alternative/i);assert.equal(p.asked.length,3);
 assert.match(await p.say('selected crossing'),/Crossing 1/);
});
test('hypothetical period clarification cannot edit the original',async t=>{
 const p=await preview(t);await p.say('compare with four');await p.short('slow');
 assert.equal(p.asked.at(-1),'compare spread with slow 4');assert.match(await p.say('which periods'),/slow SMA 3/i);
});
test('correction retains hypothetical field and window',async t=>{
 const p=await preview(t);await p.say('compare with slow four over the last two bars');await p.say('no I meant five');
 assert.equal(p.asked.at(-1),'compare spread with slow 5 over last 2 bars');
});
test('source correction remains a comparison',async t=>{
 const p=await preview(t);await p.say('compare with open');await p.say('actually typical price');
 assert.equal(p.asked.at(-1),'compare spread with typical price');
});
test('interruption replaces original answer without stale playback',async t=>{
 const p=await preview(t);await p.say('first crossing',true);await p.say('wait I meant second crossing');
 const log=p.heard.slice();p.late();assert.deepEqual(p.heard,log);assert.match(log.join(' '),/Crossing 2/);
});
test('invalid count does not reset history',async t=>{
 const p=await preview(t);await p.say('first crossing');await p.say('six bars before it');assert.equal(p.asked.length,2);
});
test('changed panel invalidates local evidence',async t=>{
 const p=await preview(t);await p.say('first crossing');p.state.activeChart++;assert.match(await p.say('which crossing'),/current chart/i);
});
for(const q of ['next then approve drawing','mark spread signal crossings','compare with open and delete','crossing [noise]'])test('no dispatch for '+q,async t=>{
 const p=await preview(t);await p.say('first crossing');await p.say(q);assert.equal(p.asked.length,2);
});
test('rejected comparison correction stays hypothetical',async t=>{
 const p=await preview(t);await p.say('compare with slow two');await p.say('slow four');
 assert.equal(p.asked.at(-1),'compare spread with slow 4');
});
test('revised sample clears local evidence after engine rejection',async t=>{
 const p=await preview(t);await p.say('first crossing');p.bars.at(-2).close=13;
 assert.match(await p.say('next'),/sample changed/i);assert.match(await p.say('when was it'),/choose a crossing/i);
 assert.match(await p.say('refresh it'),/SMA 2 minus/i);
});
test('intervening ties stay separate from crossing counts',async t=>{
 const p=await session(t);p.bars.splice(6,3);p.bars[4].close=10;p.bars[5].close=10;
 await p.say(initial);await p.say('first crossing');assert.match(await p.say('how many ties'),/ties 1/i);
});
test('compare a spoken composite without changing price source',async t=>{
 const p=await preview(t);await p.say('compare with h l c three');
 assert.match(await p.say('what did you compare'),/close vs hlc3/i);
 assert.match(await p.say('which periods'),/on close/i);
});

test('voice explains selected crossing from its own candles without a new request',async t=>{
 const p=await preview(t);await p.say('first crossing');
 assert.match(await p.say('why did it cross'),/from above to below the signal.*histogram.*price units/i);
 assert.match(await p.say('what was the fast average'),/fast 13/);
 assert.match(await p.say('what was the close before it'),/14/);
 assert.match(await p.say('what was the spread at the crossing'),/0.3333333333 price units/);
 assert.match(await p.say('what was the signal'),/0.6666666667 price units/);
 assert.equal(p.asked.length,2);
});
test('crossing explanation tracks the cursor and clears on empty filters',async t=>{
 const p=await preview(t);await p.say('first crossing');await p.say('next');
 assert.match(await p.say('why did it cross'),/from below to above/);
 await p.say('only down over last two bars');assert.match(await p.say('what was the signal'),/choose a crossing/i);
});

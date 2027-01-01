import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {runInNewContext} from 'node:vm';
import {historyPage} from './helpers/setupHistory55.mjs';
import {talk35} from './helpers/talk.mjs';
import tasks from '../assets/pet-tasks.js';

const src=readFileSync(new URL('../assets/global-companion.js',import.meta.url),'utf8');
const routeStart=src.indexOf('  const routeStatus=single==='),routeEnd=src.indexOf('  const spokenLead=',routeStart);
assert.ok(routeStart>=0&&routeEnd>routeStart,'Missing routing decision');
const route=src.slice(routeStart,routeEnd);
const handoff=runInNewContext('(steps,done,reply=done.text,before="")=>{const single=!before&&steps.length===1?steps[0].do:null;'+route+'return routeStatus;}',{window:{AureumPetTasks:tasks}});
async function session(t,filter=r=>r){
 const p=historyPage(),heard=[],routes=[];
 let now=1000,freeze=false,late;
 const s=await talk35(false,{speechChart:()=>p.state,chartState:()=>p.state,frameSize:320,
 setup(w){w.AureumPetTasks=tasks;w.Date=class extends Date{static now(){return now;}};},
 receipt:async q=>{
  now+=80;const plan=tasks.setupReviewTurn(q,p.env)||tasks.planContext(q,p.env)||tasks.plan(q);
  const kind=plan?.[0]?.kind;routes.push(kind);
  return plan?.length===1&&['timedWickTurn','approve'].includes(kind)?filter(handoff(plan,await tasks.run(plan,p.env)),plan):{ok:false,text:'Wrong route.'};
 },player:{quiet(){},aloud(text,done){now+=40;heard.push(text);if(freeze){late=done;freeze=false;}else done(true);return true;}}});
 t.after(()=>{s.live.dispose();for(const k of routes)assert.ok(['timedWickTurn','approve'].includes(k),k);});
 return {...p,...s,heard,routes,clock:()=>now,late:()=>late(true),expire(){now+=30000;p.setNow(now);},async say(q,hold=false){
  heard.length=0;freeze=hold;await s.voice(q);return heard.join(' ');
 }};
}

const cmd='mark highs and lows supply and demand and fib for the last 20 completed candles',confirm='confirm confluence watch',inspect='inspect confluence watch',watch='watch range confluence';
function append(p,close){const b=p.bars.at(-1);Object.assign(b,{open:close,close,high:close+.5,low:close-.5});p.bars.push({...b,time:b.time+3600});}
async function drawn(t,filter){
 const p=await session(t,filter);
 p.run=q=>tasks.run(tasks.planContext(q,p.env)||tasks.plan(q),p.env);
 for(const q of [cmd,'approve drawing'])assert.ok((await p.run(q)).ok);
 return p;
}
async function live(t,prices=[13,11,7,10,14]){
 const p=await drawn(t);
 assert.match(await p.say(watch),/Watch preview/);assert.match(await p.say(confirm),/Watching confluence.*visible chart while idle.*No background notifications/);
 for(const price of prices)append(p,price);
 return p;
}
test('spoken split words and exact percentage isolate supply',async t=>{
 const p=await drawn(t);
 const r=await p.say('watch some ply fib con flew ence at seventy eight point six percent');
 assert.match(r,/Watch preview.*supply 12 to 15.*78.6% at 12.86.*Wicks alone/);assert.doesNotMatch(r,/demand 5/);
 assert.equal((await p.run(inspect)).ok,false);
});
test('select a numbered approved range and retain it through confirmation',async t=>{
 const p=await drawn(t);assert.match(await p.say('monitor de mand con fluence at twenty three point six percent on range one'),/preview on range 1.*demand 5 to 8/);
 assert.match(await p.say(confirm),/Watching/);assert.equal(p.asked.at(-1),confirm+' on range 1');
});
test('ambiguous percentages and commands cannot dispatch',async t=>{
 const p=await drawn(t);for(const q of ['watch confluence at twenty three or fifty percent','watch confluence at 23,6 percent','watch confluence at 23.6','watch confluence and confirm confluence watch',confirm,watch+'?'])await p.say(q);
 assert.deepEqual(p.asked,[]);
});
test('separate readback before confirmation, questions do not activate',async t=>{
 const p=await drawn(t);const r=await p.say(watch);
 for(const q of ['yes',confirm+'?',confirm+' and buy',confirm])await p.say(q);
 assert.equal(p.asked.length,1);assert.equal(await p.say('repeat watch'),r);assert.match(await p.say(confirm),/Watching/);
});
test('interruption cannot confirm from late playback',async t=>{
 const p=await drawn(t);await p.say(watch,true);await p.say('stop');p.late();await p.say(confirm);
 assert.equal(p.asked.length,1);assert.match(await p.say('read it back'),/Watch preview/);assert.match(await p.say(confirm),/Watching/);
});
test('cancel after interruption leaves no proposal or ghost activation',async t=>{
 const p=await drawn(t);await p.say(watch,true);await p.say('stop');assert.match(await p.say('cancel watch preview'),/Cancelled/);p.late();await p.say(confirm);
 assert.equal((await p.run(confirm)).ok,false);append(p,13);assert.equal(tasks.pollZoneWatch(p.env),'');assert.equal(p.layers.length,1);
});
test('watch scope and price crossings in inspection',async t=>{
 const p=await live(t);assert.match(await p.say('inspect watch'),/Watching.*supply 12 to 15.*78.6% at 12.86.*demand 5 to 8/);
});
test('pause blocks notices and resume reports missed closes',async t=>{
 const p=await live(t,[]);assert.match(await p.say('pause watch'),/Paused/);append(p,7);assert.equal(tasks.pollZoneWatch(p.env),'');
 assert.match(await p.say('resume watch'),/23.6% at 7.36/);assert.equal(tasks.pollZoneWatch(p.env),'');
});
test('list and select numbered event',async t=>{
 const p=await live(t);assert.match(await p.say('list events'),/3 events.*Event 2.*08:13:20 UTC/);
 assert.match(await p.say('show event number two'),/08:13:20 UTC.*demand/);
});
test('filtered signal navigation retains selection at boundary',async t=>{
 const p=await live(t);assert.match(await p.say('explain first some ply signal'),/06:13:20 UTC.*supply/);
 assert.match(await p.say('next one'),/10:13:20 UTC.*supply/);assert.match(await p.say('next event'),/Selection unchanged/);
 assert.match(await p.say('previous signal'),/06:13:20 UTC/);
});
test('focused prior close and candle evidence',async t=>{
 const p=await live(t);await p.say('first event');const r=await p.say('what was the previous close?');assert.match(r,/Previous close 10 at .*05:13:20 UTC/);assert.doesNotMatch(r,/Event open/);
 assert.match(await p.say('read candle'),/Event open 13, high 13.5, low 12.5, close 13/);
});
test('price jump cannot become a touch claim',async t=>{
 const p=await live(t,[14]);await p.say('first signal');assert.match(await p.say('did it touch?'),/outside the candle range.*no touch inferred/);
});
test('navigate invalidations separately from signals',async t=>{
 const p=await live(t,[13,16,14]);assert.match(await p.say('latest invalidation'),/invalidated by close 16 beyond 15/);assert.match(await p.say('latest signal'),/06:13:20 UTC/);
});
test('since summary and spoken horizon',async t=>{
 const p=await live(t);await p.say('first event');assert.match(await p.say('what happened since then?'),/4 later completed bars.*change 1/);
 assert.match(await p.say('what happened after that over two bars?'),/2 later completed bars/);
});
test('stop retains the drawing and suppresses future notifications',async t=>{
 const p=await live(t,[]);assert.match(await p.say('stop confluence watch'),/Stopped.*Drawing retained/);
 append(p,13);assert.equal(tasks.pollZoneWatch(p.env),'');assert.equal(p.layers.length,1);
});
test('panel and time invalidate spoken confirmation',async t=>{
 for(const change of [p=>p.state.activeChart++,p=>p.expire()]){
  const p=await drawn(t);await p.say(watch);change(p);await p.say(confirm);assert.equal(p.asked.length,1);
 }
});
test('a later close invalidates the proposal at source',async t=>{
 const p=await drawn(t);await p.say(watch);append(p,13);assert.match(await p.say(confirm),/candles changed/);assert.equal((await p.run(inspect)).ok,false);
});
test('unverified host receipt never enables confirmation',async t=>{
 const p=await drawn(t,r=>({text:r.text}));await p.say(watch);await p.say(confirm);assert.equal(p.asked.length,1);
});

test('negated stop and pause do not change a running watch',async t=>{
 const p=await live(t,[]);await p.say('no, stop confluence watch');await p.say('wait, pause watch');assert.equal(p.asked.length,2);
 assert.match((await p.run(inspect)).text,/Watching/);
});
test('a different topic leaves short event references behind',async t=>{
 const p=await live(t);await p.say('first event');assert.match(await p.say('explain candle wick'),/wick shows/);
 assert.equal(p.asked.length,3);
});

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
 setup(w){w.Date=class extends Date{static now(){return now;}};},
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
const approve='approve drawing',plan='box the last twen ty closed candles with a fib';
async function staged(t,q=plan,hold=false){
 const p=await session(t);assert.match(await p.say(q,hold),/Preview only.*Box and Fibonacci.*20 closed bars/);assert.equal(p.layers.length,0);return p;
}
test('accented count and concise single approval',async t=>{
 const p=await staged(t);assert.match(p.heard[0],/high to low.*Falling.*at 5.*at 15/);
 assert.match(await p.say(approve),/^Box and Fibonacci added together. One undo removes both./);assert.equal(p.layers.length,1);
 p.paint();assert.deepEqual(p.ops.find(o=>o[0]==='rect'),['rect',180,85,19,10]);
});
test('reverse phrase order',async t=>{
 const p=await staged(t,'draw a Fibonacci retracement over the last twenty completed candles and box them');assert.match(p.heard[0],/high to low/);
});
test('paired nouns with explicit direction',async t=>{
 const p=await staged(t,'preview a fib and a box for the last twenty bars from low to high');assert.match(p.heard[0],/Rising swing/);
 assert.match(await p.say('why that direction?'),/high came first.*against/);assert.equal(p.asked.length,1);
});
test('between is chronological regardless of noun order',async t=>{
 const p=await staged(t,'box the last twenty bars and draw a Fibonacci retracement between their low and high');
 assert.match(await p.say('which came first?'),/high came first.*follows/);
});
test('ambiguous count then one clean repair preserves orientation',async t=>{
 const p=await session(t);assert.match(await p.say('box the last twenty or thirty candles with a fib from low to high'),/How many/);
 assert.equal(p.asked.length,0);assert.match(await p.say('twenty'),/20 closed bars.*Rising/);
});
test('intrabar order unknown then choose alternate low',async t=>{
 const p=await session(t);p.bars[182].low=5;assert.match(await p.say(plan),/Order is unknown.*last low/);
 await p.say(approve);assert.equal(p.layers.length,0);assert.match(await p.say('the last low'),/last of 2 equal lows/);
});
test('unique coincident extrema require new count',async t=>{
 const p=await session(t);p.bars[182].low=4;assert.match(await p.say(plan),/Resize the box/);
 assert.match(await p.say('use the last six teen candles'),/16 closed bars/);
});
test('latest high changes chronology',async t=>{
 const p=await session(t);p.bars[194].high=15;assert.match(await p.say(plan),/first of 2 equal highs/);
 assert.match(await p.say('choose the latest high'),/low to high.*last of 2 equal highs/);assert.match(await p.say('which ties?'),/last of 2 equal highs/);
});
test('reverse and return to time order',async t=>{
 const p=await staged(t);assert.match(await p.say('flip the retracement'),/Rising/);assert.match(await p.say('go back to time order'),/Falling/);
});
test('resize with custom percentages',async t=>{
 const p=await staged(t);await p.say('set levels to twenty five and seventy five');
 assert.match(await p.say('change the window to sixteen candles'),/16 closed bars.*25%, 75%/);
});
test('undo shift and redo',async t=>{
 const p=await staged(t);await p.say('shift box one candle earlier');assert.match(await p.say('what times?'),/09:13:20/);
 await p.say('undo box edit');assert.match(await p.say('what times?'),/10:13:20/);await p.say('redo box edit');assert.match(await p.say('what times?'),/09:13:20/);
});
test('box and extrema questions use separate windows',async t=>{
 const p=await staged(t);assert.match(await p.say('box edge touches?'),/Ceiling 15.*Floor 5/);
 assert.match(await p.say('history at fifty percent'),/4 candles inside/);assert.match(await p.say('slope'),/Falling/);
 assert.match(await p.say('what spans the box?'),/levels span the whole box/);
});
test('interruption and fresh replay',async t=>{
 const p=await staged(t,plan,true);await p.say('why that direction?');p.late();await p.say(approve);assert.equal(p.layers.length,0);
 assert.match(await p.say('read both back'),/Box and Fibonacci/);await p.say(approve);assert.equal(p.layers.length,1);
});
test('interrupt and correct direction',async t=>{
 const p=await staged(t,plan,true);assert.match(await p.say('wait from low to high'),/Rising/);p.late();await p.say(approve);assert.equal(p.layers.length,1);
});
test('cancel together',async t=>{
 const p=await staged(t);await p.say('discard the box and fib');assert.equal((await p.ask(approve)).ok,false);
});
for(const q of ['approve drawing?','yes','approve both','flip then approve drawing','buy it','choose the first high or low'])test('reject '+q,async t=>{
 const p=await staged(t);await p.say(q);await p.say(approve);assert.equal(p.layers.length,0);assert.equal(p.asked.length,1);
});
test('host mismatch cannot arm',async t=>{
 const p=await session(t,(r,steps)=>handoff(steps,r,'changed')??{text:r.text});await p.say(plan);await p.say(approve);assert.equal(p.layers.length,0);
});
test('late completion after stop cannot bypass combined readback',async t=>{
 const p=await staged(t,plan,true);await p.say('stop');p.late();await p.say(approve);assert.equal(p.asked.length,1);
 await p.say('review the combined preview');await p.say(approve);assert.equal(p.layers.length,1);
});
test('invalid price receipt fails closed',async t=>{
 const p=await session(t,r=>({...r,text:r.text.replace('0% = 5,','0% = 6,')}));await p.say(plan);await p.say(approve);assert.equal(p.asked.length,1);assert.equal(p.layers.length,0);
});
test('direction question does not move anchor positions',async t=>{
 const p=await staged(t);await p.say('reverse the direction');await p.say('why that direction?');await p.say(approve);
 p.paint();assert.deepEqual(p.ops.find(o=>o[0]==='moveTo'),['moveTo',182,85]);assert.deepEqual(p.ops.find(o=>o[0]==='lineTo'),['lineTo',185,95]);
});
for(const q of ['box the last twenty bars with a fib and approve drawing','box the last twenty candles with a fib?','box the last twenty candles with a fib from low to low','box the last twenty candles and buy with a fib'])test('no staging '+q,async t=>{
 const p=await session(t);await p.say(q);assert.equal(p.asked.length,0);assert.equal(p.layers.length,0);
});
for(const change of ['panel','time','bars'])test('reject stale '+change,async t=>{
 const p=await staged(t);if(change==='time')p.expire();if(change==='panel')p.state.activeChart++;if(change==='bars')p.bars[180].low--;
 await p.say(approve);assert.equal(p.layers.length,0);
});
test('explain extrema rather than using the first and last box candle',async t=>{
 const p=await staged(t);assert.match(await p.say('which wicks?'),/highest and lowest.*whole box/);assert.match(await p.say('read the extremes'),/high 15.*20 seconds past 12 13 P M U T C.*low 5.*20 seconds past 3 13 P M U T C/);assert.equal(p.asked.length,1);
});

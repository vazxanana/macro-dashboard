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
const approve='approve drawing',line='draw a trend line from high at 2023-11-22 12:13:20 to low at 15:13:20 UTC';
const convert='turn this wick line into a Fibonacci retracement';
const custom=convert+' with seventy five percent, twenty five percent and fifty percent';
async function staged(t,q=convert,hold=false){
 const p=await session(t);assert.match(await p.say(line),/Trend line/);
 assert.match(await p.say(q,hold),/Preview only.*Fibonacci.*Falling swing.*Zero percent at 5.*percent at 15/);assert.equal(p.layers.length,0);return p;
}
const summary='history at fifty percent';
async function focus(t,question=summary,hold=false){
 const p=await staged(t);const a=await p.say(question,hold);assert.match(a,/50 percent is 10.*candles (inside|after)/);return p;
}
for(const [q,re] of [
 ['how many touches?',/4 touches.*2 body contacts and 2 wick only/],
 ['how many crossings?',/1 closing cross.*down from 11 to 9.*1 equal close in between/],
 ['up crossings',/0 up closing crosses/],
 ['down crossings',/1 down closing cross/],
 ['week touches',/2 wick-only touches.*15:13:20 UTC/],
 ['body touches',/2 body touches.*14:13:20 UTC/],
 ['when did price first touch that level?',/First at .*12:13:20 UTC/],
 ['last touch',/Latest at .*15:13:20 UTC/],
 ['visits',/1 run.*4 candles through sample end/],
 ['nearest close',/nearest close 10, on level.*13:13:20 UTC/],
 ['farthest close',/Earliest of 3 tied closes.*farthest close 11, 1 price unit above/],
 ['how far was the last close from that level?',/last close 9, 1 price unit below/]
])test('level and scope retained for '+q,async t=>{
 const p=await focus(t);const a=await p.say(q);assert.match(a,/^50 percent is 10.*4 candles inside the drawing/);assert.match(a,re);
 assert.doesNotMatch(a,/open |panel |approve/i);assert.equal(p.layers.length,0);assert.match(p.asked.at(-1),/at that level/);
});
test('post-anchor shift carries through nearest close and returns inside',async t=>{
 const p=await focus(t);p.bars.at(-1).close=999;
 assert.match(await p.say('up crossings after the second anchor'),/14 candles after.*1 up closing cross.*17:13:20 UTC/);
 assert.match(await p.say('nearest close'),/14 candles after.*Earliest of 13 tied closes/);
 assert.match(await p.say('inside the drawing'),/4 candles inside.*nearest close 10/);
});
test('spoken trailing count retained for next action',async t=>{
 const p=await focus(t,'history at fifty percent over the last two completed bars');assert.match(await p.say('latest crossing'),/2 candles inside.*0 closing crosses/);
});
test('change ratio while retaining metric and scope',async t=>{
 const p=await focus(t);await p.say('body touches after the end over last three bars');assert.match(await p.say('what about sixty one point eight percent?'),/61.8 percent is 11.18.*3 candles after.*0 body touches/);
});
test('no level selected prompts for one',async t=>{
 const p=await staged(t);assert.match(await p.say('wick touches'),/Which Fibonacci percentage/);assert.equal(p.asked.length,2);
});
test('gap without touch is called out',async t=>{
 const p=await session(t);Object.assign(p.bars[183],{low:7,high:9,open:8,close:9});await p.say(line);await p.say(convert);
 assert.match(await p.say('gaps at fifty percent'),/1 gap without a touch/);
});
test('interrupt history with more specific metric',async t=>{
 const p=await focus(t,summary,true);assert.match(await p.say('wait I meant wick touches'),/2 wick-only touches/);p.late();await p.say(approve);assert.equal(p.layers.length,0);
 await p.say('read it back');await p.say(approve);assert.equal(p.layers.length,1);
});
test('post-anchor history revised requires explicit percentage',async t=>{
 const p=await staged(t);await p.say(approve);await p.say('history at fifty percent after the end');p.bars[190].high++;
 assert.doesNotMatch(await p.say('nearest close'),/nearest close 10/);
 assert.match(await p.say('nearest close'),/Which Fibonacci percentage/);
 assert.match(await p.say('nearest close at fifty percent after the end'),/14 candles after/);
});
test('approved level history uses real page handoff',async t=>{
 const p=await staged(t);await p.say(approve);await p.say('inspect fib fifty percent');
 assert.match(await p.say('did it cross there?'),/1 closing cross/);assert.equal(p.layers.length,1);
});
test('wrong ratio from changed engine topic disarms old approval',async t=>{
 const p=await focus(t);await p.ask('show wick fib 61.8% history');
 assert.match(await p.say('nearest close'),/sample changed/);await p.say(approve);assert.equal(p.layers.length,0);
});
test('changed reply without routeStatus cannot supply history',async t=>{
 const p=await session(t,(r,steps)=>r.text.includes('touches across')?handoff(steps,r,'changed')??{text:'No verified history.'}:r);
 await p.say(line);await p.say(convert);assert.doesNotMatch(await p.say(summary),/50 percent is 10/);await p.say(approve);assert.equal(p.layers.length,0);
});
for(const q of ['crossings at fifty or sixty percent','touches over last two or three bars','body touches then approve drawing','nearest close and sell','approve drawing?'])test('no action '+q,async t=>{
 const p=await focus(t);const n=p.asked.length;await p.say(q);await p.say(approve);assert.equal(p.asked.length,n);assert.equal(p.layers.length,0);
});

test('touch or cross asks for both measures separately',async t=>{
 const p=await staged(t);assert.match(await p.say('did it touch or cross fifty percent?'),/4 touches.*1 visit.*1 down closing crosses.*1 close on level/);
});
test('drift in tail count clears the remembered level',async t=>{
 const p=await focus(t);await p.ask('show wick fib 50% history over last 2 bars');assert.match(await p.say('nearest close'),/sample changed/);
});
test('post-anchor changes invalidate a live preview until restarted',async t=>{
 const p=await focus(t,'history at fifty percent after the end');p.bars[190].high++;
 assert.doesNotMatch(await p.say('nearest close at fifty percent after the end'),/14 candles after/);await p.say(approve);assert.equal(p.layers.length,0);
});
test('same question for a different phase uses the selected metric',async t=>{
 const p=await focus(t);await p.say('wick touches');assert.match(await p.say('and after the end?'),/14 candles after.*wick-only touches/);
});
test('no forming candle when last anchor is latest closed candle',async t=>{
 const p=await staged(t);await p.say('move end to low at 2023-11-23 05:13:20');assert.match(await p.say('history at fifty percent after the end'),/No completed candles/i);
});

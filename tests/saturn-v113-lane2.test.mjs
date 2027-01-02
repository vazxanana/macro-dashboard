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
test('custom list sorted with outer anchors then one layer',async t=>{
 const p=await staged(t,custom);assert.match(p.heard[0],/25%, 50%, 75%/);assert.match(await p.say(approve),/retracement added/);
 assert.equal(p.layers.length,1);p.cx.series.priceToCoordinate=v=>500-v*20;p.paint();assert.equal(p.ops.filter(o=>o[0]==='fillText').length,5);
});
test('accent and split decimal',async t=>{
 const p=await staged(t,'preview a fib on a chi on this week line with thirty eight point two and sixty one dot eight per cent');assert.match(p.heard[0],/38.2%, 61.8%/);
});
test('reverse retracement and keep original slope',async t=>{
 const p=await staged(t);assert.match(await p.say('reverse it'),/Rising swing.*at 15/);assert.match(await p.say('slope'),/Falling/);
});
test('absolute direction is idempotent',async t=>{
 const p=await staged(t);for(const q of ['make it low to high','low to high'])assert.match(await p.say(q),/Rising swing/);assert.match(await p.say('high to low'),/Falling swing/);
});
test('add custom tenths and drop one',async t=>{
 const p=await staged(t,custom);assert.match(await p.say('add fib levels thirty three point three and sixty six point seven'),/25%, 33.3%, 50%, 66.7%, 75%/);
 assert.match(await p.say('drop level fifty'),/33.3%, 66.7%/);
});
test('replace set and restore default levels without flipping',async t=>{
 const p=await staged(t);await p.say('flip the fib');assert.match(await p.say('set levels to twenty and eighty'),/Rising swing.*20%, 80%/);
 assert.match(await p.say('restore default levels'),/Rising swing.*23.6%/);
});
test('undo and redo conversion then back to plain line',async t=>{
 const p=await staged(t,custom);assert.match(await p.say('undo fib edit'),/Trend line/);assert.match(await p.say('redo fib edit'),/25%, 50%, 75%/);assert.match(await p.say('back to the line'),/Trend line/);
});
test('move the endpoint and recalculate custom levels',async t=>{
 const p=await staged(t,custom);assert.match(await p.say('move end to low at 17:13:20'),/Zero percent at 9.*25%/);assert.match(await p.say('inspect level twenty five'),/25 percent is 10.5/);
});
test('short level answer and close relation',async t=>{
 const p=await staged(t);const a=await p.say('what about sixty one point eight percent?');assert.match(a,/61.8 percent is 11.18.*close 9 is 2.18 price units below/);assert.doesNotMatch(a,/panel|UTC|23.6/);
});
test('direction, dates and level list separately',async t=>{
 const p=await staged(t);assert.match(await p.say('which direction?'),/^Falling swing/);assert.match(await p.say('show fib anchors'),/Zero percent at .*15:13:20 UTC/);assert.match(await p.say('read the levels'),/^Interior levels, 23.6%/);
});
test('approved level question followed by history',async t=>{
 const p=await staged(t);await p.say(approve);assert.match(await p.say('inspect fib fifty percent'),/50 percent is 10/);assert.match(await p.say('what happened there?'),/4 touches.*1 visit.*1 down/);
 assert.match(p.asked.at(-1),/^approved wick drawing show wick fib 50% history/);
});
test('interrupt preview with question then recheck before approval',async t=>{
 const p=await staged(t,custom,true);await p.say('which direction?');p.late();await p.say(approve);assert.equal(p.layers.length,0);
 await p.say('read it back');await p.say(approve);assert.equal(p.layers.length,1);
});
test('interrupt and correct without stale callback',async t=>{
 const p=await staged(t,custom,true);assert.match(await p.say('wait reverse the fib'),/Rising swing/);p.late();await p.say(approve);assert.equal(p.layers.length,1);
});
test('cancel fib preview retires engine approval',async t=>{
 const p=await staged(t);await p.say('cancel fib preview');assert.equal((await p.ask(approve)).ok,false);
});
for(const q of ['add level six eighteen','add level 61,8','set levels to 12.34','use levels zero and one hundred','add level twenty or thirty','use levels 50 and fifty','reverse fib and approve drawing','approve drawing?','approve drawing [noise]'])test('no dispatch '+q,async t=>{
 const p=await staged(t);await p.say(q);await p.say(approve);assert.equal(p.asked.length,2);assert.equal(p.layers.length,0);
});

for(const kind of ['combined','mismatched','prefaced','bad anchor'])test('host guard '+kind,async t=>{
 const p=await session(t,(r,steps)=>{
  if(!r.text.includes('Fibonacci'))return r;
  if(kind==='bad anchor')return {...r,text:r.text.replace('0% = 5,','0% = 6,')};
  const status=kind==='combined'?handoff([...steps,...steps],r):kind==='mismatched'?handoff(steps,r,'changed'):handoff(steps,r,r.text,'extra');
  assert.equal(status,null);return status??{text:r.text};
 });
 await p.say(line);await p.say(convert);await p.say(approve);assert.equal(p.asked.length,2);assert.equal(p.layers.length,0);
});
test('question after approval supports bare spoken cardinal',async t=>{
 const p=await staged(t);await p.say(approve);assert.match(await p.say('what about fifty?'),/50 percent is 10/);
});
test('no decimal comma guess even with space',async t=>{
 const p=await staged(t);await p.say('set levels to 61, 8');assert.equal(p.asked.length,2);
});
test('duplicate refusal blocks old draft until rereviewed',async t=>{
 const p=await staged(t);await p.say('add level fifty');await p.say(approve);assert.equal(p.layers.length,0);
 await p.say('read it back');await p.say(approve);assert.equal(p.layers.length,1);
});
test('stale candle prevents edits and approval',async t=>{
 const p=await staged(t);p.bars[185].low--;await p.say('flip the fib');await p.say(approve);assert.equal(p.layers.length,0);
});
test('a box cannot be converted as a line',async t=>{
 const p=await session(t);await p.say('draw a box from eighteen bars ago to thirteen bars ago');assert.match(await p.say(convert),/timed wick line/);assert.equal(p.asked.length,1);
});

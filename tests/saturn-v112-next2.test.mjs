import {test} from 'node:test';
import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
import {historyPage} from './helpers/setupHistory55.mjs';
import {talk35} from './helpers/talk.mjs';
const tasks=createRequire(import.meta.url)('../assets/pet-tasks.js');
async function session(t,transform=r=>r){
 const p=historyPage(),heard=[],routes=[];
 let now=1000,freeze=false,late;
 const s=await talk35(false,{speechChart:()=>p.state,chartState:()=>p.state,frameSize:320,
 setup(w){w.Date=class extends Date{static now(){return now;}};},
 receipt:async q=>{
  now+=80;const plan=tasks.setupReviewTurn(q,p.env)||tasks.planContext(q,p.env)||tasks.plan(q);
  const kind=plan?.[0]?.kind;routes.push(kind);
  return plan?.length===1&&['timedWickTurn','approve'].includes(kind)?transform(await tasks.run(plan,p.env)):{ok:false,text:'Wrong route.'};
 },player:{quiet(){},aloud(text,done){now+=40;heard.push(text);if(freeze){late=done;freeze=false;}else done(true);return true;}}});
 t.after(()=>{s.live.dispose();for(const k of routes)assert.ok(['timedWickTurn','approve'].includes(k),k);});
 return {...p,...s,heard,routes,clock:()=>now,late:()=>late(true),expire(){now+=30000;p.setNow(now);},async say(q,hold=false){
  heard.length=0;freeze=hold;await s.voice(q);return heard.join(' ');
 }};
}
const approve='approve drawing',box='preview a week box from eight teen candles a go to thir teen candles ago';
const line='connect highs from 2023-11-22 at twelve thirteen twenty to fifteen thirteen twenty u t c';
async function preview(t,q=box,hold=false){
 const p=await session(t);assert.match(await p.say(q,hold),/Preview only.*panel 1/);assert.equal(p.layers.length,0);
 p.opsFor=k=>{p.ops.length=0;p.paint();return p.ops.filter(o=>o[0]===k);};return p;
}
const diagonal='draw a trend line from high at 2023-11-22 12:13:20 to low at 15:13:20 UTC';
for(const [q,re] of [
 ['how steep is it?',/^Falling, about -3.3333 price units per bar/],
 ['and per hour?',/per hour/],
 ['mid point?',/midpoint 10.*between candle opens/i],
 ['how long is it?',/3 intervals, 3 hours.*-10 price units/],
 ['closest close?',/Nearest.*candle 3.*0.666666666667/],
 ['furthest?',/Farthest.*candle 2/],
 ['any crossings?',/1 close-side change.*Latest up.*candle 2 to candle 3/],
 ['any touches?',/Excluding anchors.*2 missed/],
 ['compare both closes',/First close 11, last close 9/],
 ['where does it cross ten?',/Line equals 10 between Candle 2 and Candle 3.*50%/],
 ['distance from price seventeen',/Outside the segment.*distance 2/],
 ['which anchors?',/Trend line, high 15 and low 5/]
])test('short preview '+q,async t=>{
 const p=await preview(t,diagonal);const a=await p.say(q);assert.match(a,re);assert.doesNotMatch(a,/panel|open 10|approve drawing/i);
 assert.match(p.asked.at(-1),/^preview wick drawing /);assert.equal(p.layers.length,0);
});
test('navigate by spoken number then request one field',async t=>{
 const p=await preview(t,diagonal);assert.match(await p.say('candle two'),/^Candle 2, close 10/);
 assert.equal(await p.say('just the high'),'Candle 2, high 11.');assert.match(await p.say('next one'),/^Candle 3/);
 assert.equal(await p.say('contact'),'Candle 3, no contact.');assert.match(await p.say('previous candle'),/^Candle 2/);
});
test('nearest result selects the candle for a follow-up',async t=>{
 const p=await preview(t,diagonal);await p.say('nearest');assert.match(await p.say('line price'),/^Candle 3, line 8.33333333333/);
});
test('UTC inspection can be followed by scalar',async t=>{
 const p=await preview(t,diagonal);assert.match(await p.say('inspect candle at 2023-11-22 thirteen thirteen twenty UTC'),/Candle 2/);
 assert.match(await p.say('and the low'),/^Candle 2, low 9/);
});
test('box measurements and price placement',async t=>{
 const p=await preview(t);assert.match(await p.say('height'),/Height 10/);assert.match(await p.say('compare it to ten point five'),/5.5 above.*4.5 below/);
 assert.match(await p.say('show week contacts'),/Ceiling 15, 1 touch.*Floor 5, 1 touch.*unknown/);
});
test('approved context keeps its own source',async t=>{
 const p=await preview(t,diagonal);await p.say(approve);assert.match(await p.say('slope'),/Falling/);assert.equal(p.asked.at(-1),'approved wick drawing what is the slope');
});
test('choose older approved drawing by voice and retain rank',async t=>{
 const p=await session(t);for(const q of [diagonal,approve,'draw a box from 18 bars ago to 13 bars ago',approve])assert.ok((await p.ask(q)).ok);
 assert.match(await p.say('on approved week drawing one how steep is it?'),/Falling/);assert.match(await p.say('midpoint'),/Segment midpoint/);assert.match(p.asked.at(-1),/^approved wick drawing 1 /);
 assert.match(await p.say('approved wick drawing two midpoint'),/Box midpoint/);
});
test('inspection after interruption cannot arm approval',async t=>{
 const p=await preview(t,diagonal,true);assert.match(await p.say('slope'),/Falling/);p.late();await p.say(approve);assert.equal(p.layers.length,0);
 await p.say('read it back');await p.say(approve);assert.equal(p.layers.length,1);
});
test('completed preview stays valid after one short answer',async t=>{
 const p=await preview(t,diagonal);await p.say('which close was nearest?');await p.say(approve);assert.equal(p.layers.length,1);
});
test('no hidden source switch inside preview',async t=>{
 const p=await preview(t,diagonal);assert.match(await p.say('approved wick drawing one midpoint'),/Finish or cancel/);assert.equal(p.asked.length,1);
});
for(const q of ['slope then approve drawing','where does it cross ten or eleven','candle two or three','approve drawing?','candle [noise] two'])test('reject '+q,async t=>{
 const p=await preview(t,diagonal);await p.say(q);await p.say(approve);assert.equal(p.asked.length,1);assert.equal(p.layers.length,0);
});
for(const change of ['panel','history','time'])test('no stale answer after '+change,async t=>{
 const p=await preview(t,diagonal);await p.say(approve);await p.say('candle two');
 if(change==='time')p.expire();if(change==='panel')p.state.activeChart++;if(change==='history')p.bars[183].high++;
 assert.doesNotMatch(await p.say('just the high'),/Candle 2, high/);
});
test('out of bounds inspection clears cursor and keeps approved drawing rank',async t=>{
 const p=await preview(t,diagonal);await p.say(approve);await p.say('approved wick drawing one last candle');await p.say('next candle');
 assert.match(await p.say('just the high'),/Which candle number/);await p.say('candle two');assert.equal(p.asked.at(-1),'approved wick drawing 1 inspect candle 2');
});
test('expired reference can restart with explicit approved drawing',async t=>{
 const p=await preview(t,diagonal);await p.say(approve);p.expire();assert.match(await p.say('slope'),/expired/);
 assert.match(await p.say('approved wick drawing one slope'),/Falling/);
});
test('changed receipt scope cannot answer a follow-up',async t=>{
 const p=await session(t,r=>({...r,text:r.text.replace('Approved • xau 1h • panel 1','Approved • xau 1h • panel 2')}));
 await p.say(diagonal);await p.say(approve);assert.doesNotMatch(await p.say('slope'),/Falling/);
});

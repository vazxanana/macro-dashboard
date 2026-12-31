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
test('split teens and wick homophone preview then approve exact offsets',async t=>{
 const p=await preview(t);assert.match(p.heard[0],/6 completed bars.*high 15.*low 5/);await p.say(approve);assert.deepEqual(p.opsFor('rect'),[['rect',182,85,5,10]]);
});
test('spoken UTC seconds and separated letters',async t=>{
 const p=await preview(t,line);assert.match(p.heard[0],/12:13:20.*15:13:20.*high 15.*high 10/);
});
test('named date and spoken year',async t=>{
 const p=await preview(t,'draw a wick box from november twenty two twenty twenty three at twelve thirteen twenty to seventeen thirteen twenty UTC');
 assert.match(p.heard[0],/2023-11-22.*6 completed/);
});
test('cross day endpoints',async t=>{
 const p=await preview(t,'connect lows between 2023-11-22 23:13:20 and 2023-11-23 02:13:20 UTC');assert.match(p.heard[0],/4 completed bars/);
});
test('mixed upper and lower wick pronunciations',async t=>{
 const p=await preview(t,'draw a trend line from the upper week at 2023-11-22 12:13:20 UTC to the lower wick at 15:13:20 UTC');
 await p.say(approve);assert.deepEqual(p.opsFor('lineTo'),[['lineTo',185,95]]);
});
test('latest closed excludes forming bar',async t=>{
 const p=await preview(t,'connect lows from fifteen bars ago through the latest closed candle');assert.match(p.heard[0],/15 completed bars.*low 7/);
});
test('hundreds and tens stay one count',async t=>{
 const p=await preview(t,'connect highs from one hundred and twenty five bars ago to twenty five bars ago');assert.match(p.heard[0],/101 completed bars/);
});
test('spoken shift single endpoint',async t=>{
 const p=await preview(t);assert.match(await p.say('move the second anchor three candles earlier'),/3 completed bars.*low 9/);
});
test('whole shift rescans equal highs',async t=>{
 const p=await preview(t);assert.match(await p.say('shift the window one bar later'),/6 completed bars.*first of 5 equal wicks/);
});
test('convert undo and redo',async t=>{
 const p=await preview(t);assert.match(await p.say('connect the lows'),/Trend line.*low 10.*low 9/);
 assert.match(await p.say('undo that edit'),/Wick box/);assert.match(await p.say('redo last edit'),/Trend line/);
});
test('revise one wick and UTC time mid speech',async t=>{
 const p=await preview(t,line,true);assert.match(await p.say('wait change the second anchor to the lower week at seventeen thirteen twenty UTC'),/high 15.*low 9.*17:13:20/);p.late();
 await p.say(approve);assert.deepEqual(p.opsFor('lineTo'),[['lineTo',187,91]]);
});
test('local evidence questions without engine calls',async t=>{
 const p=await preview(t);assert.match(await p.say('which candles?'),/6 completed/);assert.match(await p.say('read the second anchor'),/low 5/);assert.match(await p.say('which wicks?'),/highest and lowest/);assert.equal(p.asked.length,1);
});
test('stop callback and partial recap cannot approve until verified replay',async t=>{
 const p=await preview(t,line,true);await p.say('stop');p.late();await p.say('first anchor');await p.say(approve);assert.equal(p.layers.length,0);
 assert.match(await p.say('read it back'),/Preview only/);await p.say(approve);assert.equal(p.layers.length,1);
});
test('cancel leaves no approval',async t=>{
 const p=await preview(t);await p.say('discard the wick preview');assert.equal((await p.ask(approve)).ok,false);
});
for(const q of ['approve drawing?','approve drawing [noise]','approve drawing then buy','move end two or three bars later','use highs and approve drawing','yes'])test('block '+q,async t=>{
 const p=await preview(t);await p.say(q);await p.say(approve);assert.equal(p.layers.length,0);assert.equal(p.asked.length,1);
});
for(const q of ['draw a box from 2 bars ago to 9 bars ago','connect lows from four or five bars ago to two bars ago','draw a box from 2023-11-22 12:13:20 to 15:13:20','connect highs from 2023-11-22 twelve twenty one to fifteen thirteen twenty UTC'])test('clarify '+q,async t=>{
 const p=await session(t);await p.say(q);assert.equal(p.asked.length,0);assert.equal(p.layers.length,0);
});
for(const change of ['panel','bars','expiry'])test('reject stale '+change,async t=>{
 const p=await preview(t);if(change==='panel')p.state.activeChart++;if(change==='bars')p.bars[185].high++;if(change==='expiry')p.expire();await p.say(approve);assert.equal(p.layers.length,0);
});
test('explicit clock units resolve otherwise ambiguous groupings',async t=>{
 const p=await preview(t,'draw a box from 2023-11-22 twelve hours thirteen minutes and twenty seconds to fifteen hours thirteen minutes and twenty seconds UTC');assert.match(p.heard[0],/4 completed bars/);
});
test('missing exact candle is never rounded',async t=>{
 const p=await session(t);await p.say('connect highs from 2023-11-22 12:13:21 to 15:13:20 UTC');await p.say(approve);
 assert.equal(p.asked.length,1);assert.equal(p.layers.length,0);
});
test('failed edit blocks old preview until explicit recheck',async t=>{
 const p=await preview(t);await p.say('move end twenty candles earlier');await p.say(approve);assert.equal(p.layers.length,0);
 await p.say('read it back');await p.say(approve);assert.equal(p.layers.length,1);
});
test('malformed receipt never arms a hidden drawing',async t=>{
 const p=await session(t,r=>({...r,text:r.text.replace('low 5 at','? at')}));await p.say(box);await p.say(approve);assert.equal(p.asked.length,1);assert.equal(p.layers.length,0);
});

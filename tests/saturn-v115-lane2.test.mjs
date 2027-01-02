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
const overview='what happened after the box?';
const prices=[[10,16,9,11],[11,15,5,10],[10,17,8,16],[16,19,16,18],[17,18,12,15],[10,11,4,10],[10,11,2,3],[4,12,3,9],[10,17,4,10],[10,17,9,16]];
async function setup(t,rows=prices,filter,external=false){
 const p=await session(t,filter);if(external){await p.ask('box the last 20 bars with a fib');await p.ask(approve);}else{await p.say(plan);await p.say(approve);}assert.equal(p.layers.length,1);
 for(const [open,high,low,close] of rows){
  const b=p.bars.at(-1);Object.assign(b,{open,high,low,close});p.bars.push({...b,time:b.time+3600,high:999,close:999});
 }
 return p;
}
async function focus(t,hold=false){
 const p=await setup(t);const a=await p.say(overview,hold);assert.match(a,/Box 5 to 15.*10 later bars.*3 closing breaks across 4 outside closes.*2 failed breaks.*4 wick sweeps/);assert.doesNotMatch(a,/999/);return p;
}
const failure='mark the first failed brake',sweep='pin first upper week sweep';
async function draft(t,q=failure,hold=false){
 const p=await focus(t);assert.match(await p.say(q,hold),/Marker preview/);assert.equal(p.layers.length,1);
 p.labels=()=>{p.ops.length=0;p.paint();return p.ops.filter(o=>o[0]==='fillText').map(o=>o[1])};return p;
}
async function marked(t,q=failure){
 const p=await draft(t,q);assert.match(await p.say(approve),/Annotation added/);assert.equal(p.layers.length,2);return p;
}
test('split failure and return approval',async t=>{
 const p=await draft(t);assert.match(p.heard[0],/Break 16 at .*08:13:20 UTC and Return 15 at .*10:13:20 UTC/);
 await p.say(approve);assert.deepEqual(p.labels(),['Break 16','Return 15']);
});
test('accented upper sweep pins wick high',async t=>{
 const p=await marked(t,sweep);assert.deepEqual(p.labels(),['Sweep 16']);assert.match(await p.say('why a sweep?'),/Open 10 and close 11.*wick passed 15 by 1/);
});
test('mark that retains one-bar failure filter',async t=>{
 const p=await focus(t);await p.say('failed breaks within one candle');assert.match(await p.say('mark that one'),/Break 3.*Return 9/);
});
test('mark just inspected return',async t=>{
 const p=await focus(t);await p.say('latest return');assert.match(await p.say('mark it'),/failed break. Return 9/);
});
test('dual sweep asks before side selection',async t=>{
 const p=await focus(t);assert.match(await p.say('mark latest sweep'),/Upper or lower/);await p.say(approve);assert.equal(p.layers.length,1);
 assert.match(await p.say('lower wick'),/Sweep 4/);
});
test('navigate within sweep filter',async t=>{
 const p=await draft(t,sweep);assert.match(await p.say('next one'),/Sweep 17/);assert.match(await p.say('previous one'),/Sweep 16/);
});
test('pending part selection',async t=>{
 const p=await draft(t);assert.match(await p.say('just the return candle'),/failed break. Return 15/);assert.match(await p.say('both candles'),/Break 16.*Return 15/);
});
for(const [q,re] of [
 ['why did it fail?',/Break close 16.*1 beyond 15.*edge, 15/],
 ['show return wick',/Upper wick 1, lower wick 3/],
 ['break body',/Body 10 to 16, size 6, up/],
 ['how long was it outside?',/2 consecutive outside closes.*7200 seconds/],
 ['how far did it go?',/Largest wick extreme 19.*4 past 15/],
 ['which box?',/Box 5 to 15.*upper boundary 15/],
 ['return depth',/0 inside from 15.*boundary/],
 ['break timestamp',/08:13:20 UTC/],
 ['what did you mark?',/Break 16.*Return 15/]
])test('approved evidence '+q,async t=>{
 const p=await marked(t);const a=await p.say(q);assert.match(a,re);assert.doesNotMatch(a,/panel|approve drawing/);assert.equal(p.layers.length,2);
});
test('edit after approval keeps old layer until new approval',async t=>{
 const p=await marked(t);const old=p.layers[1];assert.match(await p.say('keep only the return'),/Replacement preview.*Return 15/);
 assert.match(await p.say('break body'),/size 6/);assert.equal(p.layers[1],old);await p.say(approve);assert.deepEqual(p.labels(),['Return 15']);assert.equal(p.layers.length,2);
});
test('cancel correction keeps old',async t=>{
 const p=await marked(t);await p.say('return only');await p.say('cancel the edit');assert.deepEqual(p.labels(),['Break 16','Return 15']);assert.equal((await p.ask(approve)).ok,false);
});
test('dual correction switches wick',async t=>{
 const p=await marked(t,'mark latest upper sweep');assert.match(await p.say('both edges'),/order unknown/);await p.say('switch to lower wick');await p.say(approve);assert.deepEqual(p.labels(),['Sweep 4']);
});
test('interrupted selection can be replaced',async t=>{
 const p=await draft(t,failure,true);await p.say('wait I meant return only');p.late();await p.say(approve);assert.deepEqual(p.labels(),['Return 15']);
});
test('stop and late callback require complete replay',async t=>{
 const p=await draft(t,failure,true);await p.say('stop');p.late();await p.say(approve);assert.equal(p.layers.length,1);await p.say('read it back');await p.say(approve);assert.equal(p.layers.length,2);
});
for(const q of ['approve drawing?','yes','return only then approve drawing','mark that and sell','mark [noise] sweep'])test('block '+q,async t=>{
 const p=await draft(t);const n=p.asked.length;await p.say(q);await p.say(approve);assert.equal(p.asked.length,n);assert.equal(p.layers.length,1);
});
test('preview evidence is immediate and local',async t=>{
 const p=await draft(t);const n=p.asked.length;assert.match(await p.say('why there?'),/close beyond 15 by 1.*returned at .*after 2 bars/i);assert.equal(p.asked.length,n);
});
test('UTC return timestamp selects the complete originating episode',async t=>{
 const p=await draft(t,'mark failed break at 2023-11-23 thirteen thirteen twenty UTC');assert.match(p.heard[0],/Break 3.*Return 9/);
});
test('initial cancellation prevents voice approval or playback rearming',async t=>{
 const p=await draft(t);assert.match(await p.say('cancel the annotation preview'),/Voice approval blocked/);await p.say('read it back');await p.say(approve);assert.equal(p.layers.length,1);
});
test('explicit annotation lookup restores topic by number',async t=>{
 const p=await marked(t);p.expire();assert.match(await p.say('inspect range annotation number one'),/Break close 16/);assert.match(await p.say('return depth'),/boundary/);
});
test('interrupted replacement cannot take approval from a detail answer',async t=>{
 const p=await marked(t);await p.say('return only',true);await p.say('break body');p.late();await p.say(approve);assert.deepEqual(p.labels(),['Break 16','Return 15']);
 await p.say('repeat the preview');await p.say(approve);assert.deepEqual(p.labels(),['Return 15']);
});
test('changed result has no host approval',async t=>{
 const p=await setup(t,prices,(r,steps)=>r.text.includes('Annotation preview')?handoff(steps,r,'changed')??{text:r.text}:r);
 await p.say(overview);await p.say(failure);await p.say(approve);assert.equal(p.layers.length,1);
});
for(const change of ['panel','time','sample'])test('guard '+change,async t=>{
 const p=await draft(t);if(change==='panel')p.state.activeChart++;if(change==='time')p.expire();if(change==='sample')p.bars[203].high++;
 await p.say(approve);assert.equal(p.layers.length,1);
});

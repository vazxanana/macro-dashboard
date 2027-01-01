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
test('resolve event then order without rerunning review',async t=>{
 const p=await focus(t);const n=p.asked.length;assert.match(await p.say('mark that'),/Which event/);
 assert.match(await p.say('failed brake'),/First or latest/);assert.equal(p.asked.length,n);
 assert.match(await p.say('first one'),/Break 16.*Return 15/);assert.equal(p.layers.length,1);
});
test('retain position when asking for event',async t=>{
 const p=await focus(t);await p.say('mark the first one');assert.match(await p.say('upper week sweep'),/Sweep 16/);
});
test('recent returns ask first or latest instead of silently picking',async t=>{
 const p=await focus(t);await p.say('recent returns');assert.match(await p.say('mark that one'),/First or latest return/);
 assert.match(await p.say('latest one'),/Return 9/);
});
test('recent side filter retained',async t=>{
 const p=await focus(t);await p.say('recent upper sweeps');await p.say('mark that');assert.match(await p.say('first one'),/upper wick sweep.*Sweep 16/);
});
test('dual sweep explanation retains side choice',async t=>{
 const p=await focus(t);await p.say('mark latest sweep');assert.match(await p.say('why choose?'),/order is unknown/);assert.match(await p.say('lower'),/Sweep 4/);
});
test('no empty event fallback',async t=>{
 const p=await setup(t,[[10,11,9,10]]);await p.say(overview);await p.say('failed breaks');const n=p.asked.length;
 assert.match(await p.say('mark that'),/No verified match/);assert.equal(p.asked.length,n);
});
test('single callback preview readback',async t=>{
 const p=await draft(t);const n=p.asked.length,start=p.clock();assert.match(await p.say('read marker prices'),/break 16, return 15/);assert.equal(p.asked.length,n);assert.equal(p.clock()-start,40);
});
test('digits preserve exact fractional prices',async t=>{
 const p=await setup(t,[[10,17,8,16.000000123],[16,17,8,14.05]]);await p.say(overview);await p.say(failure);
 assert.match(await p.say('read prices digit by digit'),/one six point zero zero zero zero zero zero one two three.*one four point zero five/);
 await p.say(approve);assert.match(await p.say('break close digit by digit'),/one six point zero zero zero zero zero zero one two three/);
});
test('ask for role and retain field',async t=>{
 const p=await marked(t);const n=p.asked.length;assert.match(await p.say('what was the high?'),/Break or return/);assert.equal(p.asked.length,n);
 assert.match(await p.say('return candle'),/return high, 18/);assert.match(await p.say('and the low?'),/return low, 12/);
});
test('digits replay latest scalar with engine checks',async t=>{
 const p=await marked(t);await p.say('return open');assert.match(await p.say('digit by digit'),/return open, one seven/);
});
test('sweep singleton permits short field',async t=>{
 const p=await marked(t,sweep);assert.match(await p.say('the high?'),/sweep high, 16/);
});
test('body follow-up selects role',async t=>{
 const p=await marked(t);await p.say('break body');assert.match(await p.say('just the open'),/break open, 10/);
});
test('switch role explicitly',async t=>{
 const p=await marked(t);await p.say('break close');assert.match(await p.say('wait I meant return close'),/return close, 15/);assert.match(await p.say('and the high'),/return high, 18/);
});
test('approved proposed comparison',async t=>{
 const p=await marked(t);await p.say('return only');assert.match(await p.say('what will change?'),/Approved, break 16 and return 15.*Proposed, return 15/);assert.equal(p.layers.length,2);
});
test('partial price recap cannot arm interrupted draft',async t=>{
 const p=await draft(t,failure,true);await p.say('read prices');p.late();await p.say(approve);assert.equal(p.layers.length,1);
});
test('interrupted replacement comparison stays disarmed',async t=>{
 const p=await marked(t);await p.say('return only',true);await p.say('compare the markers');p.late();await p.say(approve);assert.deepEqual(p.labels(),['Break 16','Return 15']);
});
for(const change of ['panel','time','sample','removed'])test('stale '+change,async t=>{
 const p=await marked(t);await p.say('return close');if(change==='panel')p.state.activeChart++;if(change==='time')p.expire();if(change==='sample')p.bars[204].high++;if(change==='removed')await p.ask('undo Saturn drawing');
 assert.doesNotMatch(await p.say('digit by digit'),/one five/);
});
test('host changed result cannot read scalar',async t=>{
 const p=await setup(t,prices,(r,steps)=>r.text.startsWith('Approved upper')?handoff(steps,r,'changed')??{text:'No verified candle.'}:r);
 await p.say(overview);await p.say(failure);await p.say(approve);assert.doesNotMatch(await p.say('break high'),/break high, 17/);
});
test('single word position after clarification',async t=>{
 const p=await focus(t);await p.say('mark that');await p.say('failed break');assert.match(await p.say('latest'),/Break 3.*Return 9/);
});
for(const q of ['first one?','first then approve drawing','mark upper [noise] sweep','yes'])test('ambiguous answer cannot stage '+q,async t=>{
 const p=await focus(t);await p.say('mark that');await p.say('failed break');const n=p.asked.length;
 await p.say(q);await p.say(approve);assert.equal(p.asked.length,n);assert.equal(p.layers.length,1);
});

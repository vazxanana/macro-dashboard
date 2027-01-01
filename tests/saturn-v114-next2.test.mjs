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
test('overview separates closing breaks and repeated outside closes',async t=>{
 const p=await focus(t);assert.match(p.heard[0],/Latest close 16 upper side outside/);
});
for(const [q,re] of [
 ['first upper week sweep',/2 upper wick sweeps.*First at .*06:13:20 UTC.*wick beyond 15 by 1/],
 ['upper confirmed closes',/3 upper outside closes/],
 ['first upper breakout',/2 upper closing breaks.*close 16.*after 2 bars/],
 ['first failed brake',/2 failed breaks.*at 15 after 2 bars/],
 ['failed breaks within one candle',/1 failed break within 1 bar.*1 break still awaiting.*lower/],
 ['latest lower return',/1 lower return.*13:13:20 UTC.*after 1 completed bar/],
 ['latest upper breakout',/still outside at sample end/],
 ['fib fifty percent touches after the box',/8 50% touches at 10.*body contact/],
 ['what is the difference?',/sweep wicks past.*failed break closes outside/i]
])test('scoped answer '+q,async t=>{
 const p=await focus(t);const a=await p.say(q);assert.match(a,re);assert.doesNotMatch(a,/panel|999|open 10/);assert.equal(p.layers.length,1);
});
test('short opposite and ordinal follow-ups retain event',async t=>{
 const p=await focus(t);await p.say('first upper sweep');assert.match(await p.say('other side'),/2 lower wick sweeps.*First at .*11:13:20/);
 assert.match(await p.say('latest one'),/2 lower wick sweeps.*Latest at .*14:13:20/);
});
test('correct horizon without losing metric',async t=>{
 const p=await focus(t);await p.say('failed breaks within one candle');assert.match(await p.say('within two bars'),/2 failed breaks within 2 bars/);
});
test('two-sided wick order unknowable',async t=>{
 const p=await setup(t,[[10,17,4,10]]);assert.match(await p.say(overview),/2 wick sweeps.*Order unknown/);
});
test('touch boundary is separate',async t=>{
 const p=await setup(t,[[10,15,5,5]]);assert.match(await p.say(overview),/0 closing breaks.*0 wick sweeps/);assert.match(await p.say('edge touches'),/2 exact edge touches/);
});
test('opposite break cannot count as inside return',async t=>{
 const p=await setup(t,[[10,17,9,16],[16,16,2,4]]);await p.say(overview);assert.match(await p.say('upper break'),/Opposite break without an inside close/);
});
test('interrupt overview with correction',async t=>{
 const p=await focus(t,true);assert.match(await p.say('wait I meant lower sweeps'),/2 lower wick sweeps/);p.late();assert.equal(p.heard.length,1);
});
test('revised later sample needs new explicit summary',async t=>{
 const p=await focus(t);p.bars[202].high++;assert.doesNotMatch(await p.say('latest failed break'),/2 failed breaks/);
 assert.match(await p.say(overview),/3 closing breaks/);assert.match(await p.say('latest failed break'),/2 failed breaks/);
});
test('no forming candle in empty review',async t=>{
 const p=await setup(t,[]);assert.match(await p.say(overview),/No completed candles/);
});
test('status filtered response cannot speak fake event',async t=>{
 const p=await setup(t,prices,(r,steps)=>r.text.includes('after the window')?handoff(steps,r,'changed')??{text:'No verified result.'}:r);
 assert.doesNotMatch(await p.say(overview),/3 closing breaks/);
});
test('pending plan refuses approved review',async t=>{
 const p=await session(t);await p.say(plan);await p.say(overview);await p.say(approve);assert.equal(p.layers.length,0);assert.equal(p.asked.length,1);
});
for(const change of ['panel','expiry','gap','source'])test('guard '+change,async t=>{
 const p=await focus(t);if(change==='panel')p.state.activeChart++;if(change==='expiry')p.expire();if(change==='gap')p.bars.splice(203,1);if(change==='source')p.bars[184].high++;
 assert.doesNotMatch(await p.say('upper sweeps'),/2 upper wick sweeps/);
});
test('recent returns are newest first with just the close evidence',async t=>{
 const p=await focus(t);assert.match(await p.say('recent returns'),/Newest first.*lower at .*13:13:20 UTC, close 9.*upper at .*10:13:20 UTC, close 15/);
});
for(const q of ['failed breaks within one or two candles','sweeps and approve drawing','upper [noise] sweep','failed breaks then buy','other side'])test('no dispatch '+q,async t=>{
 const p=await focus(t);const n=p.asked.length;await p.say(q);assert.equal(p.asked.length,n);assert.equal(p.layers.length,1);
});
test('definition uses one local explanation and keeps the sample',async t=>{
 const p=await focus(t);const n=p.asked.length;await p.say('failed break versus wick sweep');assert.equal(p.asked.length,n);assert.match(await p.say('lower sweeps'),/2 lower wick sweeps/);
});
test('start from an approved box without voice preview context',async t=>{
 const p=await setup(t,prices,undefined,true);assert.match(await p.say(overview),/3 closing breaks/);assert.match(await p.say('lower sweeps'),/2 lower wick sweeps/);
});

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
const cmd='mark highs and lows, some ply and de mand and fib on a chi for the last twen ty closed candles',approve='approve drawing';
async function preview(t,hold=false){
 const p=await session(t);assert.match(await p.say(cmd,hold),/20 closed bars.*supply 1 of 1, 12 to 15.*demand 1 of 1, 5 to 8/);return p;
}
test('spoken range attaches once after separate approval',async t=>{
 const p=await preview(t);assert.equal(p.layers.length,0);assert.match(await p.say(approve),/one temporary overlay/);assert.equal(p.layers.length,1);
});
test('window first with reverse swing',async t=>{
 const p=await session(t);assert.match(await p.say('for the last twenty bars, preview high/low supply/demand and fibonacci from low to high'),/Rising swing.*at 15/);
});
test('past offsets exclude later high',async t=>{
 const p=await session(t);p.bars[198].high=90;
 assert.match(await p.say('mark high and low supply and demand and fib from forty bars ago to twenty one bars ago'),/20 closed bars.*percent at 15/);
});
test('ambiguous window keeps chosen direction',async t=>{
 const p=await session(t);assert.match(await p.say('preview high low supply demand fib from low to high for the last twenty or forty bars'),/How many/);
 assert.equal(p.asked.length,0);assert.match(await p.say('twenty candles'),/Rising swing/);
});
test('narrow then restore',async t=>{
 const p=await preview(t);const r=await p.say('keep only de mand');assert.match(r,/demand 1/);assert.doesNotMatch(r,/supply/);
 assert.match(await p.say('restore some ply'),/supply 1.*demand 1/);
});
test('unavailable rank cannot approve previous preview',async t=>{
 const p=await preview(t);assert.match(await p.say('choose demand number two'),/unavailable/);await p.say(approve);assert.equal(p.layers.length,0);
 assert.match(await p.say('read it back'),/demand 1/);
});
test('resize and select older pivot',async t=>{
 const p=await preview(t);assert.match(await p.say('use the last forty bars'),/40 closed bars.*supply 1 of 2/);
 assert.match(await p.say('use older supply'),/supply 2 of 2.*demand 1 of 2/);
});
test('shift historical window',async t=>{
 const p=await preview(t);assert.match(await p.say('move the window twenty candles earlier'),/20 closed bars/);
 await p.say(approve);p.paint();assert.equal(p.ops.find(o=>o[0]==='rect')[1],160);
});
test('inspect only the requested side',async t=>{
 const p=await preview(t);const r=await p.say('why that some ply zone?');assert.match(r,/Close 9 below 10/);assert.doesNotMatch(r,/demand/);
 assert.match(await p.say('explain demand'),/Close 11 above 10/);
});
test('overlap reverses after a flip',async t=>{
 const p=await preview(t);assert.match(await p.say('which fib levels overlap?'),/78.6% at 12.86/);
 assert.match(await p.say('flip fib'),/Rising/);assert.match(await p.say('what overlaps?'),/supply, 0% at 15/);
});
test('custom spoken ratios update overlaps',async t=>{
 const p=await preview(t);assert.match(await p.say('set fib levels to ten and fifty and ninety'),/10%, 50%, 90%/);
 assert.match(await p.say('what overlaps?'),/90% at 14.*10% at 6/);
});
test('undo redo preserve side choice',async t=>{
 const p=await preview(t);await p.say('drop demand');assert.match(await p.say('undo plan edit'),/demand 1/);
 assert.doesNotMatch(await p.say('redo plan edit'),/demand 1/);
});
test('short window repaired without partial execution',async t=>{
 const p=await session(t);assert.match(await p.say(cmd.replace('twen ty','nine')),/at least 10/);
 await p.say(approve);assert.equal(p.layers.length,0);assert.match(await p.say('use twenty candles'),/supply 1/);
});
test('cancel preview',async t=>{
 const p=await preview(t);assert.match(await p.say('cancel range plan'),/cancelled/);
 const plan=tasks.planContext(approve,p.env)||tasks.plan(approve);assert.equal((await tasks.run(plan,p.env)).ok,false);
});
test('interruption requires verified replay',async t=>{
 const p=await preview(t,true);await p.say('stop');p.late();await p.say(approve);assert.equal(p.layers.length,0);
 await p.say('review range plan');await p.say(approve);assert.equal(p.layers.length,1);
});
test('mixed and question approvals stay local',async t=>{
 const p=await preview(t);for(const q of ['approve drawing?','drop supply and approve drawing','approve drawing and buy','yes',approve])await p.say(q);
 assert.equal(p.asked.length,1);assert.equal(p.layers.length,0);
});
test('panel change and timeout block approval',async t=>{
 for(const change of [p=>p.state.activeChart++,p=>p.expire()]){const p=await preview(t);change(p);await p.say(approve);assert.equal(p.layers.length,0);}
});

test('unconfirmed supply requires explicit narrower choice',async t=>{
 const p=await session(t);p.bars[184].close=10;
 assert.match(await p.say(cmd),/supply #1 unavailable/);await p.say(approve);assert.equal(p.layers.length,0);
 assert.match(await p.say('keep only demand'),/demand 1/);await p.say(approve);assert.equal(p.layers.length,1);
});
test('unverified receipt cannot arm drawing',async t=>{
 const p=await session(t,r=>({text:r.text}));await p.say(cmd);await p.say(approve);assert.equal(p.asked.length,1);assert.equal(p.layers.length,0);
});
test('changed completed bar blocks attachment',async t=>{
 const p=await preview(t);p.bars[184].close++;await p.say(approve);assert.equal(p.layers.length,0);
});

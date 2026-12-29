import {test} from 'node:test';
import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
import {historyPage} from './helpers/setupHistory55.mjs';
import {talk35} from './helpers/talk.mjs';
const tasks=createRequire(import.meta.url)('../assets/pet-tasks.js');
const start='show a trade opportunity';
async function session(t,transform=r=>r){
 const p=historyPage(),heard=[],routes=[];
 let now=1000,freeze=false,late;
 const s=await talk35(false,{speechChart:()=>p.state,chartState:()=>p.state,frameSize:320,
 setup(w){w.Date=class extends Date{static now(){return now;}};},
 receipt:async q=>{
  now+=80;const plan=tasks.setupReviewTurn(q,p.env)||tasks.planContext(q,p.env)||tasks.plan(q);
  const kind=plan?.[0]?.kind;routes.push(kind);
  return plan?.length===1&&['setup','setupAnswer','approve','opportunitySwitch'].includes(kind)?transform(await tasks.run(plan,p.env)):{ok:false,text:'Wrong route.'};
 },player:{quiet(){},aloud(text,done){now+=40;heard.push(text);if(freeze){late=done;freeze=false;}else done(true);return true;}}});
 t.after(()=>{s.live.dispose();for(const k of routes)assert.ok(['setup','setupAnswer','approve','opportunitySwitch'].includes(k),k);});
 return {...p,...s,heard,routes,clock:()=>now,late:()=>late(true),expire(){now+=30000;p.setNow(now);},async say(q,hold=false){
  heard.length=0;freeze=hold;await s.voice(q);return heard.join(' ');
 }};
}
async function scan(t,bar={}){
 const p=await session(t);Object.assign(p.bars.at(-2),bar);await p.say(start);return p;
}

const mark='mark that one',approve='approve drawing';
const switchTo='switch my approved drawing to supply only';
async function drawn(t,hold=false){
 const p=await scan(t);await p.say('preview both zones');await p.say(approve);
 p.old=p.layers[0];assert.ok(p.old);p.edges=()=>{p.ops.length=0;p.paint();return p.ops.filter(o=>o[0]==='moveTo').map(o=>o[2]);};
 assert.match(await p.say('keep only supply',hold),/Replace both with supply.*above 15/);
 return p;
}
test('narrow after approval and switch back to both',async t=>{
 const p=await drawn(t);assert.equal(p.layers[0],p.old);assert.match(await p.say(approve),/Switched to supply/);assert.deepEqual(p.edges(),[85]);
 assert.match(await p.say('go back to both'),/below 5.*above 15/);await p.say(approve);assert.deepEqual(p.edges(),[95,85]);
});
test('interrupt and correct',async t=>{
 const p=await drawn(t,true);assert.match(await p.say('wait I meant the other side'),/with demand/);p.late();await p.say(approve);assert.deepEqual(p.edges(),[95]);
});
test('revert without replacing',async t=>{
 const p=await drawn(t);assert.match(await p.say('both'),/No switch pending/);assert.equal(p.layers[0],p.old);assert.equal((await p.ask(approve)).ok,false);
});
test('cancel without replacing',async t=>{
 const p=await drawn(t);assert.match(await p.say('cancel the switch'),/cancelled/i);assert.equal(p.layers[0],p.old);assert.equal((await p.ask(approve)).ok,false);
});
test('explicit switch outside previous review',async t=>{
 const p=await drawn(t);await p.say('cancel the switch');p.expire();assert.match(await p.say(switchTo),/Replace both with supply/);
});
test('clarify pair other side',async t=>{
 const p=await drawn(t);await p.say('both');assert.match(await p.say('other side'),/Keep supply or demand/);assert.match(await p.say('demand'),/below 5/);
});
test('clarify uncertain target',async t=>{
 const p=await drawn(t);assert.match(await p.say('wait I said de mand'),/Which side/);await p.say(approve);assert.equal(p.layers[0],p.old);
 assert.match(await p.say('demand'),/below 5/);
});
test('live inspection distinguishes approved and proposed',async t=>{
 const p=await drawn(t);const start=p.clock();assert.match(await p.say('what is on the chart?'),/Approved drawing, both.*Pending switch to supply/);assert.equal(p.clock()-start,120);
});
for(const [q,answer] of [['what changes?',/Replace both with supply/],['what about a wick?',/above 15.*wick/],['which side qualified?',/Only demand/],['what does undo restore?',/restore both/],['which close?',/close 10/]])test('quick '+q,async t=>{
 const p=await drawn(t);const start=p.clock(),n=p.asked.length;assert.match(await p.say(q),answer);assert.equal(p.clock()-start,40);assert.equal(p.asked.length,n);
});
test('stop requires full replay',async t=>{
 const p=await drawn(t,true);await p.say('stop');p.late();await p.say('which edge');await p.say(approve);assert.equal(p.layers[0],p.old);
 await p.say('read the switch back');await p.say(approve);assert.deepEqual(p.edges(),[85]);
});
for(const q of ['approve drawing?','please approve drawing','can you approve drawing','approve drawing then sell','approve drawing [noise]','switch to demand and approve drawing','yes'])test('block '+q,async t=>{
 const p=await drawn(t);const n=p.asked.length;await p.say(q);assert.equal(p.asked.length,n);assert.equal(p.layers[0],p.old);
});
for(const change of ['panel','expiry','bars'])test('reject '+change,async t=>{
 const p=await drawn(t);if(change==='panel')p.state.activeChart++;else if(change==='expiry')p.expire();else p.bars[185].high++;
 await p.say(approve);assert.equal(p.layers[0],p.old);
});
test('panel return cannot reuse previous approval',async t=>{
 const p=await drawn(t);p.state.activeChart++;await p.say('what changes?');p.state.activeChart--;await p.say(approve);
 assert.equal(p.layers[0],p.old);assert.match(await p.say('inspect the approved zone drawing'),/Pending switch to supply/);
});
test('inspect original after revised bars never echoes a cached approved state',async t=>{
 const p=await drawn(t);p.bars[185].high++;assert.doesNotMatch(await p.say('what is approved?'),/Approved drawing, both/i);
 await p.say(approve);assert.equal(p.layers[0],p.old);
});
test('single can preview both and ask the gap',async t=>{
 const p=await drawn(t);await p.say(approve);await p.say('keep both zones on my approved drawing');
 assert.match(await p.say('what is the gap?'),/4 price units apart/);assert.deepEqual(p.edges(),[85]);
});
test('interrupted explanation never completes switch readback',async t=>{
 const p=await drawn(t,true);assert.match(await p.say('what changes?'),/Replace both/);p.late();await p.say(approve);assert.equal(p.layers[0],p.old);
});
test('expired draft can be inspected and discarded without rearming it',async t=>{
 const p=await drawn(t);p.expire();await p.say(approve);assert.equal(p.layers[0],p.old);
 assert.match(await p.say('inspect the approved zone drawing'),/Pending switch/);
 await p.say(approve);assert.equal(p.layers[0],p.old);
 assert.match(await p.say('discard the switch'),/cancelled/i);assert.equal(p.layers[0],p.old);
 assert.match(await p.say(switchTo),/Replace both with supply/);
});

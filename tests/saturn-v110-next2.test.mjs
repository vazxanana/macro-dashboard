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
  const plan=tasks.setupReviewTurn(q,p.env)||tasks.planContext(q,p.env)||tasks.plan(q);
  const kind=plan?.[0]?.kind;routes.push(kind);
  return plan?.length===1&&['setup','setupAnswer','approve'].includes(kind)?transform(await tasks.run(plan,p.env)):{ok:false,text:'Wrong route.'};
 },player:{quiet(){},aloud(text,done){heard.push(text);if(freeze){late=done;freeze=false;}else done(true);return true;}}});
 t.after(()=>{s.live.dispose();for(const k of routes)assert.ok(['setup','setupAnswer','approve'].includes(k),k);});
 return {...p,...s,heard,routes,late:()=>late(true),expire(){now+=30000;p.setNow(now);},async say(q,hold=false){
  heard.length=0;freeze=hold;await s.voice(q);return heard.join(' ');
 }};
}
async function scan(t,bar={}){
 const p=await session(t);Object.assign(p.bars.at(-2),bar);await p.say(start);return p;
}

const mark='mark that one',approve='approve drawing';
const pair='preview both zones';
async function staged(t,hold=false){
 const p=await scan(t);assert.match(await p.say(pair,hold),/Demand 5 to 8.*below 5.*Supply 12 to 15.*above 15/i);
 assert.equal(p.layers.length,0);return p;
}
function shapes(p){p.paint();return p.ops.filter(o=>o[0]==='moveTo').map(o=>o[2]);}
test('combined readback then exact approval attaches both edges together',async t=>{
 const p=await staged(t);assert.match(p.heard[0],/Only demand.*One undo/i);
 await p.say(approve);assert.equal(p.layers.length,1);assert.deepEqual(shapes(p),[95,85]);
});
test('tied choice can explicitly include both',async t=>{
 const p=await scan(t,{low:9,open:10});await p.say(mark);assert.match(await p.say('both sides'),/Neither side qualified/);assert.equal(p.layers.length,0);
});
test('split invalidation and reversed side order',async t=>{
 const p=await scan(t);assert.match(await p.say('mark demand and supply with their in validation edges'),/below 5.*above 15/);
});
test('ambiguous side needs clarification',async t=>{
 const p=await scan(t);assert.match(await p.say('preview some ply and de mand'),/Did you mean both/);assert.equal(p.asked.length,1);
 assert.match(await p.say('both zones'),/below 5.*above 15/);
});
test('expand a single preview',async t=>{
 const p=await scan(t);await p.say('mark reviewed demand');assert.match(await p.say('add the other side'),/below 5.*above 15/);
 await p.say(approve);assert.deepEqual(shapes(p),[95,85]);
});
test('narrow interrupted pair, late callback cannot restore old scope',async t=>{
 const p=await staged(t,true);assert.match(await p.say('wait I meant only supply'),/Supply 12/);p.late();await p.say(approve);assert.deepEqual(shapes(p),[85]);
});
test('other side has no unique meaning in a pair',async t=>{
 const p=await staged(t);assert.match(await p.say('other side'),/Both sides are included/);await p.say(approve);assert.equal(p.asked.length,2);
 await p.say('demand only');await p.say(approve);assert.deepEqual(shapes(p),[95]);
});
for(const [q,re] of [
 ['repeat supply edge',/^Supply 12.*above 15/i],['what invalidates both?',/below 5.*above 15.*wick/i],
 ['how far apart are they?',/4 price units apart/],['which side qualified?',/Only demand/],
 ['what does undo do?',/One undo removes both/],['which pivots?',/Demand pivot.*Supply pivot.*close 10/]
])test('local evidence '+q,async t=>{
 const p=await staged(t);assert.match(await p.say(q),re);assert.equal(p.asked.length,2);assert.equal(p.layers.length,0);
});
test('stop and late callback require full replay before approval',async t=>{
 const p=await staged(t,true);await p.say('stop');p.late();await p.say('repeat supply edge');await p.say(approve);
 assert.equal(p.asked.length,2);assert.match(await p.say('read both back'),/Demand.*Supply/i);await p.say(approve);assert.deepEqual(shapes(p),[95,85]);
});
test('cancel retires the engine pair',async t=>{
 const p=await staged(t);await p.say('cancel pair preview');assert.equal((await p.ask(approve)).ok,false);
});
for(const q of ['approve drawing?','can you approve drawing','approve drawing then sell','approve drawing [noise]','only supply and approve drawing','yes'])test('reject '+q,async t=>{
 const p=await staged(t);await p.say(q);assert.equal(p.asked.length,2);assert.equal(p.layers.length,0);
});
for(const change of ['panel','time','history'])test('stale '+change,async t=>{
 const p=await staged(t);if(change==='panel')p.state.activeChart++;else if(change==='time')p.expire();else p.bars[182].high++;
 await p.say(approve);assert.equal(p.layers.length,0);
});
test('broken demand cannot silently stage supply',async t=>{
 const p=await scan(t,{close:4,low:3});await p.say(pair);await p.say(approve);assert.equal(p.layers.length,0);
});
for(const q of ['preview both zones?','preview both zones and approve drawing','preview both zones then buy'])test('no preliminary dispatch '+q,async t=>{
 const p=await scan(t);await p.say(q);assert.equal(p.asked.length,1);assert.equal(p.layers.length,0);
});
test('upgrading an existing single announces replacement and undo before approval',async t=>{
 const p=await scan(t);await p.say('mark reviewed demand');await p.say(approve);const old=p.layers[0];assert.ok(old);
 await p.say(start);assert.match(await p.say('preview both'),/Replace the existing demand drawing.*Undo restores it/);
 assert.equal(p.layers[0],old);await p.say(approve);assert.equal(p.layers.length,1);assert.notEqual(p.layers[0],old);
});

test('missing second edge in the receipt cannot authorize a pending engine pair',async t=>{
 const p=await session(t,r=>({...r,text:r.text.replace('invalidation requires a close above 15','missing edge')}));
 await p.say(start);assert.match(await p.say(pair),/could not verify both/i);
 await p.say(approve);assert.equal(p.asked.length,2);assert.equal(p.layers.length,0);
});

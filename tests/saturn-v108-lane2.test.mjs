import {test} from 'node:test';
import assert from 'node:assert/strict';
import {talk35} from './helpers/talk.mjs';
const reply='We were discussing the weekend.';
async function call(t){
 let now=0,freeze=false,late;
 const starts=[],asks=[];
 const p=await talk35(false,{setup(w){w.Date=class extends Date{static now(){return 10000+now;}};},
  ask:async q=>{asks.push(now);now+=80;return reply;},
  player:{quiet(){},aloud(text,done){
   now+=40;starts.push([now,text]);
   if(freeze){late=done;freeze=false;}else done(true);
   return true;
  }}});
 t.after(()=>p.live.dispose());
 return {...p,starts,asks,late:()=>late(true),async run(q,prior){
  if(prior){freeze=true;p.live.reply(prior);await p.flush();}
  now=0;starts.length=0;await p.voice(q);
  const wait=p.scheduled.get(1300);
  if(wait){now+=1300;wait();await p.flush();}
  return starts[0]?.[0];
 }};
}

for(const q of ["what are we talking about","what were we talking about","where are you from","what is going on","what's going on","what are you working on","what are you waiting for","what is this for","what does that depend on","where did that come from","what are you referring to","what are you good at","what should I focus on","what are you thinking about","what happens then","what was that about","wot are we talking about","where you from","what's that for","what are you based on"])test('complete question '+q,async t=>{
 const p=await call(t);assert.equal(await p.run(q),120);
 assert.deepEqual(p.asks,[0]);assert.deepEqual(p.asked,[q]);assert.deepEqual(p.starts,[[120,reply]]);
});
for(const q of ['what are you talking about,','what are we talking about...','what are you waiting for-','what are you working on um','what should I focus on and','where did that come from but','what are you talking about or','what are we talking about uh','what does it depend on if','what do you mean by the','what are you working on with'])test('continuation window for '+q,async t=>{
 const p=await call(t);await p.voice(q);assert.deepEqual(p.asked,[]);assert.ok(p.scheduled.has(1300));
});
test('interrupt and suppress late speech',async t=>{
 const p=await call(t);assert.equal(await p.run('what is going on','The first point is simple. Here is the rest.'),120);
 p.late();await p.flush();assert.deepEqual(p.starts,[[120,reply]]);
});
test('echo stays local',async t=>{
 const p=await call(t);await p.run('what are we talking about','What are we talking about?');assert.deepEqual(p.asked,[]);
});
test('noise fragment does not take the fast path',async t=>{
 const p=await call(t);await p.voice('what are we [noise] talking about');assert.deepEqual(p.asked,[]);
});
test('unrelated open statement stays held',async t=>{
 const p=await call(t);await p.voice('I wanted to ask what you are working on');assert.deepEqual(p.asked,[]);
});
test('join hesitant speech once',async t=>{
 const p=await call(t);await p.voice('what are we talking about,');await p.voice('after lunch');
 assert.equal(p.asked.length,1);assert.match(p.asked[0],/about.*after lunch/i);
});
test('explicit long pause preference preserves the continuation timer',async t=>{
 const p=await call(t);await p.voice('give me longer pauses');await p.voice('what are you working on');
 assert.deepEqual(p.asked,[]);assert.ok(p.scheduled.has(1300));
});
for(const q of ["whats going on","what are you up to","what does it lead to","what should I start with","what should we watch out for","hey Saturn, what can I work on","could you tell me what this is for"])test('question frame '+q,async t=>{
 const p=await call(t);const start=await p.run(q);assert.equal(start,120);assert.equal(p.asked.length,1);
});
test('no stale timeout after clarification arrives',async t=>{
 const p=await call(t);await p.voice('what are we talking about,');const old=p.scheduled.get(1300);
 assert.equal(typeof old,'function');await p.voice('after lunch');old();await p.flush();
 assert.equal(p.asked.length,1);
});
test('local definition handling still takes priority',async t=>{
 const p=await call(t);assert.equal(await p.run('what does that stand for'),40);
 assert.deepEqual(p.asked,[]);
});

for(const q of ['what did we agree on','what were we working on','what did we settle on','what did we decide on','what should we pick up from','where were we up to','what was I working on','what was I focused on','what was I waiting for','what did I ask for','what did I miss out on','what were we looking at'])test('resume a conversation without an extra pause '+q,async t=>{
 const p=await call(t);assert.equal(await p.run(q),120);assert.deepEqual(p.asked,[q]);
});
for(const q of ['what did we agree on,','what was I waiting for…','what did I ask for and','what was I working on with'])test('retain pause during a partial recall '+q,async t=>{
 const p=await call(t);await p.voice(q);assert.deepEqual(p.asked,[]);assert.ok(p.scheduled.has(1300));
});

import {test} from 'node:test';
import assert from 'node:assert/strict';
import {talk35} from './helpers/talk.mjs';
const reply='The host returned the requested information.';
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
const measured=[
 "what hard tasks can you help me with",
 "which complex tasks can you take on",
 "what is this task waiting for",
 "tell me what the hardest step is",
 "explain what this plan depends on",
 "what can I use the Library for",
 "which Library passage did that come from",
 "what is this Library lesson about",
 "tell me what the Library says this term is",
 "what does this Library passage refer to",
 "which market is my current chart on",
 "on the current chart what should I look for",
 "tell me what the current chart trend is",
 "what is the current chart based on",
 "which goal are we working on",
 "what is my goal waiting for",
 "what does my saved goal depend on",
 "tell me what my current goal is",
 "what should I start my goal with",
 "wot time frame is the current chart on",
 "what can I use the lie berry for",
 "what goal are we working on",
 "what is the next step in my goal for",
 "which chart are we on",
 "what are the risks I should watch out for",
 "which part of this task should I start with",
 "what sources is this answer based on"
];
for(const q of measured)test('completed '+q,async t=>{
 const p=await call(t);assert.equal(await p.run(q),120);assert.deepEqual(p.asks,[0]);
 assert.deepEqual(p.asked,[q]);assert.deepEqual(p.starts,[[120,reply]]);
});
for(const q of ['no, I meant which goal are we working on','sorry, what is the current chart based on','could you tell me what my saved goal is','what can I use the libary for','on my current chart, what should we watch out for','help me figure out what this plan depends on'])test('complete restatement '+q,async t=>{
 const p=await call(t);assert.equal(await p.run(q),120);assert.deepEqual(p.asked,[q]);
});
for(const q of ['what hard tasks can you help me with,','which Library passage did that come from...','what does my goal depend on uh','what is this task waiting for and','tell me what my current goal is but','what can I use the Library for if','on the current chart what should I look for when','what is this Library lesson about or','tell me what the hardest step is with','what is my saved goal waiting for um','what do you need my approval for'])test('hold '+q,async t=>{
 const p=await call(t);await p.voice(q);assert.ok(p.scheduled.has(1300));assert.deepEqual(p.asked,[]);
});
test('join the actual continuation',async t=>{
 const p=await call(t);await p.voice('what can I use the Library for,');await p.voice('besides reading');
 assert.equal(p.asked.length,1);assert.match(p.asked[0],/Library for.*besides reading/);
});
test('approval wording never inherits an immediate task route',async t=>{
 const p=await call(t);await p.voice('approve drawing and tell me what my current goal is');
 assert.deepEqual(p.asked,[]);
});
test('existing local timeframe answer retains priority',async t=>{
 const p=await call(t);assert.equal(await p.run('what timeframe is the current chart on'),40);assert.deepEqual(p.asked,[]);
});
test('interrupted answer and late callback',async t=>{
 const p=await call(t);assert.equal(await p.run('which goal are we working on','Here is the earlier answer. Another part follows.'),120);
 p.late();await p.flush();assert.deepEqual(p.starts,[[120,reply]]);
});
test('library question echo stays local',async t=>{
 const p=await call(t);await p.run('what can I use the Library for','What can I use the Library for?');assert.deepEqual(p.asked,[]);
});
test('longer pauses preserved for complete questions',async t=>{
 const p=await call(t);await p.voice('give me longer pauses');await p.voice('which goal are we working on');
 assert.deepEqual(p.asked,[]);assert.ok(p.scheduled.has(1300));
});

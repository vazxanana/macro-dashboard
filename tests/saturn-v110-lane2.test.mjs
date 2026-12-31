import {test} from 'node:test';
import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
import {historyPage} from './helpers/setupHistory55.mjs';
import {talk35} from './helpers/talk.mjs';
const tasks=createRequire(import.meta.url)('../assets/pet-tasks.js');
const start='show a trade opportunity';
async function session(t){
 const p=historyPage(),heard=[],routes=[];
 let now=1000,freeze=false,late;
 const s=await talk35(false,{speechChart:()=>p.state,chartState:()=>p.state,frameSize:320,
 setup(w){w.Date=class extends Date{static now(){return now;}};},
 receipt:async q=>{
  const plan=tasks.setupReviewTurn(q,p.env)||tasks.planContext(q,p.env)||tasks.plan(q);
  const kind=plan?.[0]?.kind;routes.push(kind);
  return plan?.length===1&&['setup','setupAnswer','approve'].includes(kind)?tasks.run(plan,p.env):{ok:false,text:'Wrong route.'};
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
async function ready(t,freeze=false){
 const p=await scan(t);await p.say('explain demand');await p.say(mark,freeze);
 assert.equal(p.layers.length,0);return p;
}
test('discussed demand previews before approval and shares one edge layer',async t=>{
 const p=await ready(t);assert.match(p.heard[0],/preview only.*panel 1.*Demand 5 to 8.*close below 5.*reviewed retest/i);
 await p.say(approve);assert.equal(p.layers.length,1);p.paint();
 assert.deepEqual(p.ops.find(o=>o[0]==='moveTo'),['moveTo',185,95]);
});
test('tied distances ask for a side before a preview',async t=>{
 const p=await scan(t);assert.match(await p.say(mark),/which reviewed zone/i);
 await p.say(approve);assert.equal(p.layers.length,0);
 assert.match(await p.say('supply'),/Supply 12 to 15.*close above 15.*no confirmed retest/i);
});
test('choose closer when distances differ',async t=>{
 const p=await scan(t,{close:9});assert.match(await p.say('preview the nearer zone'),/Demand 5 to 8/i);
});
test('separated invalidation pronunciation',async t=>{
 const p=await scan(t);assert.match(await p.say('preview supply with its in validation edge'),/close above 15/i);
});
test('uncertain side asks before dispatch',async t=>{
 const p=await scan(t);assert.match(await p.say('mark some ply with its invalidation edge'),/which side/i);
 assert.equal(p.asked.length,1);assert.match(await p.say('no I meant supply'),/Supply 12/);
});
test('correction replaces the pending side',async t=>{
 const p=await ready(t);assert.match(await p.say('other side'),/Supply 12/);await p.say(approve);
 assert.equal(p.layers.length,1);p.paint();assert.deepEqual(p.ops.find(o=>o[0]==='moveTo'),['moveTo',182,85]);
});
test('local edge and date evidence',async t=>{
 const p=await ready(t);assert.match(await p.say('what about a wick'),/close below 5.*wick alone/i);
 assert.match(await p.say('which candles'),/pivot .*U T C.*reviewed through.*U T C/i);
 assert.equal(p.asked.length,3);
});
test('cancellation retires engine approval',async t=>{
 const p=await ready(t);assert.match(await p.say('cancel zone preview'),/cancelled/i);
 assert.equal((await p.ask(approve)).ok,false);assert.equal(p.layers.length,0);
});
test('interrupt and replay before approval',async t=>{
 const p=await ready(t,true);await p.say(approve);p.late();await p.say(approve);assert.equal(p.layers.length,0);
 await p.say('read it back');await p.say(approve);assert.equal(p.layers.length,1);
});
test('interrupted preview can be corrected before approval',async t=>{
 const p=await ready(t,true);assert.match(await p.say('wait I meant supply'),/Supply 12/);p.late();
 await p.say(approve);assert.equal(p.layers.length,1);
});
for(const q of ['approve drawing?','can you approve drawing','please approve drawing','approve drawing then buy','approve drawing [noise]','yes','place an order','draw both sides'])test('block '+q,async t=>{
 const p=await ready(t);await p.say(q);assert.equal(p.asked.length,3);assert.equal(p.layers.length,0);
});
for(const change of ['panel','time','sample'])test('reject '+change,async t=>{
 const p=await ready(t);if(change==='panel')p.state.activeChart++;if(change==='time')p.expire();if(change==='sample')p.bars.at(-2).high++;
 await p.say(approve);assert.equal(p.layers.length,0);
});
test('invalid side correction cannot leave an old target approved',async t=>{
 const p=await scan(t,{close:4,low:3});await p.say('mark reviewed supply');await p.say('use demand');await p.say(approve);
 assert.equal(p.layers.length,0);
});

test('stop during preview cannot expose generic approval',async t=>{
 const p=await ready(t,true);await p.say('stop');p.late();await p.say(approve);
 assert.equal(p.layers.length,0);assert.equal(p.asked.length,3);
});
test('side-only short clip resolves a tied preview without approval',async t=>{
 const p=await scan(t);await p.say(mark);p.scheduled.get(260)?.();
 for(let i=0;i<30;i++)p.feed(.001,33);
 for(const x of [540,810,1090,970,720,810,690,520])p.feed(x/32768,x);
 for(let i=0;i<23;i++)p.feed(.001,33);
 p.requests.at(-1).finish('demand');await p.flush();assert.equal(p.asked.at(-1),'mark reviewed demand');
 assert.equal(p.layers.length,0);
});
test('combined staging and approval blocked',async t=>{
 const p=await scan(t);await p.say('mark reviewed demand and approve drawing');
 assert.equal(p.asked.length,1);assert.equal(p.layers.length,0);
});

test('punctuated questions use a single preview without changing the chart',async t=>{
 const p=await ready(t),before=p.asked.length;
 for(const [q,re] of [['Which edge?',/below 5/i],['Would a wick count?',/wick alone does not/i],
  ['Which candles?',/pivot.*close 10/i],['What was the close?',/close 10/i],['Which zone?',/demand from 5 to 8/i],
  ['Did it retest?',/reviewed retest/i],['Which panel?',/panel 1/i],['Did you draw it?',/not applied/i]])
  assert.match(await p.say(q),re,q);
 assert.equal(p.asked.length,before);assert.equal(p.layers.length,0);
 await p.say(approve);assert.equal(p.layers.length,1);
});
test('a question during playback cannot stand in for full review',async t=>{
 const p=await ready(t,true);await p.say('What was the close?');p.late();await p.say(approve);assert.equal(p.layers.length,0);
});
test('questions after a correction describe only the revised preview',async t=>{
 const p=await ready(t);await p.say('other side');
 assert.match(await p.say('which side?'),/supply from 12 to 15/i);
 assert.match(await p.say('was that a retest?'),/no confirmed/i);
 await p.say('which edge and approve drawing?');assert.equal(p.layers.length,0);
});

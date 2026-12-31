import {test} from 'node:test';
import assert from 'node:assert/strict';
import {talk35} from './helpers/talk.mjs';
const levels=[540,810,1090,970,720,810,690,520];
async function session(t){
 let now=1000,hold=false,late,preview=null;
 const chart={market:'xau',frame:'1h',ready:true,activeChart:1,layout:1};
 const heard=[];
 const p=await talk35(false,{frameSize:320,setup(w){w.Date=class extends Date{static now(){return now;}};},
  speechChart:()=>chart,zonePreview:()=>preview,ask:async q=>q==='show fib levels'?
   '0% at 120 / 38.2% at 104.72 / 50% at 100 / 61.8% at 95.28 / 100% at 80':
   q==='how wide is supply'?'Supply is three points wide. The high is twelve.':'The result is available.',
  player:{quiet(){},aloud(text,done){heard.push(text);if(hold){hold=false;late=done;}else done(true);return true;}}});
 t.after(()=>p.live.dispose());
 const say=async(q,freeze=false)=>{heard.length=0;hold=freeze;await p.voice(q);if(freeze)assert.ok(late);return heard.join(' ');};
 const quiet=n=>{for(let i=0;i<n;i++)p.feed(.001,33);};
 const begin=(xs=levels)=>{
  p.scheduled.get(260)?.();heard.length=0;quiet(30);
  for(const x of xs)p.feed(x/32768,x);quiet(23);
 };
 const quick=async(q,xs)=>{
  const count=p.requests.length;begin(xs);assert.equal(p.requests.length,count+1,q);
  p.requests.at(-1).finish(q);await p.flush();return heard.join(' ');
 };
 return {...p,chart,say,quick,begin,late:()=>late(true),heard,change:()=>preview={},expire:()=>now+=30000,
  async width(freeze=false){await say('give me a setup brief');await say('how wide is supply?',freeze);},
  async fib(freeze=false){await say('read fib level sixty one point eight',freeze);}};
}
test('bare side retains the width question and metric retains the new side',async t=>{
 const p=await session(t);await p.width();await p.say('Demand?');await p.say('Distance?');await p.say('And depth?');
 assert.deepEqual(p.asked.slice(2),['how wide is demand','distance to demand','how deep was the touch of demand']);
});
test('self correction selects only the final side',async t=>{
 const p=await session(t);await p.width();await p.say('Supply, sorry, demand');
 await p.say('No, clearance for supply');assert.deepEqual(p.asked.slice(2),['how wide is demand','how far did price close beyond supply']);
});
test('interrupt a spoken result and discard late completion',async t=>{
 const p=await session(t);await p.width(true);await p.say('Wait, I meant demand');
 const heard=p.heard.slice();p.late();await p.flush();
 assert.deepEqual(p.heard,heard);assert.deepEqual(p.asked.slice(2),['how wide is demand']);
});
test('interrupt a clarification to supply an explicit side',async t=>{
 const p=await session(t);await p.say('give me a setup brief');await p.say('how wide is some ply?',true);
 await p.say('No, I said supply');p.late();assert.deepEqual(p.asked.slice(1),['how wide is supply']);
});
test('brief 160 ms side answers the pending question',async t=>{
 const p=await session(t);await p.say('give me a setup brief');await p.say('how wide is some ply?');
 await p.quick('demand');assert.deepEqual(p.asked.slice(1),['how wide is demand']);
});
test('brief 180 ms metric keeps the selected side',async t=>{
 const p=await session(t);await p.width();await p.quick('depth',[...levels,900]);
 assert.deepEqual(p.asked.slice(2),['how deep was the touch of supply']);
});
test('an ambiguous side asks again without a request',async t=>{
 const p=await session(t);await p.width();assert.match(await p.say('the man'),/which side/i);
 assert.equal(p.asked.length,2);await p.quick('demand');assert.equal(p.asked.at(-1),'how wide is demand');
});
test('brief level and explicit repeat read the current preview',async t=>{
 const p=await session(t);await p.fib();assert.match(await p.quick('fifty'),/50 percent is at 100/i);
 assert.match(await p.say('that level again'),/50 percent is at 100/i);
 assert.deepEqual(p.asked,Array(3).fill('show fib levels'));
});
test('interrupt a percentage answer and correct the previous level',async t=>{
 const p=await session(t);await p.fib(true);assert.match(await p.say('no, 38.2 not 61.8'),/104.72/);
 p.late();assert.deepEqual(p.asked,['show fib levels','show fib levels']);
});
test('a mismatched correction asks instead of selecting a level',async t=>{
 const p=await session(t);await p.fib();assert.match(await p.say('38.2 not 50'),/repeat one complete/i);
 assert.equal(p.asked.length,1);
});
test('spoken repair discards the initial percentage',async t=>{
 const p=await session(t);await p.fib();assert.match(await p.say('fifty, sorry, thirty eight point two'),/104.72/);
 assert.equal(p.asked.length,2);
});
for(const q of ['approve drawing','demand then approve drawing','delete all drawings','yes','demand [noise]'])test('short audio cannot dispatch '+q,async t=>{
 const p=await session(t);await p.width();await p.quick(q);assert.equal(p.asked.length,2);
});
for(const event of ['panel','expiry','preview'])test('invalidate a brief answer during transcription on '+event,async t=>{
 const p=await session(t);await p.width();p.begin();
 if(event==='panel')p.chart.activeChart++;if(event==='expiry')p.expire();if(event==='preview')p.change();
 p.requests.at(-1).finish('demand');await p.flush();assert.equal(p.asked.length,2);
});
test('noise and unscoped brief clips are never uploaded',async t=>{
 const p=await session(t);p.begin();assert.equal(p.requests.length,0);await p.width();
 p.begin(Array(8).fill(680));p.begin(levels.slice(1));assert.equal(p.requests.length,2);
});
test('contextual questions use ordinary chart routing, not the setup preview callback',async t=>{
 const calls=[];
 const p=await talk35(false,{speechChart:()=>({ready:true,market:'xau',frame:'1h',layout:1,activeChart:1}),
  receipt:async(q,check)=>{
   calls.push([q,typeof check]);
   return {ok:true,text:'The result is ready.'};
  }});
 t.after(()=>p.live.dispose());
 for(const q of ['give me a setup brief','how wide is supply','demand','preview fib from support two to resistance one',
  'read fib level 61.8%','connect support two to resistance one'])await p.voice(q);
 assert.deepEqual(calls,['check for a trade setup','how wide is supply','how wide is demand','preview fib from support 2 to resistance 1','show fib levels','connect support 2 to resistance 1'].map(q=>[q,'undefined']));
});
test('a word from active playback is not a fresh side request',async t=>{
 const p=await session(t);await p.width(true);await p.say('Supply');assert.equal(p.asked.length,2);
});
test('mixed follow-up after an answer never becomes approval',async t=>{
 const p=await session(t);await p.width();assert.match(await p.say('demand then approve drawing'),/nothing was applied/i);
 assert.equal(p.asked.length,2);
});

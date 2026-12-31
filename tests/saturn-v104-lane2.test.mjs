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

const missed="that's not what I meant";
test('one local question recalls both slots',async t=>{
 const p=await session(t);await p.width();const msg=await p.say(missed);
 assert.match(msg,/supply width/i);assert.equal(msg.split('?').length,2);assert.equal(p.asked.length,2);
});
test('side clarification keeps width through a short reply',async t=>{
 const p=await session(t);await p.width();await p.say('you misheard me');
 assert.match(await p.say('the side'),/for width/i);await p.quick('demand');
 assert.deepEqual(p.asked.slice(2),['how wide is demand']);
});
test('metric clarification keeps supply',async t=>{
 const p=await session(t);await p.width();assert.match(await p.say('wrong measurement'),/check for supply/i);
 await p.say('I wanted distance');assert.deepEqual(p.asked.slice(2),['distance to supply']);
});
test('inline correction of both fields',async t=>{
 const p=await session(t);await p.width();await p.say('you misheard me, I meant demand depth');
 assert.deepEqual(p.asked.slice(2),['how deep was the touch of demand']);
});
test('complete rephrased question',async t=>{
 const p=await session(t);await p.width();await p.say(missed);await p.say('how far are we from demand?');
 assert.deepEqual(p.asked.slice(2),['distance to demand']);
});
test('interruption of original does not speak the abandoned tail',async t=>{
 const p=await session(t);await p.width(true);assert.match(await p.say(missed),/supply width/i);
 const heard=p.heard.slice();p.late();await p.flush();assert.deepEqual(p.heard,heard);
 await p.say('the other side');assert.deepEqual(p.asked.slice(2),['how wide is demand']);
});
test('interrupt clarification and ignore obsolete callback',async t=>{
 const p=await session(t);await p.width();await p.say('you heard me wrong',true);
 await p.say('I meant demand');p.late();assert.deepEqual(p.asked.slice(2),['how wide is demand']);
});
test('do not repeat the rejected reading',async t=>{
 const p=await session(t);await p.width();await p.say(missed);await p.say('supply');
 assert.equal(p.asked.length,2);await p.say('distance');assert.equal(p.asked.at(-1),'distance to supply');
});
test('uncertain side gets a narrower prompt',async t=>{
 const p=await session(t);await p.width();await p.say(missed);assert.match(await p.say('supply or demand'),/which side/i);
 await p.say('distance');assert.equal(p.asked.length,2);
});
test('fib repair requires a distinct complete level',async t=>{
 const p=await session(t);await p.fib();assert.match(await p.say('you misheard me'),/which Fibonacci percentage/i);
 await p.say('same level');await p.say('fifty or sixty');assert.equal(p.asked.length,1);
 assert.match(await p.say('the fib level was fifty'),/50 percent is at 100/i);
 assert.deepEqual(p.asked,['show fib levels','show fib levels']);
});
for(const q of ['approve drawing','demand then delete everything','yes','demand [noise]','save rsi preset London'])test('no dispatch for '+q,async t=>{
 const p=await session(t);await p.width();await p.say(missed);await p.say(q);assert.equal(p.asked.length,2);
 await p.say('demand');assert.deepEqual(p.asked.slice(2),['how wide is demand']);
});
for(const reason of ['time','panel','preview'])test('invalidate on '+reason,async t=>{
 const p=await session(t);await p.width();await p.say(missed);
 if(reason==='time')p.expire();if(reason==='panel')p.chart.activeChart++;if(reason==='preview')p.change();
 await p.say('demand');assert.equal(p.asked.length,2);
});


test('signed and fractional fragments stay unselected',async t=>{
 const p=await session(t);await p.fib();await p.say('you misheard me, -50');await p.say('.50');
 assert.equal(p.asked.length,1);
});
test('new question after correction uses the revised side',async t=>{
 const p=await session(t);await p.width();await p.say('wrong side');await p.say('I meant demand');
 await p.say('depth');assert.deepEqual(p.asked.slice(2),['how wide is demand','how deep was the touch of demand']);
});
test('cancel leaves no repair for a short clip',async t=>{
 const p=await session(t);await p.width();await p.say(missed);await p.say('cancel');
 const before=p.requests.length;p.begin();assert.equal(p.requests.length,before);
});

for(const [phrase,expected] of [
 ['not supply, demand','how wide is demand'],
 ['not the width but the distance','distance to supply'],
 ['not width I meant depth','how deep was the touch of supply'],
 ['not demand, supply',null],
 ['not distance, depth',null],
 ['not supply, demand or supply',null],
 ['not width, distance then approve',null]
]){
 test('spoken rejection during clarification '+phrase,async t=>{
  const p=await session(t);await p.width();await p.say(missed);await p.say(phrase);
  assert.deepEqual(p.asked.slice(2),expected?[expected]:[]);
 });
}

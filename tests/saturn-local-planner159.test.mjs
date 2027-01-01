import test from 'node:test';
import assert from 'node:assert/strict';
import P from '../assets/saturn-planner.js';

async function preview(t){
  let now=1800000000000;
  const bars=Array.from({length:150},(_,i)=>({time:now/1000-(150-i)*3600,open:99,high:101,low:98,close:100}));
  const state={activeChart:1,market:'xau',frame:'1h',layout:2,ready:true};
  const writes=[];
  const env={now:()=>now,chartState:()=>state,
    drawingChart:()=>({market:()=>state.market,interval:()=>state.frame,bars:()=>bars}),
    deskCan:()=>false,desk:async a=>writes.push(a),candles:async()=>bars};
  const items=[10,20,30,40].map(n=>({kind:'ma',type:'ema',n}));
  let last=(await P.propose(env,{items})).text;
  assert.match(last,/EMA 10.*EMA 20.*EMA 30.*EMA 40/s);
  t.after(()=>assert.deepEqual(writes,[]));
  return {
    async say(q,re){
      P.routeReview(q,env,last);
      const reply=await P.turn(q,env).run();
      assert.match(reply.text,re,q);
      last=reply.text;
      return reply;
    },
    owns:q=>P.ownsReview(q,env,last),
    advance:n=>now+=n,state
  };
}

test('answer later slots first, revise shorthand and keep untouched values',async t=>{
  const p=await preview(t);
  await p.say('change steps 3 and 1 and 2 and 4 to EMA 50 and 60',/What should replace step 2/);
  assert.ok(p.owns('for step four use EMA 70'));
  await p.say('for step four use EMA 70',/step 4 to ema 70.*replace step 2/i);
  await p.say('actually change the third step to SMA 55',/step 3 to sma 55.*step 1 to ema 60.*step 4 to ema 70/i);
  await p.say('keep the rest',/EMA 60.*EMA 20.*SMA 55.*EMA 70/s);
});

test('restore only pending answers and discard the abandoned redo branch',async t=>{
  const p=await preview(t);
  await p.say('set steps 1 through 4 to EMA 50',/replace step 2/);
  await p.say('step 4 use EMA 85',/step 4 to ema 85/i);
  await p.say('leave step 2 unchanged',/keep step 2.*replace step 3/);
  await p.say('undo my last answer',/step 4 to ema 85.*replace step 2/);
  await p.say('redo my last answer',/keep step 2.*replace step 3/);
  await p.say('undo my last answer',/replace step 2/);
  await p.say('clear my answer for step 4',/replace step 2/);
  await p.say('redo my last answer',/No pending answer/);
  await p.say('60 and 70 and 80',/EMA 50.*EMA 60.*EMA 70.*EMA 80/s);
});

test('reject wrong slots and collisions without losing prior corrections',async t=>{
  const p=await preview(t);
  await p.say('set steps 1 and 3 to EMA 50',/replace step 3/);
  await p.say('for step 2 use SMA 35',/covers steps 1, 3/);
  await p.say('50',/repeat a drawing/);
  await p.say('what do you have so far',/step 1 to ema 50.*replace step 3/i);
  await p.say('step 1 to 55',/step 1 to ema 55/i);
  await p.say('keep this one',/EMA 55.*EMA 20.*EMA 30.*EMA 40/s);
});

test('answer edits cannot renew the original two minute window or change a different chart',async t=>{
  const p=await preview(t);
  await p.say('set steps 1 through 4 to EMA 50',/replace step 2/);
  p.advance(119000);
  await p.say('step 4 use EMA 65',/step 4 to ema 65/i);
  p.advance(1000);
  assert.equal(p.owns('keep the rest'),false);
  await p.say('approve',/corrected steps/);
  const f=await preview(t);
  await f.say('set steps 1 and 2 to EMA 50',/replace step 2/);
  f.state.activeChart=2;
  await f.say('keep the rest',/preview changed/i);
});

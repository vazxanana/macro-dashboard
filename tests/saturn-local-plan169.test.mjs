import test from 'node:test';
import assert from 'node:assert/strict';
import P from '../assets/saturn-planner.js';

async function pending(t,request='set steps 3 and 1 and 2 and 4 to EMA 50 and 60'){
  let now=1800000000000;
  const bars=Array.from({length:150},(_,i)=>({time:now/1000-(150-i)*3600,open:99,high:101,low:98,close:100}));
  const writes=[];
  const env={now:()=>now,chartState:()=>({activeChart:1,market:'xau',frame:'1h',layout:2,ready:true}),
    drawingChart:()=>({market:()=>'xau',interval:()=>'1h',bars:()=>bars}),
    deskCan:()=>false,desk:async a=>writes.push(a),candles:async()=>bars};
  const items=[10,20,30,40].map(n=>({kind:'ma',type:'ema',n}));
  let last=(await P.propose(env,{items})).text;
  t.after(()=>assert.deepEqual(writes,[]));
  const owns=q=>P.ownsReview(q,env,last);
  async function say(q,re){
    P.routeReview(q,env,last);
    last=(await P.turn(q,env).run()).text;
    assert.match(last,re,q);
  }
  await say(request,/What should replace step/);
  return {say,owns,advance:n=>now+=n};
}

test('retarget a dictated answer without changing chart order',async t=>{
  const {say,owns}=await pending(t);
  assert.ok(owns('I meant step four, not step one'));
  await say('I meant step four, not step one',/step 3 to ema 50.*step 4 to ema 60.*replace step 1/i);
  await say('which steps are still open?',/waiting for step 1, step 2/);
  await say('move my answer from step 3 to step 2',/step 2 to ema 50.*replace step 3/i);
  await say('keep the rest',/EMA 10.*EMA 50.*EMA 30.*EMA 60/s);
});

test('exchange two answers as one reversible correction',async t=>{
  const {say}=await pending(t);
  await say('move my answer for step 1 to step 3',/already has an answer/);
  await say('swap answers for steps 1 and 3',/step 3 to ema 60.*step 1 to ema 50/i);
  await say('undo my last answer',/step 3 to ema 50.*step 1 to ema 60/i);
  await say('redo my last answer',/step 3 to ema 60.*step 1 to ema 50/i);
  await say('keep the rest',/EMA 50.*EMA 20.*EMA 60.*EMA 40/s);
});

test('reject unselected steps, empty sources and unchanged destinations',async t=>{
  const {say}=await pending(t,'set steps 1 and 3 and 4 to EMA 30');
  await say('I meant step 2 not 1',/covers steps 1, 3, 4/);
  await say('I meant step 1 not 1',/different steps/);
  await say('swap answers for steps one and four',/no answer yet for step 4/);
  await say('I meant step 3 not 1',/kept your previous answers/);
  await say('which steps are left?',/waiting for step 3, step 4/);
});

test('an explicit keep remains protected and transfers expire on the original clock',async t=>{
  const {say,owns,advance}=await pending(t);
  await say('leave step 2 unchanged',/keep step 2/);
  await say('I meant step 2 not step 1',/already has an answer/);
  advance(119000);
  await say('swap my answers for steps 1 and 2',/keep step 1.*step 2 to ema 60/i);
  advance(1000);
  assert.equal(owns('move my answer from step 2 to step 4'),false);
});

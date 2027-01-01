import test from 'node:test';
import assert from 'node:assert/strict';
import P from '../assets/saturn-planner.js';

async function setup(){
  const st={market:'xau',frame:'1h',activeChart:1,layout:1,ready:true};
  const feed={count:30,reads:0};
  const bars=()=>{
    feed.reads++;
    return Array.from({length:feed.count},(_,i)=>({time:i*3600,open:100,high:110,low:90,close:100}));
  };
  const env={now:()=>feed.now??36e7,chartState:()=>({...st}),deskCan:()=>true,
    drawingChart:()=>({market:()=>st.market,interval:()=>st.frame,bars}),
    desk:async()=>bars(),previewHintsAllowed:()=>false};
  await P.propose(env,{items:[10,40,80].map(n=>({kind:'ma',type:'ema',n}))});
  return {feed,st,env,ask:q=>P.turn(q,env).run()};
}

async function retried(){
  const p=await setup();
  p.feed.count=50;
  await p.ask('retry blocked steps');
  return p;
}

test('retry result numbers survive category filtering and differ from executable step numbers',async()=>{
  const p=await retried(),reads=p.feed.reads;
  assert.match((await p.ask('which steps are still blocked?')).text,/Result 2 • Still blocked — EMA 80/);
  const r=await p.ask('explain retry result one');
  assert.match(r.text,/Recovered — EMA 40.*Ready as preview step 2/s);
  assert.equal(P.ownsReview('which preview step is it?',p.env,r.text),true);
  assert.match((await p.ask('which preview step is it?')).text,/preview step 2/);
  assert.equal(p.feed.reads,reads);
});

test('retry focus tracks shortages and navigates both ways without re-reading the chart',async()=>{
  const p=await retried(),reads=p.feed.reads;
  await p.ask('first retry result');
  const blocked=await p.ask('next blocked result');
  assert.match(blocked.text,/EMA 80.*no executable preview step.*50 of 80.*Need 30 more.*Shortfall fell by 20/s);
  assert.match((await p.ask('next result')).text,/No next retry result/);
  assert.match((await p.ask('what does that one still need?')).text,/Need 30 more/);
  assert.match((await p.ask('previous recovered result')).text,/EMA 40/);
  assert.equal(p.feed.reads,reads);
});

test('latest retry compares only with the immediate predecessor',async()=>{
  const p=await retried();
  p.feed.count=20;
  await p.ask('retry blocked steps');
  assert.match((await p.ask('first blocked retry result')).text,/Newly blocked — EMA 40.*Need 20 more/s);
  assert.match((await p.ask('last blocked retry result')).text,/EMA 80.*Shortfall grew by 30/s);
  assert.equal((await p.ask('retry result 3')).ok,false);
});

test('retry references require the latest reply and expire even after selection',async()=>{
  const p=await retried();
  const r=await p.ask('show retry result 2');
  assert.equal(P.ownsReview('what does it need?',p.env,'Other topic'),false);
  assert.equal(P.ownsReview('what does it need?',p.env,r.text),true);
  const pending=P.turn('what does it need?',p.env);
  p.feed.now=36e7+120000;
  assert.match((await pending.run()).text,/selection expired/);
});

test('reject chart changes, superseded turns and refreshes without retry evidence',async()=>{
  const p=await retried();
  const pending=P.turn('retry result 1',p.env);
  await p.ask('show retry results');
  assert.equal((await pending.run()).ok,false);
  const moved=P.turn('retry result 2',p.env);
  p.st.activeChart=2;
  assert.match((await moved.run()).text,/chart or saved plan changed/);
  p.st.activeChart=1;
  await p.ask('show the preview');
  assert.match((await p.ask('retry result two')).text,/No retry to compare/);
});

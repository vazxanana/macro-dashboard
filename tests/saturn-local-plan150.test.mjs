import test from 'node:test';
import assert from 'node:assert/strict';
import P from '../assets/saturn-planner.js';

async function fixture(mixed=false){
  const st={market:'xau',frame:'1h',activeChart:1,layout:1,ready:true};
  const feed={count:20,reads:0,now:360000000};
  const bars=(tf='1h')=>{
    feed.reads++;
    return Array.from({length:tf==='4h'?20:feed.count},(_,i)=>({
      time:i*(tf==='4h'?14400:3600),open:100,high:110,low:90,close:100
    }));
  };
  const env={now:()=>feed.now,chartState:()=>({...st}),deskCan:()=>true,
    drawingChart:()=>({market:()=>st.market,interval:()=>st.frame,bars}),
    desk:async({tf})=>bars(tf),previewHintsAllowed:()=>false};
  const items=[10,30,50,80].map(n=>({kind:'ma',type:'ema',n}));
  if(mixed)items.at(-1).frame='4h';
  await P.propose(env,{items});
  const ask=q=>P.turn(q,env).run();
  feed.count=40;
  await ask('retry blocked steps');
  return {feed,st,env,ask};
}
test('recovered calculations are renumbered in a separately approvable preview',async()=>{
  const p=await fixture();
  assert.equal(P.ownsReview('preview only recovered steps',p.env,''),true);
  const r=await p.ask('preview only recovered steps');
  assert.match(r.text,/Nothing is drawn yet.*Step 2 → 1 EMA 30.*EMA 10 \(stayed ready\).*EMA 50 \(blocked\).*undo.*approve/s);
  assert.match((await p.ask('what is ready?')).text,/1 ready, 0 blocked.*1\. EMA 30/s);
  await p.ask('undo');
  assert.match((await p.ask('what is ready?')).text,/2 ready, 2 blocked/);
});
test('questions leave the original retry and feed untouched',async()=>{
  const p=await fixture(),reads=p.feed.reads;
  assert.match((await p.ask('preview independent steps?')).text,/Step 1 → 1 EMA 10.*Step 2 → 2 EMA 30.*Preview unchanged/s);
  assert.equal(p.feed.reads,reads);
  await p.ask('preview only still ready steps');
  assert.match((await p.ask('what is ready?')).text,/1 ready, 0 blocked.*1\. EMA 10/s);
});
test('independent steps omit a confluence even when all calculations are available',async()=>{
  const p=await fixture();
  await P.propose(p.env,{items:[{kind:'range',n:10},{kind:'range',n:15},{kind:'confluence'}]});
  const result=await p.ask('preview independent steps');
  assert.match(result.text,/Left out .*requires level sources/);
  assert.match((await p.ask('what is ready?')).text,/2 ready, 0 blocked/);
});
test('failed recalculation does not leave approval of the original implicit',async()=>{
  const p=await fixture();
  p.feed.count=20;
  assert.match((await p.ask('preview recovered steps')).text,/kept the original preview/);
  assert.match((await p.ask('approve')).text,/keep current steps/);
});
test('require an explicit retry and reject stale preview commands',async()=>{
  const p=await fixture();
  const held=P.turn('preview recovered steps',p.env);
  await p.ask('show the preview');
  assert.match((await held.run()).text,/preview changed/);
  assert.match((await p.ask('preview recovered steps')).text,/Retry the blocked steps first/);
  p.st.activeChart=2;
  assert.match((await p.ask('preview independent steps')).text,/chart changed/);
});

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

test('independent review includes unchanged ready steps and stable retry labels',async()=>{
  const p=await fixture(),reads=p.feed.reads;
  const r=await p.ask('what can proceed independently?');
  assert.match(r.text,/Step 1 — EMA 10 \(stayed ready\).*Step 2 — EMA 30 \(recovered in result 1\).*preview only the ready steps/s);
  assert.equal(p.feed.reads,reads);
});

test('thresholds use totals and separate observed shortages from forecast success',async()=>{
  const p=await fixture(),reads=p.feed.reads;
  assert.match((await p.ask('show recovery order')).text,/50 total closed candles.*10 more.*80 total closed candles.*40 more.*covers all 2/s);
  const r=await p.ask('would 60 candles be enough?');
  assert.match(r.text,/EMA 50 meets the length check.*EMA 80 still needs 20 more.*must be rechecked/s);
  assert.equal(p.feed.reads,reads);
});

test('focused shared threshold preserves selection and distinguishes recovered results',async()=>{
  const p=await fixture();
  const r=await p.ask('explain retry result three');
  assert.equal(P.ownsReview('what else would that help?',p.env,r.text),true);
  const t=await p.ask('what else would that help?');
  assert.match(t.text,/80 closed 1h candles.*EMA 50 meets.*EMA 80 meets/s);
  assert.match((await p.ask('what does it need?')).text,/Need 40 more/);
  await p.ask('retry result one');
  assert.match((await p.ask('which steps share its blocker?')).text,/already recovered/);
});

test('do not pool different frames or silently choose a candle budget',async()=>{
  const p=await fixture(true);
  assert.match((await p.ask('would 80 candles be enough?')).text,/Name the timeframe/);
  assert.match((await p.ask('would 80 closed 4h candles be enough?')).text,/EMA 80 meets.*Outside this calculation.*EMA 50/s);
  assert.match((await p.ask('show recovery order')).text,/different timeframes are separate/);
});

test('reject stale selections, chart changes and unbound retry questions',async()=>{
  const p=await fixture();
  await p.ask('retry result two');
  const held=P.turn('what else would it cover?',p.env);
  p.feed.now+=120000;
  assert.match((await held.run()).text,/selection expired/);
  const pending=P.turn('show recovery order',p.env);
  p.st.activeChart=2;
  assert.match((await pending.run()).text,/chart or saved plan changed/);
  p.st.activeChart=1;
  await p.ask('show the preview');
  assert.match((await p.ask('show recovery order')).text,/No retry to compare/);
});

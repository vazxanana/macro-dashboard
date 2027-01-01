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
  const env={now:()=>36e7,chartState:()=>({...st}),deskCan:()=>true,
    drawingChart:()=>({market:()=>st.market,interval:()=>st.frame,bars}),
    desk:async()=>bars(),previewHintsAllowed:()=>false};
  await P.propose(env,{items:[10,40,80].map(n=>({kind:'ma',type:'ema',n}))});
  return {feed,st,env,ask:q=>P.turn(q,env).run()};
}

test('saved retry explains both recovery and ongoing shortages without another feed read',async()=>{
  const p=await setup();
  assert.match((await p.ask('show retry results')).text,/No retry to compare/);
  p.feed.count=50;
  const preview=await p.ask('retry blocked steps');
  const q='What changed after the retry?';
  assert.equal(P.ownsReview(q,p.env,preview.text),true);
  const reads=p.feed.reads;
  const r=await p.ask(q);
  assert.match(r.text,/Recovered — EMA 40: .*30 closed 1h candles.*→ ready .*50 closed 1h candles/);
  assert.match(r.text,/Still blocked — EMA 80/);
  assert.doesNotMatch(r.text,/EMA 10/);
  assert.doesNotMatch((await p.ask('which steps recovered?')).text,/EMA 80/);
  assert.doesNotMatch((await p.ask('which steps are still blocked?')).text,/EMA 40/);
  assert.equal(p.feed.reads,reads);
});

test('a second retry compares against its immediate predecessor and warns about lost steps',async()=>{
  const p=await setup();
  p.feed.count=50;
  await p.ask('retry blocked steps');
  p.feed.count=20;
  assert.match((await p.ask('retry blocked steps')).text,/newly blocked — EMA 40/i);
  const r=await p.ask('which steps became blocked?');
  assert.match(r.text,/Newly blocked — EMA 40: ready .*50 closed 1h candles.*→ .*20 closed 1h candles/);
  assert.doesNotMatch(r.text,/EMA 80/);
  const pending=P.turn('compare retry results',p.env);
  p.st.activeChart=2;
  assert.match((await pending.run()).text,/chart or saved plan changed/);
});

test('ordinary refreshes do not inherit retry claims',async()=>{
  const p=await setup();
  await p.ask('retry blocked steps');
  await p.ask('show the preview');
  assert.match((await p.ask('show retry results')).text,/No retry to compare/);
});

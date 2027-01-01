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
test('include blocked calculation IDs and inspect a hypothetical edit without reading data',async()=>{
  const p=await fixture(),reads=p.feed.reads;
  assert.equal(P.ownsReview('list calculations',p.env,''),true);
  assert.match((await p.ask('list calculations')).text,/Calculation 1 .*EMA 10 .*step 1.*Calculation 3 .*EMA 50 .*blocked/s);
  assert.match((await p.ask('change calculation three to twenty?')).text,/EMA 50 → EMA 20.*No new data/s);
  assert.equal(p.feed.reads,reads);
  assert.match((await p.ask('change calculation three to twenty')).text,/Nothing is drawn yet.*EMA 50 → EMA 20.*approve/s);
  assert.match((await p.ask('list calculations')).text,/Calculation 3 .*EMA 20 .*step 3/);
  await p.ask('undo');
  assert.match((await p.ask('list calculations')).text,/Calculation 3 .*EMA 50 .*blocked/);
});
test('use the order of named and numbered selections and avoid sequential replacement conflicts',async()=>{
  const p=await fixture();
  assert.match((await p.ask('change calculations EMA 30 and one to ten and thirty respectively')).text,/EMA 30 → EMA 10.*EMA 10 → EMA 30/s);
  assert.match((await p.ask('replace calculations three through four with EMA 12 and SMA 15')).text,/EMA 50 → EMA 12.*EMA 80 → SMA 15/s);
});
test('incomplete or duplicate corrections hold approval and do not partially revise',async()=>{
  for(const q of ['change calculations one and two to 15','replace calculations one and EMA 10 with 15 and 20','change calculation one to 30','set calculation one to 12 and approve']){
    const p=await fixture(),reads=p.feed.reads;
    assert.match((await p.ask(q)).text,/Preview unchanged/);
    assert.equal(p.feed.reads,reads);
    assert.match((await p.ask('approve')).text,/keep current steps/);
  }
});
test('a failed recalculation and superseded edits cannot change the pending preview',async()=>{
  const p=await fixture();
  assert.match((await p.ask('change calculations one and two to 20 and 200')).text,/No replacements made/);
  assert.match((await p.ask('approve')).text,/keep current steps/);
  await p.ask('keep current steps');
  const queued=P.turn('change calculation one to 11',p.env);
  await p.ask('list calculations');
  assert.equal((await queued.run()).ok,false);
  assert.match((await p.ask('list calculations')).text,/EMA 10 .*step 1/);
});
test('narrowed previews retain original IDs and edits survive restoration',async()=>{
  const p=await fixture();
  await p.ask('preview recovered steps');
  assert.match((await p.ask('list calculations')).text,/Calculation 2 .*EMA 30 .*step 1/);
  assert.match((await p.ask('change calculation two to 20')).text,/EMA 30 → EMA 20/);
  await p.ask('restore omitted step one');
  assert.match((await p.ask('list calculations')).text,/EMA 10 .*step 1.*EMA 20 .*step 2/s);
});
test('derived overlaps cannot be overwritten as source corrections',async()=>{
  const p=await fixture();
  await P.propose(p.env,{items:[{kind:'range',n:10},{kind:'ma',type:'ema',n:20},{kind:'confluence'}]});
  assert.match((await p.ask('change calculation three to EMA 30')).text,/overlap is derived/);
  assert.match((await p.ask('change calculation two to EMA 12?')).text,/dependent overlap must be recalculated/);
});

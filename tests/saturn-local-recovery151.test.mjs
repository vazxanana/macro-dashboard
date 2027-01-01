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
test('omission numbers use original calculations and questions never refresh feeds',async()=>{
  const p=await fixture();
  await p.ask('preview recovered steps');
  const reads=p.feed.reads;
  assert.equal(P.ownsReview('what did we leave out?',p.env,''),true);
  const list=await p.ask('what did we leave out?');
  assert.match(list.text,/Omitted 1 .*EMA 10.*Omitted 3 .*EMA 50.*Omitted 4 .*EMA 80/s);
  assert.doesNotMatch(list.text,/Omitted 2 /);
  assert.match((await p.ask('restore omitted step three?')).text,/EMA 50.*Nothing applied/s);
  assert.equal(p.feed.reads,reads);
});
test('select one omitted item, preserve ordering and undo to the smaller preview',async()=>{
  const p=await fixture();
  await p.ask('preview recovered steps');
  const r=await p.ask('restore omitted step one');
  assert.match(r.text,/Nothing is drawn yet.*omitted 1 → step 1 EMA 10.*approve/s);
  assert.match((await p.ask('show omitted steps')).text,/Omitted 3 .*EMA 50/);
  await p.ask('undo');
  assert.match((await p.ask('show omitted steps')).text,/Omitted 1 .*EMA 10/);
});
test('recheck reports work without adding it, then restore only available items',async()=>{
  const p=await fixture();
  await p.ask('preview independent steps');
  p.feed.count=60;
  assert.match((await p.ask('recheck omitted steps')).text,/EMA 50.*ready in the full plan.*EMA 80/s);
  assert.match((await p.ask('what is ready?')).text,/2 ready, 0 blocked/);
  assert.match((await p.ask('preview ready omitted steps')).text,/omitted 3 → step 3 EMA 50/);
  assert.match((await p.ask('what is ready?')).text,/3 ready, 0 blocked/);
  assert.match((await p.ask('show omitted steps')).text,/Omitted 4 .*EMA 80/);
});
test('failed restoration blocks approval of the untouched subset',async()=>{
  const p=await fixture();
  await p.ask('preview independent steps');
  assert.match((await p.ask('restore omitted step four')).text,/EMA 80 is unavailable.*keep current steps/s);
  assert.match((await p.ask('approve')).text,/keep current steps/);
});
test('superseded restorations and changed panels refuse to reuse stale measurements',async()=>{
  const p=await fixture();
  await p.ask('preview independent steps');
  const command=P.turn('restore omitted step three',p.env);
  await p.ask('show the preview');
  assert.match((await command.run()).text,/preview changed/);
  p.st.activeChart=2;
  assert.match((await p.ask('recheck omitted steps')).text,/chart or preview changed/);
});

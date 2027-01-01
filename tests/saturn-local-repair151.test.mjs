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
test('questions and mixed named selections retain original order and read no new feed',async()=>{
  const p=await fixture();
  await p.ask('preview recovered steps');
  const reads=p.feed.reads;
  assert.equal(P.ownsReview('restore omitted steps EMA 50 and one?',p.env,''),true);
  const report=await p.ask('restore omitted steps EMA 50 and one?');
  assert.match(report.text,/Omitted 1 .*EMA 10.*Omitted 3 .*EMA 50.*Nothing applied/s);
  assert.equal(p.feed.reads,reads);
  p.feed.count=60;
  const changed=await p.ask('restore omitted calculations EMA 50, EMA 10');
  assert.match(changed.text,/Nothing is drawn yet.*omitted 1 → step 1 EMA 10.*omitted 3 → step 3 EMA 50.*approve/s);
  assert.match((await p.ask('show omitted steps')).text,/Omitted 4 .*EMA 80/);
  await p.ask('undo');
  assert.match((await p.ask('show omitted steps')).text,/Omitted 1 .*Omitted 3 .*Omitted 4 /s);
});
test('a range must be fully available, with no partial restoration',async()=>{
  const p=await fixture();
  await p.ask('preview independent steps');
  p.feed.count=60;
  assert.match((await p.ask('restore omitted steps three through four')).text,/Calculation 4 EMA 80 is unavailable.*No calculations were added/s);
  assert.match((await p.ask('approve')).text,/keep current steps/);
  await p.ask('keep current steps');
  p.feed.count=100;
  assert.match((await p.ask('restore omitted steps 3 to 4')).text,/omitted 3 → step 3.*omitted 4 → step 4/s);
});
test('invalid references never result in a subset or an implicit approval',async()=>{
  for(const [q,err] of [['3 and EMA 50',/more than once/],['three and two',/already in/],['four through three',/ascending ranges/],['3,',/exact calculation name/],['three and approve',/exact calculation name/]]){
    const p=await fixture();
    await p.ask('preview independent steps');
    const reads=p.feed.reads;
    assert.match((await p.ask('restore omitted steps '+q)).text,err);
    assert.equal(p.feed.reads,reads);
    assert.match((await p.ask('approve')).text,/keep current steps/);
  }
});
test('an incomplete overlap names the missing calculations before a new feed read',async()=>{
  const p=await fixture();
  await P.propose(p.env,{items:[{kind:'range',n:10},{kind:'ma',type:'ema',n:50},{kind:'ma',type:'ema',n:80},{kind:'confluence'}]});
  await p.ask('preview independent steps');
  const reads=p.feed.reads;
  assert.match((await p.ask('restore omitted steps two and four?')).text,/Still missing.*3 EMA 80.*restore omitted steps 2, 3, 4/s);
  assert.match((await p.ask('restore omitted steps two and four')).text,/Still missing.*3 EMA 80.*unchanged/s);
  assert.equal(p.feed.reads,reads);
});
test('superseded grouped commands are stale before any feed request',async()=>{
  const p=await fixture();
  await p.ask('preview independent steps');
  const command=P.turn('restore omitted steps three and four',p.env);
  await p.ask('show omitted steps');
  const reads=p.feed.reads;
  assert.match((await command.run()).text,/preview changed/);
  assert.equal(p.feed.reads,reads);
});

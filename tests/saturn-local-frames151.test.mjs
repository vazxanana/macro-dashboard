import test from 'node:test';
import assert from 'node:assert/strict';
import M from '../assets/saturn-mtf.js';

async function saved({revise=false,advance=901}={}){
  const start=1800000000;
  let now=start-1,panel=1,calls=0;
  function bars(f){
    calls++;
    const step={'5m':300,'15m':900,'1h':3600}[f];
    return Array.from({length:85},(_,i)=>{
      const end=start+(i-81)*step;
      const close=f==='5m'?({0:95,300:94,600:97,900:102})[end-start]??102:end===start?107:102;
      return {time:end-step,open:101,high:110,low:revise&&now>=start&&end===start-step?92:93,close};
    });
  }
  const env={now:()=>now*1000,chartState:()=>({activeChart:panel,ready:true,market:'xau',frame:'5m'}),
    drawingChart:()=>({market:()=>'xau',interval:()=>'5m',bars:()=>bars('5m'),fmt:String,replay:()=>false}),
    candles:(_,f)=>bars(f),
    engine:b=>{
      const up=b[1].time-b[0].time===300;
      return {last:{breakIdx:b.length-1,level:up?100:103},trend:up?1:-1,
        prot:{p:up?(now<start?95:96):(now<start?106:105),i:30},ext:{p:up?110:93,i:75}};
    }};
  const ask=q=>M.turn(q,env).run();
  await ask('Do M15 and M5 agree? Where are support and demand and what invalidates it?');
  if(advance){now+=advance;await ask('what changed?');}
  await ask('why did M15 and M5 disagree?');
  calls=0;
  return {ask,env,calls:()=>calls,move:()=>panel++};
}
test('timeline numbers both timeframes by close time, grouping labels on the same candle',async()=>{
  const p=await saved();
  assert.match((await p.ask('list old level events')).text,/6 event candles.*Event 1 .*M15 closed 107.*Event 2 .*M5 closed 95.*closed on edge.*Event 3 .*M5 closed 94/s);
  assert.match((await p.ask('inspect old level event two')).text,/M5 old floor 95.*Open 101, high 110, low 93, close 95/s);
  assert.match((await p.ask('next old level break')).text,/Event 3 .*M5 closed 94/s);
  assert.match((await p.ask('next old level return')).text,/Event 4 .*returned to original side/s);
  assert.equal(p.calls(),0);
});
test('overlap excludes touching endpoints and makes no intrabar order claim',async()=>{
  const p=await saved();
  await p.ask('first old level event');
  assert.match((await p.ask('what else closed at the same time?')).text,/1 other-frame event candle closed at the same time.*M5 closed 95/s);
  assert.match((await p.ask('compare old level events one and two')).text,/closed together.*300 seconds.*cannot establish/s);
  assert.match((await p.ask('compare old level events two and three')).text,/Event 2 closed first by 300 seconds.*0 seconds/s);
  await p.ask('last M15 old level event');
  assert.match((await p.ask('which events overlapped it?')).text,/3 other-frame event candles overlapped.*Event 3 .*Event 4 .*Event 6 /s);
  assert.equal(p.calls(),0);
});
test('invalid navigation retains the selection and a queued event cannot override a later selection',async()=>{
  const p=await saved();
  const earlier=M.turn('old level event 3',p.env);
  await p.ask('last old level event');
  assert.equal((await earlier.run()).ok,false);
  assert.equal((await p.ask('next old level event')).ok,false);
  assert.match((await p.ask('this old level event')).text,/Event 6 /);
  assert.equal((await p.ask('first H1 old level event')).ok,false);
  assert.equal((await p.ask('compare old level events one and one')).ok,false);
  assert.equal(p.calls(),0);
});
test('source revisions, panel changes and missing comparison are rejected',async()=>{
  const p=await saved({revise:true});
  assert.match((await p.ask('list old level events')).text,/previous candle revised/);
  const q=await saved({advance:0});
  assert.match((await q.ask('first old level event')).text,/two saved readings/);
  const r=await saved();
  const pending=M.turn('last old level event',r.env);
  r.move();
  assert.equal((await pending.run()).ok,false);
});

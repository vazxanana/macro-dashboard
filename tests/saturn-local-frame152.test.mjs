import test from 'node:test';
import assert from 'node:assert/strict';
import M from '../assets/saturn-mtf.js';

async function saved({revise=false,gap=false,advance=901}={}){
  const start=1800000000;
  let now=start-1,panel=1,calls=0;
  function bars(f){
    calls++;
    const step={'5m':300,'15m':900,'1h':3600}[f];
    return Array.from({length:85},(_,i)=>{
      const end=start+(i-81)*step;
      const close=f==='5m'?({0:95,300:94,600:97,900:102})[end-start]??102:end===start?107:102;
      return {time:end-step,open:101,high:110,low:revise&&now>=start&&end===start-step?92:93,close};
    }).filter(c=>!(gap&&f==='5m'&&c.time===start+300));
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
test('sequence ids span both frames and filters retain the original numbers',async()=>{
  const p=await saved();
  assert.match((await p.ask('list old level sequences')).text,/2 of 2 sequences.*Sequence 1 .*M15 .*event 1 to return event 5 after 900 seconds.*Sequence 2 .*M5 .*event 3 to return event 4 after 300 seconds/s);
  assert.match((await p.ask('show M5 completed old level sequences')).text,/1 of 2 sequences.*Sequence 2 /s);
  assert.equal((await p.ask('previous old level sequence')).ok,false);
  assert.match((await p.ask('this old level sequence')).text,/Sequence 2 /);
  assert.equal((await p.ask('show H1 completed old level sequences')).ok,false);
  assert.equal(p.calls(),0);
});
test('elapsed ranking and comparison use seconds and candle ends',async()=>{
  const p=await saved();
  assert.match((await p.ask('shortest old level sequence')).text,/Sequence 2 .*Ranked 2/s);
  assert.match((await p.ask('longest old level sequence')).text,/Sequence 1 .*Ranked 2/s);
  assert.match((await p.ask('compare old level sequences one and two')).text,/Sequence 1 had the earlier observed outside close.*Sequence 2 returned 600 seconds sooner/s);
  assert.equal((await p.ask('compare old level sequences one and one')).ok,false);
  assert.match((await p.ask('which events closed during that sequence?')).text,/inclusive .*4.*Event 2 .*Event 3 .*Event 4 .*Event 6 .*cannot establish the order/s);
  assert.match((await p.ask('inspect the return from that sequence')).text,/Event 5 .*M15/);
  assert.match((await p.ask('this old level event')).text,/Event 5 .*M15/);
  assert.match((await p.ask('show the break in that sequence')).text,/Event 1 .*M15/);
  assert.equal(p.calls(),0);
});
test('unresolved runs have no implied return or duration',async()=>{
  const p=await saved({advance:301});
  assert.match((await p.ask('list unresolved old level sequences')).text,/2 of 2 sequences.*unresolved/s);
  assert.equal((await p.ask('longest old level sequence')).ok,false);
  assert.equal((await p.ask('inspect the return from that sequence')).ok,false);
  assert.match((await p.ask('compare old level sequences 1 and 2')).text,/Both need a confirmed start/);
});
test('a missing candle interrupts a sequence even when price comes back later',async()=>{
  const p=await saved({gap:true});
  assert.match((await p.ask('list interrupted old level sequences')).text,/Sequence 2 .*interrupted by a gap.*irregular spacing/s);
  assert.equal((await p.ask('show the return from that sequence')).ok,false);
});
test('superseded requests, changed panels and revised histories are rejected',async()=>{
  const p=await saved();
  const earlier=M.turn('first old level sequence',p.env);
  await p.ask('last old level sequence');
  assert.equal((await earlier.run()).ok,false);
  const pending=M.turn('inspect the return from that sequence',p.env);
  p.move();
  assert.equal((await pending.run()).ok,false);
  const q=await saved({revise:true});
  assert.match((await q.ask('list old level sequences')).text,/previous candle revised/);
});

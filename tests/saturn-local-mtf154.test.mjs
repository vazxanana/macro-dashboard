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
test('rebuild an event with smaller candles and compare both frames using the same level',async()=>{
  const p=await saved();
  await p.ask('inspect old level event five');
  assert.match((await p.ask('break down that event')).text,/M5 inside event 5 .*3 of 3 slots.*M15 old ceiling 106.*reproduce.*3 ranges included the level, 0 closed beyond.*Slot 1 .*close 94.*Slot 3 .*close 102/s);
  assert.match((await p.ask('highest inner close')).text,/Slot 3 .*close 102/);
  assert.match((await p.ask('previous inner touch')).text,/Slot 2 .*close 97/);
  assert.equal((await p.ask('first inner break')).ok,false);
  assert.match((await p.ask('show the event for that inner candle')).text,/Slot 2 .*Event 4 .*Selected its own M5 event against 95/s);
  assert.match((await p.ask('this old level event')).text,/Event 4 .*M5/s);
  assert.equal((await p.ask('break down that event')).ok,false);
  assert.equal(p.calls(),0);
});
test('expose different closes rather than substituting the faster chart',async()=>{
  const p=await saved();
  await p.ask('first M15 old level event');
  assert.match((await p.ask('do the smaller candles match?')).text,/Saved feeds disagree .*close 95 versus 107/);
  assert.match((await p.ask('lowest inner close')).text,/Slot 3 .*close 95/);
  assert.equal((await p.ask('next inner candle')).ok,false);
  assert.match((await p.ask('this inner candle')).text,/Slot 3 /);
  assert.match((await p.ask('this old level event')).text,/Event 1 .*closed 107/);
});
test('preserve missing slots and stable child numbering in incomplete windows',async()=>{
  const p=await saved({gap:true});
  await p.ask('last M15 old level event');
  assert.match((await p.ask('what happened inside that event?')).text,/2 of 3 slots.*Incomplete coverage/s);
  assert.match((await p.ask('which inner candles were missing?')).text,/Missing slots .*2\./);
  assert.equal((await p.ask('inner candle two')).ok,false);
  assert.match((await p.ask('next inner candle')).text,/Slot 3 /);
  assert.equal(p.calls(),0);
});
test('require a parent event and reject replaced or cross-panel inspections',async()=>{
  const p=await saved();
  assert.equal((await p.ask('show inner candles')).ok,false);
  await p.ask('last M15 old level event');
  const old=M.turn('first inner candle',p.env);
  await p.ask('inner candle two');
  assert.equal((await old.run()).ok,false);
  const pending=M.turn('lowest inner close',p.env);
  p.move();
  assert.equal((await pending.run()).ok,false);
});

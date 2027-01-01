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
test('compare the two saved bands and order the first observed closing breaks',async()=>{
  const p=await saved();
  const r=await p.ask('compare the invalidation maps');
  assert.match(r.text,/M15 .*ceiling 106 → ceiling 105.*M5 .*floor 95 → floor 96.*M15 had the earlier observed.*95 to 106 inclusive → 96 to 105 inclusive.*Narrowed by 2/s);
  assert.equal(p.calls(),0);
});
test('distinguish touching, closing exactly on, crossing and returning to a saved level',async()=>{
  const p=await saved();
  const r=await p.ask('did the faster one cross its old level?');
  assert.match(r.text,/1 of 4 observed M5 closes.*94 at.*4 ranges included 95, 1 close exactly.*original side or edge .*97 at/s);
  assert.doesNotMatch(r.text,/M15/);
  assert.equal((await p.ask('did H1 cross its old level?')).ok,false);
  assert.equal(p.calls(),0);
});
test('missing comparison and revised source history are explicit',async()=>{
  const a=await saved({advance:0});
  assert.match((await a.ask('check their old levels')).text,/two saved readings/);
  const b=await saved({revise:true});
  assert.match((await b.ask('compare the invalidation maps')).text,/previous candle revised/);
});
test('switching panel or superseding the comparison retires queued checks',async()=>{
  const p=await saved();
  const earlier=M.turn('which old levels broke?',p.env);
  await p.ask('check their previous levels');
  assert.equal((await earlier.run()).ok,false);
  const later=M.turn('compare the invalidation maps',p.env);
  p.move();
  assert.equal((await later.run()).ok,false);
  assert.equal(p.calls(),0);
});

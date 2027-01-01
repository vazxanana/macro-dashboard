import test from 'node:test';
import assert from 'node:assert/strict';
import M from '../assets/saturn-mtf.js';

async function sample({revise=false,both=false}={}){
  const boundary=1800000000;
  let now=boundary-60,panel=1,calls=0;
  const bars=(_,f)=>{
    ++calls;
    const step={'4h':14400,'1h':3600,'15m':900}[f];
    return Array.from({length:80},(_,i)=>({
      time:Math.floor(now/step)*step-(80-i)*step,
      open:101,high:revise&&now>boundary&&f==='1h'&&i===78?106:104,low:97,close:102
    }));
  };
  const env={now:()=>now*1000,chartState:()=>({activeChart:panel,ready:true,market:'xau',frame:'1h'}),
    drawingChart:()=>({market:()=>'xau',interval:()=>'1h',bars:()=>bars('xau','1h'),fmt:String,replay:()=>false}),
    candles:bars,engine:b=>{
      const step=b[1].time-b[0].time;
      const up=step===14400||step===3600&&now<boundary||both&&step===900&&now>boundary;
      return {last:{breakIdx:b.length-1,level:up?100:103},trend:up?1:-1,
        prot:{p:up?95:106,i:30},ext:{p:up?104:97,i:75}};
    }};
  const ask=q=>M.turn(q,env).run();
  await ask('Do H4 and H1 and M15 agree? Where are support and demand and what invalidates it?');
  assert.match((await ask('compare the alignment maps')).text,/two saved readings/);
  now=boundary+60;
  await ask('what changed?');
  calls=0;
  return {ask,env,calls:()=>calls,move:()=>panel++};
}

test('isolate newly opposed neighbors and restored agreement with no further reads',async()=>{
  const p=await sample();
  assert.match((await p.ask('compare the alignment maps')).text,/1 new split, 1 resolved.*H4 \/ H1 — New split.*H1 \/ M15 — Resolved split/s);
  assert.match((await p.ask('show resolved conflicts')).text,/1\. H1 \/ M15/);
  await p.ask('explain the first comparison pair');
  assert.match((await p.ask('which side flipped?')).text,/H1 up → down.*M15 down held/);
  assert.equal(p.calls(),0);
});
test('both neighbors can reverse while still disagreeing',async()=>{
  const p=await sample({both:true});
  await p.ask('did alignment improve?');
  assert.match((await p.ask('show reversed pairs')).text,/H1 \/ M15 — Still split. Both reversed/);
  const stale=M.turn('first comparison pair',p.env);
  await p.ask('show new splits');
  assert.equal((await stale.run()).ok,false);
  assert.equal(p.calls(),0);
});
test('revised anchor excludes both affected pairs and a changed panel ends inspection',async()=>{
  const p=await sample({revise:true});
  assert.match((await p.ask('what changed in the alignment map?')).text,/2 unavailable.*previous candle revised/s);
  const stale=M.turn('first comparison pair',p.env);
  p.move();
  assert.equal((await stale.run()).ok,false);
  assert.equal(p.calls(),0);
});

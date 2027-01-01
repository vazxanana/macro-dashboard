import test from 'node:test';
import assert from 'node:assert/strict';
import M from '../assets/saturn-mtf.js';

async function setup(neutral=false){
  const t=1800000000,steps={'1d':86400,'4h':14400,'1h':3600,'15m':900};
  let panel=1,calls=0;
  const bars=f=>{
    calls++;
    return Array.from({length:80},(_,i)=>({time:t-(80-i)*steps[f],open:101,high:104,low:97,close:102}));
  };
  const env={now:()=>t*1000,chartState:()=>({activeChart:panel,ready:true}),
    drawingChart:()=>({market:()=>'xau',interval:()=>'1h',bars:()=>bars('1h'),fmt:String}),
    candles:(_,f)=>bars(f),
    engine:b=>{
      const step=b[1].time-b[0].time;
      if(neutral&&step===14400)return {last:null};
      const up=step!==14400;
      return {last:{breakIdx:step===3600?78:79,level:up?100:103},trend:up?1:-1,
        prot:{p:up?95:106,i:30},ext:{p:up?104:97,i:75}};
    }};
  const ask=q=>M.turn(q,env).run();
  assert.equal((await ask('analyse gold')).ok,true);
  calls=0;
  return {ask,env,calls:()=>calls,move:()=>panel++};
}
async function pair(neutral=false){
  const p=await setup(neutral);
  await p.ask('why did H1 and H4 disagree?');
  return p;
}
test('the distance comparison identifies the actual reference candle, preserving both thresholds',async()=>{
  const p=await pair();
  assert.match((await p.ask('which side is closer to invalidation?')).text,/reference close 102 .*M15.*H4 .*106 .*4 to the threshold.*H1 .*95 .*7 to the threshold.*H4 has the nearer/s);
  assert.match((await p.ask('what close keeps both valid?')).text,/from 95 to 106 inclusive/);
  assert.equal(p.calls(),0);
});
test('a touch does not end disagreement and a strict break does not confirm a reversal',async()=>{
  const p=await pair();
  for(const price of [95,106])assert.match((await p.ask('what if both close at '+price+'?')).text,/equal to .*The split survives/s);
  assert.match((await p.ask('what if both close at 106.01?')).text,/H4 .*invalidated.*H1 .*survives.*neither a reversal/s);
  assert.match((await p.ask('what if both close at 94.99?')).text,/H4 .*survives.*H1 .*invalidated/s);
  assert.match((await p.ask('repeat that comparison')).text,/disagreed on direction/);
  assert.equal(p.calls(),0);
});
test('scope is explicit for one close, invalid prices and unrelated intervals',async()=>{
  const p=await pair();
  assert.match((await p.ask('what if only H4 closes at 107?')).text,/invalidated.*No close assumed on H1/s);
  assert.match((await p.ask('suppose the faster one closed at 95')).text,/H1 .*survives.*No close assumed on H4/s);
  assert.equal((await p.ask('what if M15 closes at 100')).ok,false);
  assert.equal((await p.ask('what if both close at 0')).ok,false);
  assert.equal(p.calls(),0);
});
test('aligned structures use a one-sided bound, neutral ones cannot be assumed',async()=>{
  const p=await pair(true);
  assert.equal((await p.ask('what if both close at 102')).ok,false);
  await p.ask('why did H1 and M15 agree?');
  assert.match((await p.ask('show the invalidation map')).text,/at or above 95/);
  assert.equal(p.calls(),0);
});
test('queued scenarios expire when superseded or moved to another chart',async()=>{
  const p=await pair();
  const q=M.turn('what if both close at 103',p.env);
  await p.ask('where can both hold?');
  assert.equal((await q.run()).ok,false);
  const other=M.turn('compare their protected levels',p.env);
  p.move();
  assert.equal((await other.run()).ok,false);
  assert.equal(p.calls(),0);
});

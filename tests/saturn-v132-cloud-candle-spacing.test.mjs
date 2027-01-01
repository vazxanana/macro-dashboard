import {test} from 'node:test';
import assert from 'node:assert/strict';
import S from '../assets/saturn-strategy.js';

const now=Date.UTC(2026,1,11,15);
const bar=(hours,close)=>({time:now/1000-hours*3600,open:close,high:close,low:close,close});
const cross='Buy when price crosses above the 2 SMA.';
async function row(bars,market='btc',frame='1h',rule=cross){
  const study=S.study(frame+'.\n'+rule);
  return (await S.check(study,{now:()=>now,candles:async()=>bars},{market})).rows[0];
}

test('15:00 UTC cannot infer a cross by dropping the 13:00 close',async()=>{
  const [a,b,c,d]=[bar(4,10),bar(3,10),bar(2,11),bar(1,12)];
  assert.equal((await row([a,b,c,d])).status,'not met');
  for(const bars of [[a,b,d],[a,b,{...c,time:null},d]]){
    const r=await row(bars);
    assert.equal(r.status,'unknown');
    assert.match(r.parts[0].why,/have 1/);
  }
});

test('warmup restarts after crypto gaps and recovers with enough new bars',async()=>{
  const bars=[bar(2,10),bar(.5,10),bar(.25,12)];
  assert.equal((await row(bars,'eth','15m','Buy when price is above the 3 SMA.')).status,'unknown');
  assert.equal((await row([...bars,bar(.75,10)],'eth','15m')).status,'met');
  assert.equal((await row([bar(66,10),bar(2,10),bar(1,12)],'xau')).status,'met');
});

test('overlapping closed hours cannot supply a cross on any market',async()=>{
  for(const market of ['btc','eth','xau']){
    assert.equal((await row([bar(3,10),bar(2,10),bar(1.5,12)],market)).status,'unknown');
    assert.equal((await row([bar(1,12),bar(1.5,10),bar(2,10)],market)).status,'unknown');
  }
});

test('internally consistent negative BTC prices cannot prove a rule',async()=>{
  assert.equal((await row([bar(3,-2),bar(2,-2),bar(1,-1)])).status,'unknown');
  assert.equal((await row([bar(3,10),{...bar(2,10),low:-1},bar(1,12)])).status,'unknown');
});

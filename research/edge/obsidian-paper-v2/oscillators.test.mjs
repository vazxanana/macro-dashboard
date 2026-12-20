import {test} from 'node:test';
import assert from 'node:assert/strict';
import {aggregate,attach,features} from './oscillators.mjs';

const ramp=Array.from({length:160},(_,i)=>[300*i,100+i,101+i,99+i]);
test('M15 retains high, low and last close, omitting incomplete intervals',()=>{
  const bars=aggregate(ramp.slice(0,8),15);
  assert.deepEqual(bars.map(x=>x.slice(0,4)),[[0,102,103,99],[900,105,106,102]]);
  assert.equal(aggregate(ramp.slice(0,8).filter(x=>x[0]!==300),15).length,1);
});
test('Stochastic uses highs and lows, Bollinger uses population deviation, RSI saturates',()=>{
  const bars=aggregate(ramp,5), f=features(bars,100,1);
  assert.ok(Math.abs(f.k14-(100*14/15-50))<1e-10);
  assert.ok(Math.abs(f.z20-9.5/Math.sqrt(33.25))<1e-10);
  assert.equal(f.rsi,50);
  const short=features(bars,100,-1);
  for(const k of ['k14','k21','z20','z30','rsi'])assert.equal(short[k],-f[k]);
});
test('Flat prices remain neutral without division by zero',()=>{
  const f=features(aggregate(ramp.map(([t])=>[t,10,10,10]),5),100,1);
  for(const v of Object.values(f))assert.ok(v===0||v===false);
});
test('A forming bar and later prices cannot change a closed reading',()=>{
  const row={t:50*900-1,direction:1}, b=aggregate(ramp,15);
  const changed=ramp.map(([t,...rest])=>t>=49*900?[t,500,500,500]:[t,...rest]);
  const read=(candles,x)=>attach(candles,[x],15).get(x);
  assert.deepEqual(read(b,row),read(aggregate(changed,15),row));
  const next={...row,t:row.t+1};
  assert.notDeepEqual(read(b,next),read(aggregate(changed,15),next));
});

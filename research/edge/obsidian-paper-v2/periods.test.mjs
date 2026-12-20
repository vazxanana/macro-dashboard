import test from 'node:test';
import assert from 'node:assert/strict';
import {indicators,prior,rules} from './periods.mjs';
import {features} from './indicators.mjs';
import {regimes} from './filters.mjs';
const bars=Array.from({length:400},(_,i)=>({time:i*300,high:i+3,low:i,close:i+2,volume:2}));
test('indicators do not read future candles and match frozen EMA and z',()=>{
  const t=300*300,need=new Set([t]);
  const f=indicators(bars,need).get(t);
  assert.deepEqual(f,indicators(bars.slice(0,300),need).get(t));
  const baseline=features(bars).get(t);
  assert.equal(f.ema['20_50'],baseline.ema);
  assert.equal(f.z[20],baseline.z);
  assert.equal(f.atr[14],3);
  assert.equal(f.rsi[14],100);
  assert.ok(Math.abs(f.stoch[14][0]-93.75)<1e-8);
  assert.ok(Math.abs(f.vw.day-(5.5+1/3))<1e-8);
});
test('VIX excludes the signal date and reproduces frozen high quartile',()=>{
  const data=new Map(bars.map((_,i)=>[new Date(i*86400000).toISOString().slice(0,10),10+(i*19)%27]));
  const a=prior(data),b=regimes(data);
  for(let i=253;i<400;i++)assert.equal(a(i*86400)['252_75'],b(i*86400).q);
  const old=a(310*86400);
  data.set(new Date(310*86400000).toISOString().slice(0,10),999);
  assert.deepEqual(prior(data)(310*86400),old);
});
test('thresholds are directional and missing data remains visible',()=>{
  const f=indicators(bars,new Set([90000])).get(90000);
  const buy=rules(true,f,{},1,5),sell=rules(true,f,{},-1,5);
  assert.equal(buy.rsi_14_70,false);
  assert.equal(sell.rsi_14_70,true);
  assert.equal(buy.vix_63_60_hi,null);
  assert.equal(buy.atr_14_2,false);
  assert.equal(buy['z_20_1.5'],false);
});

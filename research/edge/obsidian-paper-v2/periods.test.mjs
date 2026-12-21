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
test('the replay projections retain the full research engine’s exact flags',()=>{
  const noisy=Array.from({length:1200},(_,i)=>{
    const close=100+Math.sin(i/17)*10+(i%13)*.02;
    return {time:i*300+(i>=600?900:0),close,high:close+(i%7)*.23,low:close-(i%9)*.13,volume:i%19};
  });
  const need=new Set(noisy.slice(199).filter((_,i)=>i%5===0).map(b=>b.time+300));
  const baseline=indicators(noisy,need);
  for(const [market,flag] of [['gold','stoch_21_90'],['nasdaq','base']]){
    const compact=indicators(noisy,need,market);
    assert.deepEqual([...baseline.keys()],[...compact.keys()]);
    for(const [time,original] of baseline){
      const f=compact.get(time),gold=market==='gold';
      if(gold){assert.equal(f.z[20],original.z[20]);assert.deepEqual(f.stoch[21],original.stoch[21]);}
      else assert.equal(f.ema['20_50'],original.ema['20_50']);
      for(const v of [{},{'252_75':false},{'252_75':true}])for(const side of [1,-1]){
        assert.equal(rules(gold,f,v,side,0,'v3-base'),rules(gold,original,v,side,5)[flag]);
      }
    }
  }
});

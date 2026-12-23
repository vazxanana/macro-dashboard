import test from 'node:test';
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
const B=createRequire(import.meta.url)('../assets/backtest-engine.js');
const gold={tick:.01,quoteCurrency:'USD'};
const long={type:'lp',t1:1,t2:9,p1:2000,sl:1995,p2:2015,acc:10000,rp:1,posLeverage:5,posLot:10,posPointValue:2,posPrecision:4};
const short={...long,type:'sp',sl:2005,p2:1985};
test('long and short mirror P&L and sizing for symmetric price levels',()=>{
  const a=B.positionMetrics(long,gold), b=B.positionMetrics(short,gold);
  assert.deepEqual(a,b);
  assert.deepEqual([a.stopTicks,a.targetTicks,a.stopPct,a.targetPct,a.qty,a.rr,a.loss,a.profit,a.stopBalance,a.targetBalance,a.precision],[500,1500,.25,.75,1,3,100,300,9900,10300,4]);
});
test('leverage caps modeled risk, applying point value and lot size exactly once',()=>{
  const m=B.positionMetrics({...long,posLeverage:1},gold);
  assert.deepEqual([m.qty,m.riskBudget,m.loss,m.profit,m.stopBalance,m.targetBalance],[.25,100,25,75,9975,10075]);
});
test('fixed cash risk and manual quote conversion, with no fake cross-currency money',()=>{
  const d={...long,posMode:'cash',posCash:20,posCurrency:'GBP',posFx:.8};
  const m=B.positionMetrics(d,gold);
  assert.deepEqual([m.qty,m.riskBudget,m.loss,m.profit,m.currency],[.25,20,20,60,'GBP']);
  const unconverted=B.positionMetrics({...d,posFx:undefined},gold);
  assert.equal(unconverted.qty,null);assert.equal(unconverted.profit,null);assert.equal(unconverted.rr,3);
});
test('reject wrong-side or zero stop/target and malformed input data',()=>{
  for(const d of [{...long,sl:2001},{...short,p2:2002},{...long,sl:2000},{...long,p2:-1}])assert.equal(B.positionMetrics(d,gold),null);
  const settings={posTick:.25,posRisk:'bad',posCurrency:'<X>',posPrecision:1.1,posFx:'1.5'};
  const [loaded]=B.drawNorm([{...long,...settings}]);
  for(const k of ['posCurrency','posPrecision','posFx','posRisk'])assert.equal(loaded[k],undefined);
  assert.equal(loaded.posTick,.25);assert.equal(B.positionMetrics(loaded,gold).stopTicks,20);
  assert.equal(B.drawNorm([{type:'t',t1:1,t2:2,p1:10,p2:11,posTick:.25}])[0].posTick,undefined);
});
test('price and tick input are interchangeable without reversing long or short sides',()=>{
  assert.equal(B.positionTickPrice(long,'p2',7,.01),2000.07);
  assert.equal(B.positionTickPrice(long,'sl',7,.01),1999.93);
  assert.equal(B.positionTickPrice(short,'p2',7,.01),1999.93);
  assert.equal(B.positionTickPrice(short,'sl',7,.01),2000.07);
  for(const x of [-3,1.1,0,NaN,Infinity])assert.equal(B.positionTickPrice(long,'p2',x,.01),null);
});
test('position display tracks only loaded candles in range and never invents OHLC order',()=>{
  const bar=(time,open,high,low,close)=>({time,open,high,low,close});
  const setup={...long,t1:100,t2:120};
  const entry=bar(100,2000,2002,1999,2001);
  const target=bar(110,2001,2015,1998,2011);
  const impossible=bar(110,2001,2016,1993,1998);
  assert.deepEqual(B.positionOutcome(setup,[entry,target]),{state:'target',offset:15,time:110});
  assert.deepEqual(B.positionOutcome(setup,[entry,impossible]),{state:'ambiguous',offset:null,time:110});
  assert.deepEqual(B.positionOutcome(setup,[entry,bar(130,2001,2015,1999,2011)]),{state:'open',offset:1,time:100});
  const preEntry=bar(100,2018,2021,1999,2003);
  assert.deepEqual(B.positionOutcome(setup,[preEntry]),{state:'ambiguous',offset:null,time:100});
  assert.deepEqual(B.positionOutcome({...short,t1:100,t2:120},[entry,bar(110,2000,2006,1990,1999)]),{state:'stop',offset:-5,time:110});
  assert.deepEqual(B.positionOutcome(setup,[{...entry,time:3700}],3600),{state:'open',offset:1,time:100});
});
test('the account currency is converted at the page\'s latest rate; a typed rate wins (23 Dec 2026)',()=>{
  const B=globalThis.BT||createRequire(import.meta.url)('../assets/backtest-engine.js'),d={type:'lp',p1:1.95,p2:1.97,sl:1.94,acc:10000,rp:1,posLeverage:1000,posCurrency:'USD'},rate=(c)=>c==='USD'?.6:null;
  const m=B.positionMetrics(d,{quoteCurrency:'NZD',rateTo:rate}); assert.ok(Math.abs(m.loss-100)<1e-9); assert.ok(Math.abs(m.qty-100/(.01*.6))<1e-6);
  assert.ok(Math.abs(B.positionMetrics({...d,posFx:.5},{quoteCurrency:'NZD',rateTo:rate}).qty-20000)<1e-6);
  assert.equal(B.positionMetrics(d,{quoteCurrency:'NZD',rateTo:()=>null}).qty,null);
});

test('the size risks what was asked: leverage limits it only when typed, and says so (23 Dec 2026)',()=>{
  const B=globalThis.BT||createRequire(import.meta.url)('../assets/backtest-engine.js'),d={type:'lp',p1:1.17,sl:1.168,p2:1.174,acc:10000,rp:1},usd={quoteCurrency:'USD'};
  const a=B.positionMetrics(d,usd);assert.ok(Math.abs(a.loss-100)<1e-6);assert.ok(Math.abs(a.qty-50000)<1e-3);assert.equal(a.capped,false);
  const c=B.positionMetrics({...d,posLeverage:1},usd);assert.equal(c.capped,true);assert.ok(Math.abs(c.loss-17.094)<.001);
  const f=B.positionMetrics({...d,posLeverage:30},usd);assert.equal(f.capped,false);assert.ok(Math.abs(f.loss-100)<1e-6);
});

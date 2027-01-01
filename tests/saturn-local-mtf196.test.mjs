import test from 'node:test';
import assert from 'node:assert/strict';
import M from '../assets/saturn-mtf.js';

function fixture(){
  const zone=(low,high)=>({low,high,time:1799900000,visits:2});
  const row=(f,demand,support,resistance)=>({f,r:{relevant:{demand,supply:zone(103,106)},
    levels:{support:{price:support,touches:3},resistance:{price:resistance,touches:2}}}});
  const d={price:100,fmt:String,reads:[
    row('4h',zone(91,96),94,104),row('1h',zone(95,99),96,103),
    row('15m',zone(81,83),90,107),{f:'1d',r:{short:12}},{f:'5m',r:{delayed:true}}
  ]};
  let prior;
  function ask(q){
    const request=M.zoneLevelQuestion(q,prior);
    assert.ok(request,q);
    const result=M.zoneLevelReview(d,request,prior);
    if(result.ok)prior=result.scope;
    return result;
  }
  return {d,ask};
}
test('separate exact edges and interior levels and keep source turns distinct from zone visits',()=>{
  const {ask}=fixture();
  assert.match(ask('which support levels sit inside demand zones?').text,/H4 support 94 \(inside, 3 turns\).*H1 support 96 \(upper edge, 3 turns\)/);
  assert.match(ask('explain the h4 matches').text,/above lower edge 3, below upper edge 2, distance from reference 6.*Zone return visits • 2/s);
  assert.doesNotMatch(ask('show interior matches').text,/upper edge/);
  assert.match(ask('show edge matches').text,/upper edge/);
  assert.match(ask('which timeframes were excluded?').text,/Daily insufficient history.*M5 delayed/);
});
test('switch timeframe filters and sides without summing turns',()=>{
  const {ask}=fixture();
  ask('support in demand');
  assert.match(ask('rank zones by matching levels').text,/H4 demand .*2 matching timeframes of 3 checked.*H1 demand .*1 matching timeframe of 3 checked/s);
  assert.doesNotMatch(ask('only different timeframes').text,/H4 support 94 \(inside/);
  assert.match(ask('what about the other side?').text,/resistance in supply.*different timeframes only.*H1 resistance 103 \(lower edge/s);
  assert.match(ask('same timeframe only').text,/H4 resistance 104.*H1 resistance 103/s);
  assert.match(ask('include all timeframes').text,/all timeframes/);
});
test('distinguish unmatched zones, unmatched levels and tied near misses',()=>{
  const {ask,d}=fixture();
  d.reads[2].r.relevant.demand={low:91,high:93,time:1799900000};
  ask('check support against demand');
  assert.match(ask('show unmatched zones').text,/M15 demand .*H4 94 above, M15 90 below, 1 from the edge/);
  assert.match(ask('show unmatched levels').text,/M15 support 90 outside every/);
  assert.equal(ask('explain weekly matches').ok,false);
});
test('reject wrong side, delayed references, levels without repetition and passed zones',()=>{
  const {ask,d}=fixture();
  assert.equal(ask('support inside supply').ok,false);
  d.reads[0].r.levels.support.touches=1;
  d.reads[1].r.relevant.demand.low=101;
  ask('support inside demand');
  assert.match(ask('what was excluded?').text,/H4 no eligible repeated support.*H1 no usable demand/);
  d.reference={delayed:true};
  assert.equal(ask('show level matches').ok,false);
});
test('use the saved reading without new requests and invalidate a queued question after a panel change',async()=>{
  const ref=1800000000,secs={'1d':86400,'4h':14400,'1h':3600,'15m':900};
  let panel=1,reads=0;
  const bars=f=>{reads++;return Array.from({length:100},(_,i)=>({time:ref-(100-i)*secs[f],open:101,high:104,low:97,close:102}));};
  const env={now:()=>ref*1000,chartState:()=>({activeChart:panel,ready:true}),
    drawingChart:()=>({market:()=>'xau',interval:()=>'1h',bars:()=>bars('1h'),fmt:String}),
    candles:(_,f)=>bars(f),engine:b=>({last:{breakIdx:b.length-1,level:100},trend:1,prot:{p:95,i:30},ext:{p:104,i:55}})};
  assert.ok((await M.turn('analyse gold',env).run()).ok);
  reads=0;
  const q='which resistance levels sit inside supply zones?';
  assert.ok(M.ownsReadingChange(q,env));
  assert.ok((await M.turn(q,env).run()).ok);
  const pending=M.turn('only different timeframes',env);
  panel++;
  assert.equal((await pending.run()).ok,false);
  assert.equal(reads,0);
});

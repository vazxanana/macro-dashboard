'use strict';
const test=require('node:test');
const assert=require('node:assert/strict');
const HTF=require('../assets/astraea-htf');
const MS=require('../assets/ms-script');

// 15-minute chart bars independently constructed with a missing source hour
// and one value per hour. Synthetic; no provider or broker calls.
const hours=[0,1,2,3,5,6,7];
const bars=hours.flatMap(h=>[0,1,2,3].map(q=>{
  const close=100+10*h+q;
  return {time:h*3600+q*900,open:close-.5,high:close+1,low:close-1,close};
}));
const request=(expr,tail='')=>'request.security(syminfo.tickerid, "60", '+expr+tail+')';
const indicator=(...lines)=>['//@version=6','indicator("Merge reference")',...lines].join('\n');
function run(src,chart=bars,external){
  const p=HTF.prepare(src,chart,MS,900,external);
  return MS.run('pine',p.source,p.bars,{baseSec:900,externalSeries:p.externalSeries});
}
test('gaps_on publishes on confirming chart closes; gaps_off and omitted options agree',()=>{
  const code=indicator(
    'plot('+request('close',', gaps=barmerge.gaps_on')+')',
    'plot('+request('close',', barmerge.gaps_on, barmerge.lookahead_off')+')',
    'plot('+request('close',', lookahead=barmerge.lookahead_off, gaps=barmerge.gaps_off')+')',
    'plot('+request('close')+')');
  const p=run(code).plots.map(p=>p.v);
  const expected=hours.flatMap(h=>[null,null,null,103+10*h]);
  assert.deepEqual(p[0],expected);
  assert.deepEqual(p[1],expected);
  assert.deepEqual(p[2],p[3]);assert.deepEqual(p[2].slice(0,9),[null,null,null,103,103,103,103,113,113]);
  const prefix=run(code,bars.slice(0,21)).plots;
  prefix.forEach((p0,i)=>assert.deepEqual(p0.v,p[i].slice(0,21)));
});
test('offset lookahead tuple and scalar show previous confirmations once, even after chart gaps',()=>{
  const source=indicator(
    '[c,o] = '+request('[close[1], open[1]]',', barmerge.gaps_on, lookahead=barmerge.lookahead_on'),
    'p = '+request('close[1]',', lookahead=barmerge.lookahead_on, gaps=barmerge.gaps_on'),
    'f = '+request('close[1]',', lookahead=barmerge.lookahead_on, gaps=barmerge.gaps_off'),
    'plot(c)','plot(o)','plot(p)','plot(f)');
  const plots=run(source).plots.map(p=>p.v);
  const gap=hours.flatMap((h,i)=>[i?103+10*hours[i-1]:null,null,null,null]);
  const filled=hours.flatMap((h,i)=>Array(4).fill(i?103+10*hours[i-1]:null));
  assert.deepEqual(plots[0],gap);assert.deepEqual(plots[1],gap.map(c=>c===null?null:c-3.5));
  assert.deepEqual(plots[2],gap);assert.deepEqual(plots[3],filled);
});
test('cross-market gaps_on emits each confirmed supplied candle only once',()=>{
  const src=indicator('plot(request.security("OANDA:EURUSD", "60", close, gaps=barmerge.gaps_on))');
  const ext=Object.fromEntries([['eurusd:3600',hours.filter(h=>h!==2).map(h=>({time:h*3600,open:1000+h,high:1002+h,low:999+h,close:1001+h}))]]);
  assert.deepEqual(HTF.requirements(src,900),[{sec:3600,symbol:'eurusd'}]);
  assert.deepEqual(run(src,bars,ext).plots[0].v,hours.flatMap(h=>[null,null,null,h===2?null:1001+h]));
});
test('merge options never permit future HTF data or invalid signatures',()=>{
  for(const tail of [
    ', gaps=barmerge.gaps_on, lookahead=barmerge.lookahead_on',
    ', barmerge.lookahead_off',
    ', gaps=barmerge.gaps_on, gaps=barmerge.gaps_off',
    ', gaps=barmerge.lookahead_off',
    ', gaps=barmerge.gaps_on, barmerge.lookahead_off',
    ', gap=barmerge.gaps_on',
    ', gaps=barmerge.gaps_on_extra',
  ]) assert.throws(()=>run(indicator('plot('+request('close',tail)+')')), /supported market ID without lookahead|Lookahead requires an explicit/);
  assert.throws(()=>run(indicator('plot(request.security_lower_tf(syminfo.tickerid,"1",close,gaps=barmerge.gaps_off))')), /not security_lower_tf/);
});

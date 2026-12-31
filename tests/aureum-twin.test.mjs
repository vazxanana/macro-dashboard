import test from 'node:test';
import assert from 'node:assert/strict';
import {minutePressure,twinMarket,normalise,candles,stats,replay,parallel,dna,review,echoes,fan,calibration,evolution} from '../assets/aureum-twin.mjs';
const start=1750000020;
const trade={at:start,end:start+1800,entry:100,stop:99,side:1,risk:1,r:1.5,key:'xau'};
const bar=(i,low,high,open=100,close=100)=>({time:start+i*60,low,high,open,close});
test('Only completed, supported journal entries with valid directional risk qualify',()=>{
  const x={symbol:'XAU/USD',side:'buy',entry:100,exit:102,stop:99,openedAt:new Date(start*1000).toISOString(),closedAt:new Date((start+1800)*1000).toISOString(),notes:'private'};
  const rows=normalise([x,null,{...x,stop:null},{...x,stop:101},{...x,symbol:'unknown'},{...x,pending:true}],start+1801);
  assert.equal(rows.length,1);
  assert.equal(rows[0].r,2);
  assert.ok(!('notes' in rows[0]));
  assert.equal(normalise([x],start+60).length,0);
});
test('Candle adapter excludes partial, malformed and duplicate candles',()=>{
  const b=bar(0,99,101);
  assert.deepEqual(candles([b,b,bar(1,99,101),bar(0,102,103),null],60,start+90),[b]);
});
test('Stop takes priority in ambiguous candles and gap losses can exceed 1R',()=>{
  assert.equal(replay(trade,[bar(0,98,105)]).value,-1);
  assert.equal(replay(trade,[bar(0,99.5,101),bar(1,96,100,97)]).value,-3);
  assert.equal(replay({...trade,side:-1,stop:101},[bar(0,96,100.9)],{target:3,cost:.1}).value,2.9);
});
test('Breakeven moves on the next bar only and omitted intervals are never filled',()=>{
  assert.equal(replay(trade,[bar(0,99.1,101),bar(1,99.3,104)],{be:true}).value,0);
  assert.equal(replay(trade,[bar(0,99.1,101),bar(2,99.3,104)]),null);
  assert.equal(replay({...trade,at:start+2},[bar(0,99,101)]),null);
  assert.equal(replay(trade,[bar(15,100,108,101)],{delay:15,target:3}).value,6);
});
test('Comparisons only use the matched baseline and omit missing plan labels',()=>{
  const p=parallel([trade,{...trade,r:4}],new Map([[trade,[bar(0,99.5,104)]]]),.1);
  assert.equal(p[0].recorded.n,1);assert.equal(p[0].recorded.total,1.4);
  assert.equal(p[6].rows.length,0);assert.equal(stats([1,-2,1,-2]).dd,3);
});
test('Guardian and DNA never count future or concurrent exits in a streak',()=>{
  const rows=[{...trade,r:-1,end:start+50},{...trade,r:-1,end:start+100},{...trade,at:start+60,end:start+200}];
  assert.equal(review(rows,0,'xau',1,start+60,false).streak,false);
  assert.equal(review(rows,0,'xau',1,start+110,true).streak,true);
  assert.equal(dna(rows,0)[1].a.n,0);
});
const series=Array.from({length:1200},(_,i)=>{
 const open=100+Math.cos(i/5),close=100+Math.cos((i+1)/5);
 return {time:1700000000+i*3600,open,close,low:Math.min(open,close)-.02,high:Math.max(open,close)+.02};
});
test('Analogues exclude the reference pattern and use disjoint windows',()=>{
 const rows=echoes(series,6);
 assert.ok(rows.length>=10);
 for(const m of rows){
  assert.ok(m.i+6<series.length-24);
  for(const n of rows)if(n!==m)assert.ok(Math.abs(m.i-n.i)>=30);
 }
 assert.equal(fan(rows).length,7);
 assert.ok(calibration(series,6).length>0);
});
test('Changing held-out bars cannot affect selection or training scores',()=>{
 const rank=b=>evolution(b,.05).map(r=>[r.family,r.hold,r.look,r.train.avg]);
 const modified=series.map((x,i)=>i<840?x:{...x,close:x.close*1.3,high:x.high*1.3});
 assert.ok(rank(series).length>0);assert.deepEqual(rank(series),rank(modified));
 for(const r of evolution(series,.05))if(r.test.n) assert.ok(r.test.avg>r.stress.avg);
});

import {quant} from '../assets/aureum-twin.mjs';
test('Median and percentile bounds interpolate instead of selecting the upper observation',()=>{
 const data=[9,1,3,2];
 assert.equal(quant(data,.5),2.5);
 assert.equal(quant([], .5),null);
 assert.equal(quant([0,10],.9),9);
 assert.deepEqual(data,[9,1,3,2]);
});
test('Entry candle cannot assign a gap fill that predates entry',()=>{
 assert.equal(replay(trade,[bar(0,96,101,97)]).value,-1);
 assert.equal(replay(trade,[bar(0,99,101)],{delay:-1}),null);
 assert.equal(replay(trade,[bar(0,99,101)],{cost:-1}),null);
});
test('Session breaks must be matched and outcomes must remain continuous',()=>{
 const sessions=series.filter((_,i)=>i%24!==0);
 const matches=echoes(sessions,6);
 assert.ok(matches.length>0);
 for(const {i} of matches){
  assert.equal(sessions[i].time-sessions[i-23].time,86400);
  assert.equal(sessions[i+6].time-sessions[i].time,21600);
 }
 assert.deepEqual(echoes(sessions.slice(0,-1).concat({...sessions.at(-1),time:sessions.at(-1).time+7200})),[]);
 assert.deepEqual(calibration(series,-24),[]);
});
test('No Evolution entry after an overnight gap with insufficient continuous bars',()=>{
 const gaps=series.map((x,i)=>({...x,time:x.time+7200*Math.floor(i/6)}));
 assert.deepEqual(evolution(gaps,.05),[]);
});
test('Guardian uses exit chronology regardless of journal ordering',()=>{
 const list=[{...trade,end:start+1,r:1},{...trade,end:start+2,r:-1},{...trade,end:start+3,r:-1}];
 assert.equal(review(list.reverse(),0,'xau',1,start+4,true).streak,true);
});
test('Timezone-free journal times are excluded instead of guessing the local timezone',()=>{
 const t={symbol:'XAUUSD',side:'buy',entry:100,stop:99,exit:103,openedAt:'2025-01-01T10:00:00',closedAt:'2025-01-01T11:00:00Z'};
 assert.deepEqual(normalise([t]),[]);
});

test('Only supported chart markets qualify for Twin analysis',()=>{
  for(const k of ['xau','xag','eurusd','nas100','usdjpy','spx500','audusd','gbpusd'])assert.equal(twinMarket(k),k);
  for(const k of [undefined,'','btc','constructor','__proto__'])assert.equal(twinMarket(k),null);
});
import {paperPath,settleDecision,decay,aligned,hypothesis,evaluateRule,tournament} from '../assets/aureum-twin.mjs';
const hBars=Array.from({length:900},(_,i)=>{
  const p=100+Math.sin(i/6)+i/100;
  return {time:3600*(420000+i),open:p,high:p+.3,low:p-.3,close:p+.1,volume:i+1};
});
test('Target and stop in one hour resolve to stop for both sides',()=>{
  for(const side of [1,-1])assert.equal(paperPath(hBars,25,6,side,.1,1).value,-1);
  assert.equal(paperPath(hBars,25,6,1,0,1),null);
  assert.equal(paperPath(hBars,25,6,1,1,1,1).reason,'Skipped');
});
test('Forward decisions exclude the partially observed hour and require six later bars',()=>{
  const l={at:hBars[25].time,side:1,target:1,unit:1,skip:true,cost:.03,chance:.7};
  const b=hBars.slice(0,32),before=settleDecision(b,l);
  assert.ok(before?.skip);
  b[25]={...b[25],high:10000,low:1,close:77};
  assert.deepEqual(settleDecision(b,l),before);
  assert.equal(settleDecision(b.slice(0,-1),l),null);
  assert.equal(settleDecision(b.filter((_,i)=>i!==27),l),null);
});
test('Shared exposure never bridges missing hours',()=>{
  const b=hBars.slice(0,5);
  assert.deepEqual(aligned([b,b.filter((_,i)=>i!==2)]).map(x=>x.t),[b[1].time,b[4].time]);
  assert.deepEqual(aligned([]),[]);
});
test('Decay needs two complete windows and compares means',()=>{
  assert.equal(decay(Array(39).fill(-1)),null);
  assert.equal(decay([...Array(20).fill(1),...Array(20).fill(-1)]).flag,true);
  assert.equal(decay(Array(60).fill(0)).flag,false);
});
test('A frozen rule ignores prior trades, straddlers and observations after the fixed test',()=>{
  const sample=Array.from({length:32},(_,i)=>({at:i*21600,end:i*21600+10,r:i%4?1:-1}));
  const start=32*21600,h=hypothesis(sample,0,start);
  assert.equal(h.id,0);
  const rows=Array.from({length:62},(_,i)=>({at:start+i*21600,end:start+i*21600+10,r:i%4?1:-1}));
  const v=evaluateRule([...sample,{at:start-1,end:start+1,r:9},...rows],h);
  assert.equal(v.n,15);assert.equal(v.base.n,60);assert.equal(v.delta,15);
  assert.equal(evaluateRule(sample,h).result,'Collecting');
});
test('Changing later candles cannot change training selection or trade overlap',()=>{
  const first=tournament(hBars,.05);
  assert.ok(first);
  const second=tournament(hBars.map((x,i)=>i<first.cut?x:{...x,high:x.high+20,close:x.close+15}),.05);
  assert.deepEqual(first.winner,second.winner);
  assert.ok(first.check.dates.every(i=>i>=first.cut));
  assert.ok(first.check.stress.total<=first.check.base.total);
  assert.equal(tournament(hBars.slice(0,100),0),null);
});

import {workspaceGroups} from '../assets/aureum-twin.mjs';
test('One workspace reaches each of the 26 tools exactly once',()=>{
  const routes=workspaceGroups.flatMap(([, ...ids])=>ids.map(String));
  const expected=Array.from({length:26},(_,i)=>i<20?String(i):'v'+(i-20));
  assert.deepEqual(routes.sort(),expected.sort());
});

import {paperBudget,dayGroups,sessionStress,executionStress,brakeReplay} from '../assets/aureum-twin.mjs';
test('Budget respects step size and reserves costs and open exposure',()=>{
  const x={limit:200,loss:85,reserved:60,cap:100,unit:100,step:.1,friction:.05,shock:.1};
  const b=paperBudget(x);
  assert.equal(b.steps,4);assert.equal(b.remaining,55);assert.equal(b.charged,46);
  assert.equal(paperBudget({...x,loss:201}).size,0);
  assert.equal(paperBudget({...x,step:0}),null);
  assert.equal(paperBudget({...x,cap:-1}),null);
  assert.equal(paperBudget({...x,loss:NaN}),null);
});
test('Fill stress accounts for round-trip cost exactly once',()=>{
  const r=executionStress([{value:.1},{value:-1}],.05,.1);
  assert.equal(r.flipped,1);assert.equal(r.base.total,-1);
  assert.ok(Math.abs(r.stress.total+1.2)<1e-9);
  assert.equal(executionStress([],0,0),null);
});
test('Daily resampling preserves drawdowns inside winning days',()=>{
  const rows=Array.from({length:5},(_,i)=>[{end:i*86400,r:-2},{end:i*86400+1,r:3}]).flat();
  const days=dayGroups(rows,0),s=sessionStress(days,2);
  assert.equal(s.dd,2);assert.equal(s.negative,0);assert.equal(s.breaches,1000);
  assert.equal(s.paths[1].values.at(-1),20);
  assert.equal(sessionStress(days.slice(1),2),null);
});
test('Pause uses only closed results, keeps open positions and resets next UTC day',()=>{
  const rows=[[1,10,-2],[5,13,5],[10,11,1],[12,15,-1],[14,16,2],[86400,86410,1]].map(([at,end,r])=>({at,end,r}));
  const v=brakeReplay(rows,0,2);
  assert.deepEqual(v.skipped,[rows[3],rows[4]]);
  assert.equal(v.all.diff,-1);
});
test('A skipped loss cannot pause a later session',()=>{
  const rows=[{at:1,end:2,r:-3},{at:3,end:86401,r:-3},{at:86402,end:86403,r:1}];
  assert.equal(brakeReplay(rows,0,2).skipped.length,1);
});

import {quoteState,priceOutlook,firstTouch,compareDecisions,regimeStudy,checkOutlook} from '../assets/aureum-twin.mjs';
test('Pre-trade view requires a fresh provider timestamp and an available two-sided quote',()=>{
 const q={b:3,a:4,t:100,ok:true};
 assert.equal(quoteState(q,102).status,'Live');
 for(const v of [{ok:false},{ok:undefined},{t:50},{t:999},{b:5},{a:null}])assert.notEqual(quoteState({...q,...v},102).status,'Live');
});
const minuteSeries=Array.from({length:4600},(_,i)=>{
 const close=100+Math.sin(i/15)+.4*Math.cos(i/4);
 return {time:1700000040+i*60,open:close,high:close+.1,low:close-.1,close,volume:15};
});
test('Matched paths are disjoint, past-only, and never bridge missing minutes',()=>{
 const a=priceOutlook(minuteSeries,15,[],4100);
 const b=priceOutlook(minuteSeries.slice(0,4101),15);
 assert.deepEqual(a,b);
 assert.equal(a.counts.reduce((x,y)=>x+y),a.matches.length);
 assert.ok(a.matches.length>=20);
 for(const m of a.matches){
   assert.ok(m.i+15<=4100-61);
   assert.ok(a.matches.every(x=>x===m||Math.abs(x.i-m.i)>=76));
 }
 assert.equal(priceOutlook(minuteSeries.filter((_,i)=>i!==4580),15),null);
 assert.equal(priceOutlook(minuteSeries,0),null);
 const v=regimeStudy(minuteSeries,priceOutlook(minuteSeries,15));
 assert.ok(v.pct>=0&&v.pct<=100&&v.upper[0]<=v.upper[1]);
 const checks=checkOutlook(minuteSeries,15,[],4);
 assert.equal(checks.length,4);
 assert.ok(checks.every(t=>t.score>=0&&t.score<=2&&t.ref>=0&&t.ref<=2));
});
test('Pre-trade comparison includes spread, fixed levels and conservative ambiguous fills',()=>{
 const a={unit:1,matches:[{path:[{hi:3,lo:-3,close:0}],last:0},{path:[{hi:1,lo:0,close:.6},{hi:3,lo:0,close:2}],last:2}]};
 const x=firstTouch(a,100,.2,1,99,102);
 assert.equal(x.wins,1);assert.equal(x.losses,1);assert.equal(x.both,1);
 assert.equal(firstTouch(a,100,.2,-1,99,102),null);
 assert.equal(firstTouch(a,100,.2,-1,101,98).losses,2);
 const [now,wait]=compareDecisions(a,100,.2,1,99,102,.05);
 assert.equal(now.n,2);assert.equal(wait.n,1);
 assert.ok(Math.abs(now.worst+1.05)<1e-8);
});

import {quoteActivity} from '../assets/aureum-twin.mjs';
test('Quote activity counts observed changes, discards duplicates and gaps, and withholds sparse ratios',()=>{
  const samples=Array.from({length:11},(_,t)=>({t,mid:100+t}));
  assert.deepEqual(quoteActivity(samples),{up:10,down:0,share:100});
  assert.deepEqual(quoteActivity([{t:1,mid:1},{t:1,mid:2},{t:19,mid:1},{t:20,mid:1}]),{up:0,down:0,share:null});
});

test('Minute pressure includes neutral activity and rejects gaps, stale and incomplete windows',()=>{
  const rows=[101,99,100].map((c,i)=>({...bar(i,98,102,100,c),volume:[6,2,2][i]}));
  const now=start+180;
  assert.deepEqual(minutePressure(rows,3,now),{up:6,down:2,total:10,pressure:40});
  for(const t of [now-1,now+66])assert.equal(minutePressure(rows,3,t),null);
  for(const patch of [{time:start+1},{volume:null},{volume:-1},{complete:false}]){
    assert.equal(minutePressure([{...rows[0],...patch},...rows.slice(1)],3,now),null);
  }
  assert.equal(minutePressure(rows.map(b=>({...b,volume:0})),3,now),null);
});

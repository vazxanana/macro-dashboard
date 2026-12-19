'use strict';
const test=require('node:test');
const assert=require('node:assert/strict');
const R=require('../assets/astraea-run-report');
const H=require('../api/_hyperion');
const t=1700006400, bars=[{time:t,open:100,high:101,low:99,close:100,volume:22}];
const spec={costPct:1,slipPct:0,spreadPts:2,leverage:1,swapLong:0,swapShort:0,stopOutPct:0,riskPct:.25,startBal:1000,oos:30};
function run(over={}){
 return {companionRun:{engine:'native',feed:'chart',market:'xau'},frame:'15m',n:1,t0:t,t1:t,bars,key:'settings-a',
   spec:{...spec},trades:[{}],stats:{total:1,winRate:1},outSample:{n:0},...over};
}
test('exact Astraea requests are typed and local; arbitrary paths and raw run state are rejected',async()=>{
 for(const [request,topic] of [['Show the latest Astraea backtest','latest'],['Compare my last two backtests','compare']]){
  const expected={type:'astraeaRunReport',topic};
  assert.deepEqual(R.command(request),expected);
  assert.deepEqual(await H.plan(request,{}, {},null,{u:'owner'}),{actions:[expected],source:'local'});
 }
 assert.equal(R.command('Compare my last two backtests and download my trades'),null);
 assert.throws(()=>H.validateAction({type:'astraeaRunReport',topic:'latest',account:'macro'}),/Unexpected/);
 assert.throws(()=>H.validateAction({type:'astraeaRunReport',topic:'source'}),/Unsupported/);
});
test('latest completed is chronological, not the current selection or an unfinished run',()=>{
 const old=run(), newest=run({key:'settings-b',trades:[{},{}]});
 const text=R.report('latest',{runs:[newest,old],selected:old,currentKey:'settings-c',running:true});
 assert.match(text,/Latest completed historical backtest:.*2 simulated trades/);
 assert.match(text,/currently open.*not this latest run/);
 assert.match(text,/Current settings or Pine source differ.*new run is still in progress/);
 assert.match(text,/No new test was run/);
 assert.match(R.report('latest',{running:true}),/No completed.*run is in progress/);
});
test('only equal native candle and cost/risk/account assumptions receive an arithmetic delta',()=>{
 const old=run(), good=run({trades:[{},{}],stats:{total:2.5}});
 assert.match(R.report('compare',{runs:[good,old]}),/Latest minus previous: \+1 simulated trade, \+1.50 R net/);
 for(const variant of [
  run({bars:[{...bars[0],close:100.1}]}),run({spec:{...spec,riskPct:.5}}),
  run({companionRun:{engine:'pine',feed:'chart',market:'xau'}}),
  run({companionRun:{engine:'native',feed:'quotes',market:'xau'}}),run({frame:'1m'}),
 ]){
  const text=R.report('compare',{runs:[variant,old]});
  assert.match(text,/No like-for-like delta:/);
  assert.doesNotMatch(text,/Latest minus previous/);
 }
});
test('Pine counts executions without a stop but labels the rated subset',()=>{
 const r=run({companionRun:{engine:'pine',feed:'chart',market:'xau'},scriptFirst:true,unratedTrades:[{},{}]});
 const text=R.report('latest',{runs:[r],currentKey:r.key});
 assert.match(text,/3 simulated trades.*script-controlled risk.*R metrics cover 1 trades with defined initial risk/);
 assert.doesNotMatch(text,/configured risk/);
});

test('Astraea coverage uses stored input candles and distinguishes gaps from missing feed coverage',()=>{
 const r=run({frame:'15m',key:'older',bars:[{time:t,volume:0},{time:t+900,volume:10},{time:t+3600}]});
 assert.deepEqual(R.command('Show Astraea data coverage'),{type:'astraeaRunReport',topic:'coverage'});
 assert.equal(R.command('Show Astraea data coverage and run another test'),null);
 const text=R.report('coverage',{runs:[r],currentKey:'new'});
 assert.match(text,/3 input candles from workspace candles/);
 assert.match(text,/1 interval gap longer than 15m \(largest: 45 min\)/);
 assert.match(text,/2 of 3 candles contain volume.*Current setup differs/);
 assert.match(text,/does not verify feed completeness, intrabar coverage, or TradingView parity.*No new data was fetched/);
 assert.match(R.report('coverage',{runs:[]}),/No inspectable candle inputs/);
 assert.match(R.report('coverage',{runs:[{...r,bars:r.bars.slice().reverse()}]}),/strictly ordered/);
});

test('run diagnosis is exact and distinguishes stale risk, held-out sign reversal and a mismatched comparison',()=>{
 const r=run({stats:{mean:0.2,maxDD:3},inSample:{mean:0.4},outSample:{n:21,mean:-0.1}});
 const older=run({spec:{...spec,slipPct:5}});
 assert.deepEqual(R.command('Diagnose latest Astraea backtest'),{type:'astraeaRunReport',topic:'diagnose'});
 assert.equal(R.command('Diagnose latest Astraea backtest and run it'),null);
 const review=R.report('diagnose',{runs:[r,older],currentKey:r.key});
 assert.match(review,/0.20 R net; maximum rated drawdown: 3.00 R/);
 assert.match(review,/21 rated trades, -0.10 R per trade/);
 assert.match(review,/positive, but the reserved segment did not stay positive/);
 assert.match(review,/not like-for-like: cost, risk, account, or holdout settings differ/);
 assert.match(review,/Next: Inspect the reserved trades and recorded costs/);
 assert.match(R.report('diagnose',{runs:[r],currentKey:'other'}),/Next: Check which setup and source version/);
 const pine=run({companionRun:{engine:'pine',feed:'chart',market:'xau'},scriptFirst:true,unratedTrades:[{}]});
 const pineReview=R.report('diagnose',{runs:[pine],currentKey:pine.key});
 assert.match(pineReview,/1 simulated trade has no defined initial risk and is not included/);
 assert.match(pineReview,/Next: Open Trades/);
 assert.doesNotMatch(pineReview,/Recorded costs/);
 assert.match(R.report('diagnose',{running:true}),/Next: wait for the active run to finish.*Nothing was started/);
});

test('local diagnosis identifies when one held-out winner supports the entire positive segment',()=>{
 const {stats}=require('../assets/cp-strategy');
 const holdout=[{i:100,j:102,R:3.25},{i:104,j:105,R:-1},{i:106,j:107,R:-1},{i:108,j:109,R:-.5}];
 // The 100 R trade crosses the cut but opened before it, so is excluded.
 const trades=[{i:98,j:101,R:100},...holdout];
 const r=run({n:200,cut:100,trades,outSample:stats(holdout.map(x=>x.R))});
 const originalTrades=structuredClone(trades);
 const text=R.report('diagnose',{runs:[r],currentKey:r.key});
 assert.match(text,/reserved segment is 0\.75 R over 4 rated trades.*strongest trade \(\+3\.25 R\) leaves -2\.50 R/s);
 assert.match(text,/concentration check, not another backtest.*Next: Inspect how the strongest trade was simulated.*keep the rule unchanged.*unseen period/s);
 assert.match(text,/Nothing was run or changed/);
 assert.deepEqual(r.trades,originalTrades,'report must not mutate execution records');
 for(const variant of [
  {...r,outSample:{...r.outSample,n:3}}, {...r,outSample:{...r.outSample,total:3}}, {...r,cut:0},
  {...r,trades:[...trades,{i:199,j:200,R:-1}]},
  {...r,companionRun:{engine:'pine',feed:'chart',market:'xau'}},
  {...r,trades:[...trades.slice(0,-1),{...trades.at(-1),R:NaN}]},
 ]){
  assert.doesNotMatch(R.report('diagnose',{runs:[variant],currentKey:r.key}),/One-trade sensitivity/);
 }
 const robust=[{i:100,j:102,R:3.25},{i:104,j:105,R:1},{i:106,j:107,R:-.5}];
 assert.doesNotMatch(R.report('diagnose',{runs:[{...r,trades:robust,outSample:stats(robust.map(x=>x.R))}],currentKey:r.key}),/One-trade sensitivity/);
});

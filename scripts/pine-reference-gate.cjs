'use strict';
// Local-only acceptance gate. Never acquires or uploads scripts, market data, or trades.
const fs=require('node:fs');
const {createHash}=require('node:crypto');
const {compareFeeds}=require('./pine-feed-check.cjs');
const {checkChart}=require('./pine-chart-export.cjs');
const sha=x=>createHash('sha256').update(x).digest('hex');
function run({referenceCSV,candidateCSV,source,spec,fills}){
 if(!spec?.chartWindow)throw Error('Record chartWindow (warm-up start, last candle open, row count) independently from the CSVs.');
 const volumePolicy=spec.volumePolicy;
 if(!['required','not-used'].includes(volumePolicy))throw Error('Set volumePolicy to required, or not-used only after verifying the strategy does not read volume.');
 if(typeof fills!=='string')throw Error('Supply normalized same-run closed fills (use [] only when the reference has no closed fills).');
 const identity=spec.feedContract;
 if(!identity||!['referenceFeed','candidateFeed','instrument','session','timezone','chartType'].every(k=>typeof identity[k]==='string'&&identity[k].trim()))
  throw Error('Record both feed identifiers, instrument, session, timezone and chart type in feedContract.');
 if(identity.chartType!=='standard')throw Error('The offline gate accepts standard time-based candles only.');
 const hashes={referenceCSV:sha(referenceCSV),candidateCSV:sha(candidateCSV),source:sha(source),settings:sha(JSON.stringify(spec)),closedFills:sha(fills)};
 const feed=compareFeeds(referenceCSV,candidateCSV);
 const base={hashes,volumePolicy,referenceParityVerified:false};
 if(!feed.aligned)return {...base,passed:false,stage:'candles',engineRan:false,firstDifference:feed.firstDifference,feed};
 if(volumePolicy==='required'&&!feed.volumeFullyCompared)return {...base,passed:false,stage:'volume',engineRan:false,firstDifference:{kind:'unpaired-volume'},feed};
 const {firstTime,lastTime,rows}=spec.chartWindow;
 if(![firstTime,lastTime,rows].every(Number.isSafeInteger)||firstTime>=lastTime||rows<5||rows>50000)throw Error('chartWindow requires firstTime, lastTime (Unix seconds), and rows from 5 to 50,000.');
 const observed={firstTime:feed.reference.first,lastTime:feed.reference.last,rows:feed.reference.rows};
 const field=Object.keys(observed).find(k=>observed[k]!==spec.chartWindow[k]);
 if(field)return {...base,passed:false,stage:'window',engineRan:false,firstDifference:{field,reference:spec.chartWindow[field],observed:observed[field]},feed};
 // Since the input candles have been compared, the reference CSV can also
 // provide the independent plot values. This does not compare any data outside
 // the supplied window or attest that metadata or source came from TradingView.
 const execution=checkChart(referenceCSV,source,spec,fills);
 return {...base,passed:execution.passed,stage:execution.passed?'asserted-agreement':'plots-or-closed-fills',engineRan:true,
  firstDifference:execution.firstMismatch??execution.diffs[0]??null,feed,execution};
}
if(require.main===module){
 try{
  const args=process.argv.slice(2);
  if(args.length!==5)throw Error('Usage: node scripts/pine-reference-gate.cjs reference-chart.csv candidate-chart.csv strategy.pine config.json normalized-fills.json');
  if(fs.realpathSync(args[0])===fs.realpathSync(args[1]))throw Error('Supply separate reference and candidate exports, not the same file.');
  const [referenceCSV,candidateCSV,source,config,fills]=args.map(f=>fs.readFileSync(f,'utf8'));
  const r=run({referenceCSV,candidateCSV,source,spec:JSON.parse(config),fills});
  console.log(JSON.stringify(r,null,2));if(!r.passed)process.exitCode=1;
 }catch(e){console.error(e.message);process.exitCode=2;}
}
module.exports={run};

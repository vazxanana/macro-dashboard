'use strict';
// Local-only acceptance gate. Never acquires or uploads scripts, market data, or trades.
const fs=require('node:fs');
const {createHash}=require('node:crypto');
const {compareFeeds}=require('./pine-feed-check.cjs');
const {checkChart,readChartColumns}=require('./pine-chart-export.cjs');
const sha=x=>createHash('sha256').update(x).digest('hex');
const isVolumePolicy=value=>['required','not-used'].includes(value);
function validateWindow(window,name,maxRows){
 if(!window||!['firstTime','lastTime','rows'].every(k=>Number.isSafeInteger(window[k]))||
  window.firstTime>=window.lastTime||window.rows<5||window.rows>maxRows)
  throw Error(name+' requires firstTime, lastTime (Unix seconds), and rows from 5 to '+maxRows.toLocaleString('en-US')+'.');
}
function windowDifference(expected,feed){
 const observed={firstTime:feed.reference.first,lastTime:feed.reference.last,rows:feed.reference.rows};
 const field=Object.keys(observed).find(k=>observed[k]!==expected[k]);
 return field?{field,reference:expected[field],observed:observed[field]}:null;
}
function run({referenceCSV,candidateCSV,source,spec,fills,referenceLowerCSV,candidateLowerCSV}){
 if(!spec?.chartWindow)throw Error('Record chartWindow (warm-up start, last candle open, row count) independently from the CSVs.');
 const volumePolicy=spec.volumePolicy;
 if(!isVolumePolicy(volumePolicy))throw Error('Set volumePolicy to required, or not-used only after verifying the strategy does not read volume.');
 if(typeof fills!=='string')throw Error('Supply normalized same-run closed fills (use [] only when the reference has no closed fills).');
 const identity=spec.feedContract;
 if(!identity||!['referenceFeed','candidateFeed','instrument','session','timezone','chartType'].every(k=>typeof identity[k]==='string'&&identity[k].trim()))
  throw Error('Record both feed identifiers, instrument, session, timezone and chart type in feedContract.');
 if(identity.chartType!=='standard')throw Error('The offline gate accepts standard time-based candles only.');
 if(['magnifierSec','magnifierBars','preserveOpenPositions'].some(k=>Object.hasOwn(spec.options??{},k)))throw Error('Report Magnifier data through separate exports; the gate always preserves open positions.');
 const magnifier=spec.magnifier;
 if(magnifier!==undefined){
  if(!magnifier||typeof referenceLowerCSV!=='string'||typeof candidateLowerCSV!=='string')
   throw Error('Supply separate reference and candidate lower-candle exports for Magnifier.');
  const sec=magnifier.intervalSec;
  if(!Number.isSafeInteger(spec.baseSec)||!Number.isSafeInteger(sec)||sec<=0||sec>=spec.baseSec||spec.baseSec%sec)
   throw Error('Unsupported Magnifier interval: lower interval must divide the chart interval exactly. No cross-boundary fills inferred.');
  if(!isVolumePolicy(magnifier.volumePolicy))throw Error('Record a Magnifier volumePolicy (required or not-used).');
  validateWindow(magnifier.window,'magnifier.window',100000);
 }else if(referenceLowerCSV!==undefined||candidateLowerCSV!==undefined)throw Error('Record the Magnifier interval and independent lower window before providing lower exports.');
 validateWindow(spec.chartWindow,'chartWindow',50000);
 const hashes={referenceCSV:sha(referenceCSV),candidateCSV:sha(candidateCSV),source:sha(source),settings:sha(JSON.stringify(spec)),closedFills:sha(fills),
  ...(magnifier?{referenceLowerCSV:sha(referenceLowerCSV),candidateLowerCSV:sha(candidateLowerCSV)}:{})};
 const priceDiagnostics=spec.options?.mintick===undefined?{}:{mintick:spec.options.mintick};
 const feed=compareFeeds(referenceCSV,candidateCSV,priceDiagnostics);
 const base={hashes,volumePolicy,referenceParityVerified:false};
 if(!feed.aligned)return {...base,passed:false,stage:'candles',engineRan:false,firstDifference:feed.firstDifference,feed};
 if(volumePolicy==='required'&&!feed.volumeFullyCompared)return {...base,passed:false,stage:'volume',engineRan:false,firstDifference:{kind:'unpaired-volume'},feed};
 const difference=windowDifference(spec.chartWindow,feed);
 if(difference)return {...base,passed:false,stage:'window',engineRan:false,firstDifference:difference,feed};
 let lowerFeed,options={...spec.options,preserveOpenPositions:true};
 if(magnifier){
  const bounds={maxRows:100000};
  lowerFeed=compareFeeds(referenceLowerCSV,candidateLowerCSV,{...bounds,...priceDiagnostics});
  const failure=(stage,firstDifference)=>({...base,passed:false,stage,engineRan:false,firstDifference,feed,lowerFeed});
  if(!lowerFeed.aligned)return failure('lower-candles',lowerFeed.firstDifference);
  if(magnifier.volumePolicy==='required'&&!lowerFeed.volumeFullyCompared)return failure('lower-volume',{kind:'unpaired-volume'});
  const lowerDifference=windowDifference(magnifier.window,lowerFeed);
  if(lowerDifference)return failure('lower-window',lowerDifference);
  // Match exact child timestamps before replay. Do not ignore extra lower bars
  // outside chart candles, interpolate gaps or assign a child twice.
  const {bars:parents}=readChartColumns(candidateCSV);
  const {bars:children}=readChartColumns(candidateLowerCSV,[],bounds);
  const count=spec.baseSec/magnifier.intervalSec;
  if(parents.length*count>bounds.maxRows)throw Error('Magnifier exceeds the 100,000 lower candle replay limit.');
  let at=0;
  for(const parent of parents){
   for(let j=0;j<count;j++){
    const expected=parent.time+j*magnifier.intervalSec,actual=children[at++]?.time??null;
    if(actual!==expected)return failure('lower-coverage',{kind:'child-timestamp-mismatch',chartTime:parent.time,reference:expected,observed:actual});
   }
  }
  if(at!==children.length)return failure('lower-coverage',{kind:'extra-child-candle',time:children[at].time});
  options={...options,magnifierSec:magnifier.intervalSec,magnifierBars:children};
 }
 // Identical supplied candles permit reference plots to be replayed. This does
 // not independently attest provenance or compare outside the supplied window.
 const execution=checkChart(referenceCSV,source,{...spec,options},fills);
 const evidence={feed,...(lowerFeed?{lowerFeed}:{}),execution};
 if(magnifier&&execution.magnifierInterval!==magnifier.intervalSec)
  return {...base,...evidence,passed:false,stage:'magnifier-not-used',engineRan:true,firstDifference:{kind:'magnifier-not-used',reference:magnifier.intervalSec,observed:execution.magnifierInterval??null}};
 return {...base,...evidence,passed:execution.passed,stage:execution.passed?'asserted-agreement':'plots-or-closed-fills',engineRan:true,
  firstDifference:execution.firstMismatch??execution.diffs[0]??null};
}
if(require.main===module){
 try{
  const args=process.argv.slice(2);
  if(![5,7].includes(args.length))throw Error('Usage: node scripts/pine-reference-gate.cjs reference-chart.csv candidate-chart.csv strategy.pine config.json normalized-fills.json [reference-lower.csv candidate-lower.csv]');
  const charts=[args[0],args[1],...args.slice(5)].map(f=>fs.statSync(f));
  if(charts.some((a,i)=>charts.slice(0,i).some(b=>a.dev===b.dev&&a.ino===b.ino)))throw Error('Supply separate reference and candidate exports, not the same file.');
  const [referenceCSV,candidateCSV,source,config,fills,referenceLowerCSV,candidateLowerCSV]=args.map(f=>fs.readFileSync(f,'utf8'));
  const r=run({referenceCSV,candidateCSV,source,spec:JSON.parse(config),fills,referenceLowerCSV,candidateLowerCSV});
  console.log(JSON.stringify(r,null,2));if(!r.passed)process.exitCode=1;
 }catch(e){console.error(e.message);process.exitCode=2;}
}
module.exports={run};

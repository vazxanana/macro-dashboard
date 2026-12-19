'use strict';
// Compare authorized candle exports before comparing execution on them. Never interpolate.
const fs=require('node:fs');
const priceKeys=['open','high','low','close'];
const {readChartColumns}=require('./pine-chart-export.cjs');
function compareFeeds(referenceCSV,candidateCSV,options={}){
 const {mintick}=options;
 if(mintick!==undefined&&(!Number.isFinite(mintick)||mintick<=0))throw Error('mintick must be a positive finite instrument tick size');
 const priceFields={compared:0,matched:0,differing:0};
 const {bars:reference}=readChartColumns(referenceCSV,[],options);
 const {bars:candidate}=readChartColumns(candidateCSV,[],options);
 const describe=bars=>({rows:bars.length,first:bars[0].time,last:bars.at(-1).time});
 let i=0,j=0,sharedCandles=0,pairedVolumeRows=0,firstDifference=null,differingCandles=0;
 while(i<reference.length||j<candidate.length){
  const a=reference[i],b=candidate[j];
  let diff;
  if(!b||(a&&a.time<b.time)){diff={time:a.time,kind:'missing-candidate-candle',reference:a,candidate:null};i++;}
  else if(!a||b.time<a.time){diff={time:b.time,kind:'unexpected-candidate-candle',reference:null,candidate:b};j++;}
  else{
   sharedCandles++;
   const fields=[...priceKeys];
   if(a.volume!==undefined&&b.volume!==undefined){pairedVolumeRows++;fields.push('volume');}
   const differingFields=fields.filter(k=>a[k]!==b[k]);
   const wrongPrices=differingFields.filter(k=>k!=='volume').length;
   priceFields.compared+=priceKeys.length;
   priceFields.matched+=priceKeys.length-wrongPrices;priceFields.differing+=wrongPrices;
   if(differingFields.length){
    diff={time:a.time,kind:'candle-values-differ',differingFields,reference:a,candidate:b};
    if(!firstDifference)diff.fieldDeltas=differingFields.map(field=>{
     const delta=b[field]-a[field],ticks=field!=='volume'&&mintick!==undefined?delta/mintick:NaN;
     // Diagnostics only: rounded tick ratios remove subtraction noise and never affect equality.
     return {field,delta:Number.isFinite(delta)?delta:null,...(Number.isFinite(ticks)?{approxTicks:Number(ticks.toPrecision(10))}:{})};
    });
   }
   i++;j++;
  }
  if(diff){
   differingCandles++;
   if(!firstDifference)firstDifference={...diff,utc:new Date(diff.time*1000).toISOString()};
  }
 }
 return {comparedWithoutResampling:true,aligned:!differingCandles,reference:describe(reference),candidate:describe(candidate),
  sharedCandles,priceFields,...(mintick!==undefined?{mintick}:{}),pairedVolumeRows,volumeFullyCompared:pairedVolumeRows===reference.length&&pairedVolumeRows===candidate.length,
  differingCandles,firstDifference,referenceParityVerified:false};
}
if(require.main===module){
 try{
  const args=process.argv.slice(2);
  if(args.length!==2&&(args.length!==4||args[2]!=='--mintick'))throw Error('Usage: node scripts/pine-feed-check.cjs reference-chart.csv candidate-chart.csv [--mintick positive-number]');
  const options=args.length===4?{mintick:Number(args[3])}:{};
  const r=compareFeeds(...args.slice(0,2).map(p=>fs.readFileSync(p,'utf8')),options);
  console.log(JSON.stringify(r,null,2));if(!r.aligned)process.exitCode=1;
 }catch(e){console.error(e.message);process.exitCode=2;}
}
module.exports={compareFeeds};

'use strict';
// Normalised closed-trade ledgers, prices in native instrument units, UTC ms.
// This tool compares results; it does not assume TradingView or cTrader fills
// are equivalent when feed, spread, cost, or intrabar settings differ.
function parseLedger(csv){
 if(typeof csv!=='string'||csv.length>16000000)throw Error('Invalid ledger size.');
 const lines=csv.trim().split(/\r?\n/);
 if(lines.shift()!=='entry_ms,exit_ms,side,entry,exit')throw Error('Required header: entry_ms,exit_ms,side,entry,exit');
 if(lines.length>100000)throw Error('Too many trades.');
 return lines.filter(Boolean).map((l,i)=>{
  const parts=l.split(','),[a,b,side,c,d]=parts;
  const [entryMs,exitMs,entry,exit]=[a,b,c,d].map(Number);
  if(parts.length!==5||!Number.isSafeInteger(entryMs)||!Number.isSafeInteger(exitMs)||entryMs<0||exitMs<entryMs||!['buy','sell'].includes(side)||![entry,exit].every(x=>Number.isFinite(x)&&x>0))throw Error('Invalid trade row '+(i+2));
  return {entryMs,exitMs,side,entry,exit};
 });
}
function compare(expected,actual,{priceTolerance=0,timeToleranceMs=0}={}){
 if(!Array.isArray(expected)||!Array.isArray(actual)||![priceTolerance,timeToleranceMs].every(x=>Number.isFinite(x)&&x>=0))throw Error('Invalid comparison.');
 let mismatch=0,matched=0;const examples=[];
 for(let i=0;i<Math.max(expected.length,actual.length);i++){
  const a=expected[i],b=actual[i],fields=[];
  if(!a||!b)fields.push('missing trade');
  else{
   if(a.side!==b.side)fields.push('side');
   for(const k of ['entryMs','exitMs'])if(Math.abs(a[k]-b[k])>timeToleranceMs)fields.push(k);
   for(const k of ['entry','exit'])if(Math.abs(a[k]-b[k])>priceTolerance)fields.push(k);
  }
  if(fields.length){mismatch++;if(examples.length<50)examples.push({row:i+1,fields,expected:a||null,actual:b||null});}else matched++;
 }
 return {passed:mismatch===0&&expected.length>0,expected:expected.length,actual:actual.length,matched,mismatch,examples,priceTolerance,timeToleranceMs};
}
module.exports={parseLedger,compare};
if(require.main===module){
 const fs=require('node:fs'),[reference,candidate,tick='0',ms='0']=process.argv.slice(2);
 if(!reference||!candidate)throw Error('Usage: node research/edge/compare-ledgers.cjs reference.csv athos.csv [price tolerance] [time tolerance ms]');
 const r=compare(parseLedger(fs.readFileSync(reference,'utf8')),parseLedger(fs.readFileSync(candidate,'utf8')),{priceTolerance:Number(tick),timeToleranceMs:Number(ms)});
 console.log(JSON.stringify(r,null,2));if(!r.passed)process.exitCode=1;
}

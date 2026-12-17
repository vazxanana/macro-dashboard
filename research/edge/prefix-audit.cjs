// Prefix-invariance audit: detects changes to historical signals when later
// candles are withheld. Passing finite probes does not prove absence of bias.
'use strict';
async function auditSignals(run,bars,options={}){
 if(typeof run!=='function'||!Array.isArray(bars)||bars.length<20||bars.length>50000)throw Error('Supply 20–50,000 candles and a signal runner.');
 const n=bars.length, tolerance=options.tolerance??0;
 if(!Number.isFinite(tolerance)||tolerance<0)throw Error('Invalid tolerance.');
 const cuts=[...new Set([.25,.5,.75,.9].map(x=>Math.floor(n*x)))];
 const check=(v,len)=>{if(!Array.isArray(v)||v.length!==len||v.some(x=>!Number.isFinite(x)))throw Error('Runner must return one finite value per candle.');return v;};
 const full=check(await run(bars.map(b=>({...b}))),n);
 const findings=[];let compared=0,mismatches=0;
 for(const cut of cuts){
  const prefix=check(await run(bars.slice(0,cut).map(b=>({...b}))),cut);
  for(let i=0;i<cut;i++){
   compared++;
   if(Math.abs(full[i]-prefix[i])>tolerance){
    mismatches++;
    if(findings.length<50)findings.push({cut,index:i,time:bars[i].time,full:full[i],prefix:prefix[i]});
   }
  }
 }
 const repeat=check(await run(bars.map(b=>({...b}))),n);
 let nondeterministic=0;
 for(let i=0;i<n;i++)if(Math.abs(full[i]-repeat[i])>tolerance)nondeterministic++;
 return {passed:mismatches===0&&nondeterministic===0,cuts,compared,mismatches,nondeterministic,findings,limitation:'Finite prefix probes only; passing does not establish causality or absence of repainting.'};
}
module.exports={auditSignals};

// Prefix-invariance audit: detects changes to historical signals when later
// candles are withheld. Passing finite probes does not prove absence of bias.
'use strict';
async function auditSignals(run,bars,options={}){
 if(typeof run!=='function'||!Array.isArray(bars)||bars.length<20||bars.length>50000)throw Error('Supply 20–50,000 candles and a signal runner.');
 const n=bars.length, tolerance=options.tolerance??0;
 if(!Number.isFinite(tolerance)||tolerance<0)throw Error('Invalid tolerance.');
 const cuts=[...new Set([.25,.5,.75,.9].map(x=>Math.floor(n*x)))];
 const nullable=options.allowNull===true;
 const valid=x=>Number.isFinite(x)||(nullable&&x===null);
 const different=(a,b)=>a===null||b===null?a!==b:Math.abs(a-b)>tolerance;
 const check=(v,len)=>{if(!Array.isArray(v)||v.length!==len||v.some(x=>!valid(x)))throw Error('Runner must return one finite value per candle'+(nullable?' or null for warm-up periods.':'.'));return v.slice();};
 const cancelled=()=>{if(options.signal?.aborted)throw Error('Prefix audit cancelled.');};
 const evaluate=async input=>{cancelled();const result=check(await run(input),input.length);cancelled();return result;};
 const full=await evaluate(bars.map(b=>({...b})));
 const findings=[];let compared=0,mismatches=0;
 for(const cut of cuts){
  const prefix=await evaluate(bars.slice(0,cut).map(b=>({...b})));
  for(let i=0;i<cut;i++){
   compared++;
   if(different(full[i],prefix[i])){
    mismatches++;
    if(findings.length<50)findings.push({cut,index:i,time:bars[i].time,full:full[i],prefix:prefix[i]});
   }
  }
 }
 const repeat=await evaluate(bars.map(b=>({...b})));
 let nondeterministic=0;
 for(let i=0;i<n;i++)if(different(full[i],repeat[i]))nondeterministic++;
 return {passed:mismatches===0&&nondeterministic===0,cuts,compared,mismatches,nondeterministic,findings,limitation:'Finite prefix probes only; passing does not establish causality or absence of repainting.'};
}
module.exports={auditSignals};

'use strict';
(function(root){
  const validNumber=Number.isFinite;
  function snapshot(markets,timeframe,range,settings,asOf){
    if(!Array.isArray(markets)||markets.length<2||markets.length>24||new Set(markets).size!==markets.length||
      markets.some(x=>typeof x!=='string'||!/^[-a-z0-9]{1,24}$/.test(x))||
      !/^\d+[mhd]$/.test(timeframe)||!(/^(?:[1-9]\d{0,6}|since2020)$/.test(range))||
      !settings||typeof settings!=='object'||!Number.isSafeInteger(asOf))throw Error('Choose at least two valid markets and a historical range.');
    const spec=Object.freeze({...settings,p:Object.freeze({...settings.p})});
    return Object.freeze({markets:Object.freeze([...markets]),timeframe,range,spec,asOf});
  }
  async function run(plan,{load,evaluate,signal,progress=()=>{}}){
    const rows=[];
    function check(){if(signal?.aborted)throw new DOMException('Market test cancelled.','AbortError');}
    for(const market of plan.markets){
      check();progress(rows.length,plan.markets.length,market);
      try{
        const bars=await load(market,plan,signal);check();
        if(!Array.isArray(bars)||!bars.length)throw Error('No closed candles returned.');
        const result=evaluate(bars,plan.spec);
        if(!result||result.error||!result.stats)throw Error(result?.error||'No report returned.');
        rows.push({market,run:result,candles:bars.length,first:bars[0].time,last:bars.at(-1).time});
      }catch(error){check();rows.push({market,run:{error:String(error?.message||'Market unavailable').slice(0,240)}});}
    }
    check();return rows;
  }
  function report(plan,rows,aggregate){
    const find=key=>rows.find(r=>r.market===key);
    const per=aggregate.per.map(p=>{
      const r=find(p.market);
      if(p.error)return {market:p.market,status:'failed',error:p.error};
      return {market:p.market,status:'completed',candles:r.candles,firstOpenUTC:r.first,lastOpenUTC:r.last,
        trades:p.n,netR:p.total,meanR:p.mean,t:validNumber(p.t)?p.t:null,profitFactor:validNumber(p.pf)?p.pf:null,
        profitFactorState:p.pf===Infinity?'no-losses':validNumber(p.pf)?'number':'unavailable',holdoutTrades:p.oosN,holdoutMeanR:p.oosN?p.oosMean:null};
    });
    const completed=per.filter(p=>p.status==='completed').length;
    return {version:1,asOfUTC:new Date(plan.asOf).toISOString(),markets:[...plan.markets],timeframe:plan.timeframe,
      requestedCandles:plan.range,settings:plan.spec,completed,marketsReport:per,
      combined:completed>=2&&completed===plan.markets.length?{trades:aggregate.all.n,netR:aggregate.all.total,
        sequentialReturn:aggregate.account.ret,maxDrawdown:aggregate.account.maxDD,
        assumesTradesAreSequential:true,sharedMarginSimulated:false}:null};
  }
  const api={snapshot,run,report};
  if(typeof module==='object'&&module.exports)module.exports=api;else root.AstraeaPortfolio=Object.freeze(api);
})(typeof globalThis!=='undefined'?globalThis:this);

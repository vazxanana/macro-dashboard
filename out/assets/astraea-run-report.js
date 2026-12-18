'use strict';
(function(root){
 const reportedFields=['time','open','high','low','close','volume'];
 const sameAssumptions=['costPct','slipPct','spreadPts','leverage','swapLong','swapShort','stopOutPct','riskPct','startBal','oos'];
 function command(prompt){
  const q=String(prompt||'').trim().toLowerCase().replace(/^please\s+/,'').replace(/[.!? ]+$/,'').replace(/\s+/g,' ');
  if(/^(?:(?:show(?: me)?|report|summari[sz]e) )?(?:(?:the|my) )?(?:latest|most recent) (?:astraea )?(?:historical )?backtest(?: report| results?)?$/.test(q))return {type:'astraeaRunReport',topic:'latest'};
  if(/^compare (?:(?:the|my) )?(?:last|latest) two (?:astraea )?(?:historical )?(?:backtests|runs)$/.test(q))return {type:'astraeaRunReport',topic:'compare'};
  if(/^(?:show|report|inspect) (?:the )?(?:latest )?astraea (?:data|candle) coverage$/.test(q))return {type:'astraeaRunReport',topic:'coverage'};
  return null;
 }
 function snapshot(r){
  const m=r?.companionRun;
  return m&&['native','pine','python'].includes(m.engine)&&['chart','quotes'].includes(m.feed)?m:null;
 }
 function stamp(n){
  return Number.isSafeInteger(n)&&Math.abs(n)<=8640000000000
    ?new Date(n*1000).toISOString().slice(0,16).replace('T',' ')+' UTC':'unknown time';
 }
 function describe(r){
  const m=snapshot(r), st=r.stats||{}, eng={native:'Built-in rule',pine:'Pine',python:'Python'}[m.engine];
  const rated=r.trades.length, count=r.scriptFirst&&Array.isArray(r.unratedTrades)?rated+r.unratedTrades.length:rated;
  const finite=(v)=>Number.isFinite(v);
  let t=[m.market,r.frame,eng,m.feed==='quotes'?'imported bid/ask quotes':'workspace candles',
    r.n+' candles, '+stamp(r.t0)+' to '+stamp(r.t1),count+' simulated '+(count===1?'trade':'trades')].join(' · ');
  if(rated&&finite(st.total))t+=' · '+st.total.toFixed(2)+' R net';
  if(rated&&finite(st.winRate))t+=' · '+(100*st.winRate).toFixed(1)+'% win rate';
  if(m.engine==='pine'&&r.scriptFirst){
   t+=' · script-controlled risk';
   if(count!==rated)t+=' · R metrics cover '+rated+' trades with defined initial risk';
  }
  else if(finite(r.spec?.riskPct)&&finite(r.spec?.oos))t+=' · '+r.spec.riskPct+'% configured risk · '+r.spec.oos+'% held out';
  if(Number.isSafeInteger(r.outSample?.n))t+=' · '+r.outSample.n+' held-out trades';
  return t+'.';
 }
 function sameCandles(a,b){
  return Array.isArray(a)&&Array.isArray(b)&&a.length>0&&a.length<=100000&&a.length===b.length
    &&a.every((x,i)=>x&&b[i]&&reportedFields.every(k=>Object.is(x[k],b[i][k])));
 }
 function deltaReason(a,b){
  const m=snapshot(a), p=snapshot(b);
  if(m.engine!=='native'||p.engine!=='native'||m.feed!=='chart'||p.feed!=='chart')return 'comparison deltas require two built-in runs on workspace candles';
  if(m.market!==p.market||a.frame!==b.frame)return 'market or timeframe differs';
  if(!sameCandles(a.bars,b.bars))return 'the actual candle inputs differ or are unavailable';
  if(!a.spec||!b.spec||!sameAssumptions.every(k=>Number.isFinite(a.spec[k])&&a.spec[k]===b.spec[k]))return 'cost, risk, account, or holdout settings differ or are unavailable';
  return null;
 }
 function coverage(run,currentKey,running){
  const m=snapshot(run), bars=run?.bars;
  if(!m||!Array.isArray(bars)||!bars.length||bars.length>100000)
   return 'No inspectable candle inputs from a completed Astraea run are kept in this tab.'+(running?' A run is in progress.':'');
  const secs=/^(\d+)([mhdw])$/.exec(run.frame),interval=secs?Number(secs[1])*({m:60,h:3600,d:86400,w:604800}[secs[2]]):null;
  let previous=null,gaps=0,longest=0,withVolume=0;
  for(const bar of bars){
   const t=bar?.time;
   if(!Number.isSafeInteger(t)||Math.abs(t)>8640000000000||previous!==null&&t<=previous)
    return 'The latest completed Astraea run does not have strictly ordered, valid candle timestamps. No coverage summary was inferred.';
   if(previous!==null&&interval>0&&t-previous>interval){gaps++;longest=Math.max(longest,t-previous);}
   if(Number.isFinite(bar.volume)&&bar.volume>=0)withVolume++;
   previous=t;
  }
  let text='Latest Astraea backtest data: '+m.market+' · '+run.frame+' · '+bars.length+' input candles from '+(m.feed==='quotes'?'imported bid/ask quotes':'workspace candles')+' · '+stamp(bars[0].time)+' to '+stamp(previous)+' (candle opens).';
  if(interval>0&&bars.length>1){
   text+=' '+gaps+' interval '+(gaps===1?'gap':'gaps')+' longer than '+run.frame+(gaps?' (largest: '+(longest/60).toFixed(longest%60?2:0)+' min)':'')+'.';
  }
  text+=' '+withVolume+' of '+bars.length+' candles contain volume.';
  if(currentKey!==run.key)text+=' Current setup differs from the completed run.';
  if(running)text+=' A new run is still in progress.';
  return text+' Gaps can include normal market closures; this does not verify feed completeness, intrabar coverage, or TradingView parity. No new data was fetched.';
 }
 function report(topic,{runs=[],selected=null,currentKey=null,running=false}={}){
  if(topic==='coverage')return coverage(runs[0],currentKey,running);
  if(!['latest','compare'].includes(topic))throw Error('Unsupported Astraea report.');
  const latest=runs[0],previous=runs[1];
  if(!snapshot(latest)||!Array.isArray(latest.trades))return 'No completed historical backtest is recorded in this tab.'+(running?' A run is in progress.':'');
  let line='Latest completed historical backtest: '+describe(latest);
  if(selected&&selected!==latest)line+=' The result currently open in Astraea is not this latest run.';
  if(latest.key!==currentKey)line+=' Current settings or Pine source differ from that run.';
  else if(snapshot(latest).engine==='python')line+=' This does not verify that the current Python source matches.';
  if(running)line+=' A new run is still in progress.';
  if(topic==='compare'){
   if(!snapshot(previous)||!Array.isArray(previous.trades))return line+' Run another historical test to compare two completed runs.';
   line+=' Previous completed run: '+describe(previous);
   const why=deltaReason(latest,previous);
   if(why)return line+' No like-for-like delta: '+why+'.';
   const diff=latest.trades.length-previous.trades.length, a=latest.stats?.total,b=previous.stats?.total;
   line+=' Same candles and cost, risk, account and holdout assumptions. Latest minus previous: '+(diff>0?'+':'')+diff+' simulated '+(Math.abs(diff)===1?'trade':'trades');
   if(Number.isFinite(a)&&Number.isFinite(b)){const d=a-b;line+=', '+(d>0?'+':'')+d.toFixed(2)+' R net';}
   return line+'. Strategy settings can differ; this is descriptive, not a significance test or an out-of-sample claim.';
  }
  return line+' No new test was run.';
 }
 const api={command,report};if(typeof module==='object'&&module.exports)module.exports=api;else root.AstraeaRunReport=Object.freeze(api);
})(typeof globalThis!=='undefined'?globalThis:this);

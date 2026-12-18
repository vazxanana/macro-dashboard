'use strict';
(function(root){
 function candleCSV({bars,index,partIndex=null,cursor,interval,symbol,timeframe}){
  if(!Array.isArray(bars)||!Number.isSafeInteger(index)||index<0||index>bars.length||
      !Number.isSafeInteger(cursor)||!Number.isSafeInteger(interval)||interval<1||
      (partIndex!==null&&(!Number.isSafeInteger(partIndex)||partIndex<0||partIndex>=bars.length)))
   throw Error('Replay candle selection is not valid.');
  const stop=partIndex===null?index:Math.min(index,partIndex);
  const rows=[];let first=null,last=null;
  for(let i=0;i<stop;i++){
   const b=bars[i],t=b?.time;
   if(!Number.isSafeInteger(t)||t<0||(last!==null&&t<=last))throw Error('Replay candle timestamps are invalid.');
   if(t+interval>cursor)break; // Undo and timeframe switches must not reveal future or forming candles.
   if(![b.open,b.high,b.low,b.close].every(Number.isFinite)||b.high<Math.max(b.open,b.close)||b.low>Math.min(b.open,b.close))
    throw Error('Replay candle prices are invalid.');
   const v=Number.isFinite(b.volume)&&b.volume>=0?b.volume:'';
   rows.push([t,b.open,b.high,b.low,b.close,v].join(','));
   if(first===null)first=t;last=t;
  }
  if(!rows.length)throw Error('Load a replay with at least one completed candle first.');
  const token=(s)=>String(s||'').replace(/[^a-z0-9_-]+/gi,'').slice(0,20)||'chart';
  return {filename:'replayed-candles-'+token(symbol)+'-'+token(timeframe)+'-'+first+'-'+last+'.csv',
   text:['time,open,high,low,close,volume',...rows].join('\n')+'\n',count:rows.length};
 }
 const api={candleCSV};
 if(typeof module==='object'&&module.exports)module.exports=api;
 else root.BT_REPLAY_EVIDENCE=api;
})(globalThis);

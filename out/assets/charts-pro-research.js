/* Shared by the Charts Pro evidence panel and its local tests. */
(function(host,make){
  const api=make();
  if(typeof module==='object'&&module.exports)module.exports=api;
  else host.CPResearch=api;
})(typeof globalThis==='object'?globalThis:this,function(){
  'use strict';
  function closeAt(time,frame){
    if(!Number.isFinite(time)||!frame||!Number.isFinite(frame.sec)||frame.sec<=0)return null;
    const d=new Date(time*1000);
    if(frame.id==='1M')return Date.UTC(d.getUTCFullYear(),d.getUTCMonth()+1,1)/1000;
    if(frame.id==='1Y')return Date.UTC(d.getUTCFullYear()+1,0,1)/1000;
    return time+frame.sec;
  }
  function isElapsed(b,frame,now){
    const end=closeAt(b.time,frame);
    return end!==null&&end<=now;
  }
  function capture(rows,frame,now){
    return rows.filter(b=>isElapsed(b,frame,now)).map(({time,open,high,low,close,volume})=>({time,open,high,low,close,volume}));
  }
  function coverage(rows,frame,now){
    const closed=capture(rows,frame,now), gaps=[];
    let breaks=0, spacing=0;
    for(let i=1;i<rows.length;i++){
      const expected=closeAt(rows[i-1].time,frame), actual=rows[i].time;
      if(expected!==null&&actual>expected){
        breaks++;
        if(gaps.length<3)gaps.push({expected,actual});
      }else if(expected!==null&&actual<expected) spacing++;
    }
    return {count:rows.length,elapsed:closed.length,stillOpen:rows.length-closed.length,
      first:rows[0]?.time??null,last:rows.at(-1)?.time??null,lastElapsed:closed.at(-1)?.time??null,breaks,spacing,gaps};
  }
  function feedSource(src){return src==='CNBC'||src==='OANDA'||src==='Kraken'?src:null;}
  function rowTuples(rows){return rows.map(b=>[b.time,b.open,b.high,b.low,b.close,Number.isFinite(b.volume)?b.volume:null]);}
  async function evidence(rows,frame,now,market,requested,reported,replay){
    const bars=rowTuples(capture(rows,frame,now));
    if(!bars.length)return null;
    let sha256=null;
    if(globalThis.crypto?.subtle){
      const digest=await globalThis.crypto.subtle.digest('SHA-256',new TextEncoder().encode(JSON.stringify(bars)));
      sha256=Array.from(new Uint8Array(digest),v=>v.toString(16).padStart(2,'0')).join('');
    }
    return {format:'aureumdesk.charts-pro.candle-evidence',version:1,market,interval:frame.id,
      feed:{requested:feedSource(requested),reported:feedSource(reported),aggregation:frame.id==='1Y'?'monthly-to-yearly':null},
      scope:replay?'replay-visible elapsed candles':'loaded elapsed candles',cutoffUtc:new Date(now*1000).toISOString(),
      caveat:'Elapsed intervals only; upstream feed finality is not independently verified. Derived periods may contain partial underlying history.',
      fields:['time_epoch_seconds_utc','open','high','low','close','volume'],count:bars.length,sha256,bars};
  }
  function utcDate(value){
    const s=typeof value==='string'?value.trim():'',m=s.match(/^(\d{4}-\d{2}-\d{2})(?:[ T](\d{2}:\d{2})(?::(\d{2}))?Z?)?$/);
    if(!m)return null;
    const iso=m[1]+'T'+(m[2]||'00:00')+':'+(m[3]||'00');
    const t=Date.parse(iso+'Z');
    return Number.isFinite(t)&&new Date(t).toISOString().slice(0,19)===iso?t/1000:null;
  }
  function locate(rows,frame,t){
    if(!rows.length)return null;
    if(t<rows[0].time)return {index:0,kind:'before'};
    let lo=0,hi=rows.length;
    while(lo<hi){const mid=(lo+hi)>>1;if(rows[mid].time<=t)lo=mid+1;else hi=mid;}
    const last=rows[lo-1],end=closeAt(last.time,frame);
    if(t===last.time||end!==null&&t<end)return {index:lo-1,kind:'within'};
    return lo<rows.length?{index:lo,kind:'break'}:{index:rows.length-1,kind:'after'};
  }
  return Object.freeze({closeAt,isElapsed,capture,coverage,feedSource,evidence,utcDate,locate});
});

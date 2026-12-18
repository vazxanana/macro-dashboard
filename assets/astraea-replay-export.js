'use strict';
// Static, local-only handoff. Project the live result via a strict allow-list;
// never serialize the run object, source, broker CSV, or arbitrary trade notes.
(function(root){
  const LIMIT=500, CANDLE_LIMIT=100000, CONTEXT=6, WINDOW=48;
  const MARKETS=Object.freeze({
    xau:'Gold (XAU/USD)',xag:'Silver (XAG/USD)',nas100:'Nasdaq 100',spx500:'S&P 500',us30:'Dow 30',de40:'DAX 40',
    uk100:'FTSE 100',wtico:'WTI crude',eurusd:'EUR/USD',gbpusd:'GBP/USD',usdjpy:'USD/JPY',audusd:'AUD/USD',
    usdcad:'USD/CAD',usdchf:'USD/CHF',nzdusd:'NZD/USD',eurjpy:'EUR/JPY',gbpjpy:'GBP/JPY'
  });
  const FRAME=/^(?:[1-9][0-9]{0,2})[smhdw]$/;
  const price=v=>typeof v==='number'&&Number.isFinite(v)&&Math.abs(v)<=1e15;
  const time=v=>typeof v==='number'&&Number.isFinite(v)&&Math.abs(v)<=8640000000000;
  const text=v=>String(v).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
  const stamp=t=>time(t)?new Date(t*1000).toISOString().replace('T',' ').replace(/\.000Z$/,' UTC').replace(/Z$/,' UTC'):'Not recorded';
  const px=v=>price(v)?String(v):'Not recorded';
  function ranges(i,j,n){
    const lo=Math.max(0,i-CONTEXT),hi=Math.min(n-1,j+CONTEXT);
    if(hi-lo+1<=WINDOW)return [[lo,hi,'Entry and exit']];
    return [[lo,Math.min(j-1,i+CONTEXT),'Entry window'],[Math.max(i+CONTEXT+1,j-CONTEXT),hi,'Exit window']];
  }
  function chart(B,start,end,which,t,seq){
    const bars=B.slice(start,end+1), W=860,H=200, pad=18, edge=112, step=(W-pad-edge)/bars.length;
    const marks=[['Entry','E',t.i,t.entry,'entry'],['Exit','X',t.j,t.exit,'exit']].filter(x=>x[2]>=start&&x[2]<=end);
    const max=Math.max(...bars.map(b=>b.high),...marks.map(m=>m[3])),min=Math.min(...bars.map(b=>b.low),...marks.map(m=>m[3]));
    const drift=max-min||Math.max(Math.abs(min)*0.0001,0.01);
    const x=i=>pad+(i-start+.5)*step, y=v=>32+((max-v)/drift)*(H-68);
    const num=v=>v.toFixed(2), up=[],down=[];
    for(let i=0;i<bars.length;i++){
      const b=bars[i],xx=x(start+i), top=y(Math.max(b.open,b.close)), bot=Math.max(top+1,y(Math.min(b.open,b.close))), half=Math.min(step*.27,6);
      (b.close>=b.open?up:down).push('M'+num(xx)+' '+num(y(b.high))+'V'+num(y(b.low))+'M'+num(xx-half)+' '+num(top)+'H'+num(xx+half)+'V'+num(bot)+'H'+num(xx-half)+'Z');
    }
    const grid=Array.from({length:max===min?1:4},(_,i)=>{
      const p=max-(max-min)*i/3, yy=y(p);
      return '<path class="grid" d="M'+pad+' '+num(yy)+'H'+(W-edge)+'"/><text class="axis" x="'+(W-edge+8)+'" y="'+num(yy+4)+'">'+text(Number(p.toPrecision(8)))+'</text>';
    }).join('');
    const fills=marks.map(([label,letter,index,value,cls],i)=>{
      const xx=x(index), yy=y(value), top=marks.length===2&&marks[0][2]===marks[1][2]?xx+(i?10:-10):xx;
      return '<g class="'+cls+'"><title>'+label+' candle '+text(stamp(B[index].time))+'; fill '+text(px(value))+'</title><path d="M'+num(top)+' 18L'+num(xx)+' '+num(yy)+'"/><circle cx="'+num(xx)+'" cy="'+num(yy)+'" r="'+(cls==='exit'?7:4)+'"/><text x="'+num(top)+'" y="13" text-anchor="middle">'+letter+'</text></g>';
    }).join('');
    const axis='<text class="axis" x="'+pad+'" y="'+(H-5)+'">'+text(stamp(bars[0].time))+'</text>'+(bars.length>1?'<text class="axis" text-anchor="end" x="'+(W-edge)+'" y="'+(H-5)+'">'+text(stamp(bars[bars.length-1].time))+'</text>':'');
    const id='chart-title-'+seq+'-'+start;
    return '<figure><figcaption>'+which+' · '+bars.length+' candles</figcaption><svg viewBox="0 0 '+W+' '+H+'" role="img" aria-labelledby="'+id+'"><title id="'+id+'">'+which+' for trade '+seq+'; E marks entry, X marks exit</title>'+grid+'<path class="up" d="'+up.join('')+'"/><path class="down" d="'+down.join('')+'"/>'+fills+axis+'</svg></figure>';
  }
  const styles=`*{box-sizing:border-box}body{max-width:980px;margin:auto;padding:20px;color:#162338;background:#f4f7fb;font:15px/1.5 system-ui,sans-serif}h1{font-size:clamp(1.7rem,5vw,2.7rem);line-height:1.15;margin:.3rem 0}h2{font-size:1.1rem;margin:0}header,section{background:white;border:1px solid #d6e0ed;border-radius:12px;padding:1rem;margin:0 0 1rem}header{border-top:5px solid #145ec3}.eyebrow{font-weight:750;color:#145091;letter-spacing:.07em;margin:0}.meta{color:#40536a}.metrics{display:flex;flex-wrap:wrap;gap:.45rem 1.5rem;margin:.5rem 0}.metrics div{min-width:120px}.metrics dt{font-size:.77rem;color:#40536a}.metrics dd{margin:0;font-weight:650}nav ul{display:flex;flex-wrap:wrap;gap:.35rem 1rem;list-style:none;padding:0}a{color:#124f9f}figure{margin:.8rem 0 0}figcaption{color:#40536a;font-weight:650}.up{fill:#12846f;stroke:#106a59}.down{fill:#ce4863;stroke:#a92d47}.grid{stroke:#dbe4ee}.axis{fill:#40536a;font-size:12px}.entry,.exit{fill:none;stroke-width:1.6}.entry{stroke:#145ec3}.exit{stroke:#965100}.entry text,.exit text{fill:#162338;stroke:none;font-size:13px;font-weight:800}.entry circle{fill:#145ec3}svg{display:block;width:100%;height:auto}.top{font-size:.8rem}@media print{body{padding:0;background:#fff}section{break-inside:avoid}nav,.top{display:none}}`;
  function readRun(run){
    const B=run?.bars,T=run?.trades,U=run?.unratedTrades??[];
    if(!Array.isArray(B)||!B.length||!Array.isArray(T)||!Array.isArray(U))throw Error('Run a backtest with candle and trade data first.');
    const total=T.length+U.length;
    if(!total)throw Error('There are no closed trades to export.');
    if(total>LIMIT||B.length>CANDLE_LIMIT)throw Error('Use a smaller run to export up to '+LIMIT+' closed trades and '+CANDLE_LIMIT+' candles.');
    for(let i=0;i<B.length;i++){
      const b=B[i];
      if(!b||!time(b.time)||(i&&b.time<=B[i-1].time)||![b.open,b.high,b.low,b.close].every(price)||b.low>Math.min(b.open,b.close)||b.high<Math.max(b.open,b.close))
        throw Error('Candle '+(i+1)+' is missing or invalid. No partial replay was exported.');
    }
    const all=[...T,...U].map((r,k)=>{
      if(!r||!Number.isSafeInteger(r.i)||!Number.isSafeInteger(r.j)||r.i<0||r.i>r.j||r.j>=B.length||!price(r.entry)||!price(r.exit)||![1,-1].includes(r.dir))
        throw Error('Trade '+(k+1)+' lacks valid fill prices or candle indexes. No partial replay was exported.');
      return {i:r.i,j:r.j,t0:time(r.t0)?r.t0:null,t1:time(r.t1)?r.t1:null,dir:r.dir,entry:r.entry,exit:r.exit,
        R:k<T.length&&price(r.R)?r.R:null,quantity:price(r.qty)&&r.qty>0?r.qty:price(r.units)&&r.units>0?r.units:null};
    }).sort((a,b)=>a.i-b.i||(a.t0??B[a.i].time)-(b.t0??B[b.i].time)||a.j-b.j);
    return {B,T,U,all};
  }
  function build(run){
    const {B,all}=readRun(run);
    const marketKey=typeof run.market==='string'?run.market.replace(/^Pine · /,''):'';
    return render(B,all,marketKey,run.frame,run.tickSource===true,false);
  }

  // Private handoff wire format deliberately excludes report balances, names,
  // risk metrics, script text, fill notes and original broker quotes.
  const SHARE_CANDLES=1000, SHARE_FILLS=100, SHARE_BYTES=128*1024;
  const SHARE_FRAME=/^(?:(?:5|10|15|30)s|(?:1|2|3|5|10|15|20|30|45)m|(?:1|2|3|4|6|8|12)h|1[dwM])$/;
  const SHARE_MARKET=/^[a-z0-9_-]{1,24}$/;
  const second=v=>Number.isSafeInteger(v)&&v>=0&&time(v);
  function rangeEnd(t,frame){
    if(frame==='1M'){
      const d=new Date(t*1000), day=d.getUTCDate();
      d.setUTCDate(1);d.setUTCMonth(d.getUTCMonth()+1);
      const next=new Date(d);next.setUTCMonth(next.getUTCMonth()+1);next.setUTCDate(0);
      d.setUTCDate(Math.min(day,next.getUTCDate()));
      return d.valueOf()/1000;
    }
    const units={s:1,m:60,h:3600,d:86400,w:604800};
    return t+Number(frame.slice(0,-1))*units[frame.slice(-1)];
  }
  function locate(candles,t,frame){
    let lo=0,hi=candles.length;
    while(lo<hi){const m=(lo+hi)>>1;if(candles[m].time<=t)lo=m+1;else hi=m;}
    const i=lo-1;
    return i>=0&&t<rangeEnd(candles[i].time,frame)?i:-1;
  }
  function candle(b){
    if(!b||!second(b.time)||![b.open,b.high,b.low,b.close].every(price)||b.low>Math.min(b.open,b.close)||b.high<Math.max(b.open,b.close))
      throw Error('A captured candle has an invalid time or OHLC price.');
    return Object.freeze({time:b.time,open:b.open,high:b.high,low:b.low,close:b.close});
  }
  function fill(r){
    if(!r||!second(r.entryTime)||!second(r.exitTime)||r.entryTime>r.exitTime||!['buy','sell'].includes(r.side)||
      !price(r.entryPrice)||!price(r.exitPrice)||(r.quantity!==null&&(!price(r.quantity)||r.quantity<=0)))
      throw Error('A captured trade has invalid or unrecorded fill details.');
    return Object.freeze({entryTime:r.entryTime,exitTime:r.exitTime,side:r.side,quantity:r.quantity,entryPrice:r.entryPrice,exitPrice:r.exitPrice});
  }
  function clean(payload){
    const {market,timeframe,candles,fills}=payload||{};
    if(typeof market!=='string'||!SHARE_MARKET.test(market)||typeof timeframe!=='string'||!SHARE_FRAME.test(timeframe))
      throw Error('Choose a recognised market and timeframe for a private handoff.');
    if(!Array.isArray(candles)||!candles.length||candles.length>SHARE_CANDLES||
      !Array.isArray(fills)||!fills.length||fills.length>SHARE_FILLS)
      throw Error('Choose a run with 1–100 closed trades and up to 1,000 captured candles.');
    const cleanCandles=Array.from(candles,candle),cleanFills=Array.from(fills,fill);
    if(cleanCandles.some((b,i)=>i>0&&b.time<=cleanCandles[i-1].time))
      throw Error('Captured candles must be in strictly ascending order.');
    if(cleanFills.some(f=>locate(cleanCandles,f.entryTime,timeframe)<0||locate(cleanCandles,f.exitTime,timeframe)<0))
      throw Error('A recorded entry or exit is outside its captured candle windows.');
    const output=Object.freeze({market,timeframe,candles:Object.freeze(cleanCandles),fills:Object.freeze(cleanFills)});
    // Wire values are restricted to ASCII, so length and UTF-8 bytes agree.
    if(JSON.stringify(output).length>SHARE_BYTES)throw Error('The chart snapshot exceeds the 128 KiB sharing limit.');
    return output;
  }
  function capture(run){
    const {B,T,U,all}=readRun(run);
    if(T.length+U.length>SHARE_FILLS)throw Error('Choose a run with no more than 100 closed trades for a private handoff.');
    const market=run?.companionRun?.market??(typeof run.market==='string'?run.market.replace(/^Pine · /,''):'');
    const timeframe=run.frame;
    if(typeof market!=='string'||!SHARE_MARKET.test(market)||typeof timeframe!=='string'||!SHARE_FRAME.test(timeframe))
      throw Error('Choose a recognised market and timeframe for a private handoff.');
    let gaps=0;
    const fills=all.map(t=>{
      if(!second(t.t0)||!second(t.t1))throw Error('Private handoff needs recorded whole-second fill times. Use the offline replay for fractional or missing times.');
      if(locate(B,t.t0,timeframe)!==t.i||locate(B,t.t1,timeframe)!==t.j)
        throw Error('A recorded fill time does not match its candle. Use the offline replay for its original bar placement.');
      return {entryTime:t.t0,exitTime:t.t1,side:t.dir>0?'buy':'sell',quantity:t.quantity,entryPrice:t.entry,exitPrice:t.exit};
    });
    function slots(context){
      const ids=new Set();
      for(const {i,j} of all){
        // Share only the context immediately around the two fills, not the
        // entire market series or even the candles between distant fills.
        for(const n of [i,j])for(let q=Math.max(0,n-context);q<=Math.min(B.length-1,n+context);q++)ids.add(q);
      }
      return [...ids].sort((a,b)=>a-b);
    }
    for(let n=CONTEXT;n>=0;n--){
      const ids=slots(n);
      if(ids.length>SHARE_CANDLES)continue;
      try{return clean({market,timeframe,candles:ids.map(i=>B[i]),fills});}
      catch(e){if(!/128 KiB/.test(e.message))throw e;gaps++;}
    }
    throw Error(gaps?'The chart snapshot exceeds the 128 KiB sharing limit.':'The chart snapshot exceeds the 1,000-candle sharing limit.');
  }
  function sharedRanges(B,t,frame){
    function context(i){
      let lo=i,hi=i;
      while(lo>0&&i-lo<CONTEXT&&rangeEnd(B[lo-1].time,frame)===B[lo].time)lo--;
      while(hi<B.length-1&&hi-i<CONTEXT&&rangeEnd(B[hi].time,frame)===B[hi+1].time)hi++;
      return [lo,hi];
    }
    const [a,b]=context(t.i),[c,d]=context(t.j);
    if((c<=b||(c===b+1&&rangeEnd(B[b].time,frame)===B[c].time))&&d-a+1<=WINDOW)return [[a,d,'Entry and exit']];
    return [[a,Math.min(b,t.j-1),'Entry window'],[Math.max(c,t.i+1),d,'Exit window']];
  }
  function preview(payload){
    const P=clean(payload), B=P.candles;
    const fills=P.fills.map(f=>({i:locate(B,f.entryTime,P.timeframe),j:locate(B,f.exitTime,P.timeframe),t0:f.entryTime,t1:f.exitTime,
      entry:f.entryPrice,exit:f.exitPrice,dir:f.side==='buy'?1:-1,quantity:f.quantity,R:null}));
    return render(B,fills,P.market,P.timeframe,false,true);
  }

  function render(B,all,marketKey,frameKey,tickSource,shared){
    const total=all.length;
    const market=Object.hasOwn(MARKETS,marketKey)?MARKETS[marketKey]:shared?marketKey:'Market not disclosed';
    const frame=typeof frameKey==='string'&&(shared?SHARE_FRAME:FRAME).test(frameKey)?frameKey:'Timeframe not disclosed';
    const detail=(k,v)=>'<div><dt>'+k+'</dt><dd>'+text(v)+'</dd></div>';
    const list=all.map((t,k)=>{
      const seq=k+1, parts=shared?sharedRanges(B,t,frameKey):ranges(t.i,t.j,B.length), caption=parts.length>1?'<p class="meta">Middle candles omitted between the two views. The two price scales are independent.</p>':'';
      return '<section id="trade-'+seq+'"><h2>Trade '+seq+' · '+(t.dir>0?'Long':'Short')+'</h2><dl class="metrics">'+
        detail('Entry fill',px(t.entry))+detail('Exit fill',px(t.exit))+(shared?detail('Recorded quantity',px(t.quantity)):detail('Net R',t.R==null?'Not rated':t.R.toFixed(3)))+
        detail('Recorded entry time',stamp(t.t0))+detail('Recorded exit time',stamp(t.t1))+'</dl>'+caption+
        parts.map(([lo,hi,label])=>chart(B,lo,hi,label,t,seq)).join('')+'<a class="top" href="#trades">Back to trade index</a></section>';
    }).join('');
    const nav=all.map((t,k)=>'<li><a href="#trade-'+(k+1)+'">'+(k+1)+' '+(t.dir>0?'Long':'Short')+'</a></li>').join('');
    const note=shared?'Only captured candles are shown; breaks are not filled or interpolated. Times are the recorded simulation fills.':tickSource?'Quote-replay fill times are shown when recorded; the chart displays candles.':'Candle-mode timestamps identify recorded bars, not exact intrabar fill times.';
    return {html:'<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta http-equiv="Content-Security-Policy" content="default-src \'none\'; style-src \'unsafe-inline\'; form-action \'none\'; base-uri \'none\'"><title>Astraea trade replay</title><style>'+styles+'</style></head><body><main><header><p class="eyebrow">ASTRAEA / HISTORICAL SIMULATION</p><h1>Trade replay</h1><p>'+text(market)+' · '+text(frame)+' · '+total+' closed trade'+(total===1?'':'s')+'</p><p class="meta"><strong>E</strong> = entry fill; <strong>X</strong> = exit fill. '+note+' No broker orders were placed by this export.</p><p class="meta">This file contains candle prices and simulated fills; give it only to your intended recipient. It carries no strategy source or account details.</p></header><nav id="trades" aria-label="Trade index"><h2>Trade index</h2><ul>'+nav+'</ul></nav>'+list+'</main></body></html>',filename:'astraea-trade-replay.html',tradeCount:total};
  }
  const api=Object.freeze({build,capture,preview});
  if(typeof module==='object'&&module.exports)module.exports=api;
  else root.AstraeaReplayExport=api;
})(typeof globalThis!=='undefined'?globalThis:this);

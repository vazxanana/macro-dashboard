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
  function build(run){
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
        R:k<T.length&&price(r.R)?r.R:null};
    }).sort((a,b)=>a.i-b.i||(a.t0??B[a.i].time)-(b.t0??B[b.i].time)||a.j-b.j);
    const marketKey=typeof run.market==='string'?run.market.replace(/^Pine · /,''):'';
    const market=Object.hasOwn(MARKETS,marketKey)?MARKETS[marketKey]:'Market not disclosed';
    const frame=typeof run.frame==='string'&&FRAME.test(run.frame)?run.frame:'Timeframe not disclosed';
    const detail=(k,v)=>'<div><dt>'+k+'</dt><dd>'+text(v)+'</dd></div>';
    const list=all.map((t,k)=>{
      const seq=k+1, parts=ranges(t.i,t.j,B.length), caption=parts.length>1?'<p class="meta">Middle candles omitted between the two views. The two price scales are independent.</p>':'';
      return '<section id="trade-'+seq+'"><h2>Trade '+seq+' · '+(t.dir>0?'Long':'Short')+'</h2><dl class="metrics">'+
        detail('Entry fill',px(t.entry))+detail('Exit fill',px(t.exit))+detail('Net R',t.R==null?'Not rated':t.R.toFixed(3))+
        detail('Recorded entry time',stamp(t.t0))+detail('Recorded exit time',stamp(t.t1))+'</dl>'+caption+
        parts.map(([lo,hi,label])=>chart(B,lo,hi,label,t,seq)).join('')+'<a class="top" href="#trades">Back to trade index</a></section>';
    }).join('');
    const nav=all.map((t,k)=>'<li><a href="#trade-'+(k+1)+'">'+(k+1)+' '+(t.dir>0?'Long':'Short')+'</a></li>').join('');
    const note=run.tickSource===true?'Quote-replay fill times are shown when recorded; the chart displays candles.':'Candle-mode timestamps identify recorded bars, not exact intrabar fill times.';
    return {html:'<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta http-equiv="Content-Security-Policy" content="default-src \'none\'; style-src \'unsafe-inline\'; form-action \'none\'; base-uri \'none\'"><title>Astraea trade replay</title><style>'+styles+'</style></head><body><main><header><p class="eyebrow">ASTRAEA / HISTORICAL SIMULATION</p><h1>Trade replay</h1><p>'+text(market)+' · '+text(frame)+' · '+total+' closed trade'+(total===1?'':'s')+'</p><p class="meta"><strong>E</strong> = entry fill; <strong>X</strong> = exit fill. '+note+' No broker orders were placed by this export.</p><p class="meta">This file contains candle prices and simulated fills; give it only to your intended recipient. It carries no strategy source or account details.</p></header><nav id="trades" aria-label="Trade index"><h2>Trade index</h2><ul>'+nav+'</ul></nav>'+list+'</main></body></html>',filename:'astraea-trade-replay.html',tradeCount:total};
  }
  const api=Object.freeze({build});
  if(typeof module==='object'&&module.exports)module.exports=api;
  else root.AstraeaReplayExport=api;
})(typeof globalThis!=='undefined'?globalThis:this);

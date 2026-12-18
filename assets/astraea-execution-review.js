/* Completed historical executions: local filtering and export only. */
(function(host,create){
  const api=create();
  if(typeof module==='object'&&module.exports)module.exports=api;
  else host.AstraeaExecutionReview=api;
})(typeof globalThis==='object'?globalThis:this,function(){
  'use strict';
  function classify(t,rated){
    return !rated||!Number.isFinite(t.R)?'unrated':t.R>0?'win':t.R<0?'loss':'flat';
  }
  function rowsOf(run){
    return [
      ...(run.trades||[]).map((trade,i)=>({trade,i,rated:true})),
      ...(run.unratedTrades||[]).map((trade,i)=>({trade,i,rated:false}))
    ].map(({trade,i,rated})=>({trade,i,rated,key:(rated?'rated-':'unrated-')+i,
      side:trade.dir>0?'buy':'sell',outcome:classify(trade,rated),reason:String(trade.why||'Unspecified')}));
  }
  function filter(rows,f={}){
    const select=rows.filter(x=>(!f.side||x.side===f.side)&&(!f.outcome||x.outcome===f.outcome)&&(!f.reason||x.reason===f.reason));
    const key=x=>Number.isFinite(x.trade.t1)?x.trade.t1:-Infinity;
    const desc=(a,b)=>key(a)===key(b)?a.key.localeCompare(b.key):key(a)>key(b)?-1:1;
    return select.sort((a,b)=>{
      if(f.sort==='oldest')return key(a)===key(b)?desc(a,b):-desc(a,b);
      if(f.sort==='best'||f.sort==='worst'){
        const ar=a.rated&&Number.isFinite(a.trade.R),br=b.rated&&Number.isFinite(b.trade.R);
        if(ar!==br)return ar?-1:1;
        if(ar&&a.trade.R!==b.trade.R)return f.sort==='best'?b.trade.R-a.trade.R:a.trade.R-b.trade.R;
      }
      return desc(a,b);
    });
  }
  function page(rows,requested,size=35){
    const pages=Math.max(1,Math.ceil(rows.length/size)),current=Math.max(1,Math.min(pages,requested||1));
    return {current,pages,shown:rows.slice((current-1)*size,current*size),total:rows.length};
  }
  const time=t=>Number.isFinite(t)&&Math.abs(t)<=8640000000000?new Date(t*1000).toISOString():'';
  const num=n=>Number.isFinite(n)?String(n):'';
  const safeLabel=x=>{
    let s=String(x??'');
    if(/^[\s\uFEFF]*[=+@-]|^[\t\r\n]/.test(s))s="'"+s;
    return '"'+s.replace(/"/g,'""')+'"';
  };
  function csv(rows){
    return ['execution_id,side,entry_utc,exit_utc,entry_price,exit_price,quantity,result,net_r,net_money,exit_reason',
      ...rows.map(x=>{const t=x.trade;return [x.key,x.side,time(t.t0),time(t.t1),num(t.entry),num(t.exit),num(t.qty??t.units),
        x.outcome,x.rated?num(t.R):'',num(t.money),safeLabel(x.reason)].join(',');})].join('\r\n')+'\r\n';
  }
  function coverage(bars,seconds){
    if(!Array.isArray(bars)||!Number.isSafeInteger(seconds)||seconds<=0)return null;
    let gaps=0,maxSeconds=0;
    for(let i=1;i<bars.length;i++){
      const delta=bars[i].time-bars[i-1].time;
      if(Number.isFinite(delta)&&delta>seconds){gaps++;maxSeconds=Math.max(maxSeconds,delta);}
    }
    return Object.freeze({gaps,maxSeconds});
  }
  return Object.freeze({rowsOf,filter,page,csv,time,coverage});
});

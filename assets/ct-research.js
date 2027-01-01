/* Pure desktop research. Callers supply completed candles only. Times are UTC seconds. */
(function (root, build) {
  const api = build();
  if (typeof module === 'object' && module.exports) module.exports = api;
  else root.CTResearch = api;
})(globalThis, function () {
  'use strict';
  const sum = xs => xs.reduce((a,b)=>a+b,0);
  const avg = xs => xs.length ? sum(xs)/xs.length : null;
  const clamp = x => Math.max(0,Math.min(1,x));
  function completed(bars,index,seconds,now) {
    let end=Math.min(index,bars.length);
    while(end && bars[end-1].time+seconds>now)end--;
    return bars.slice(0,end);
  }
  function netR(t){
    const risk=t.r0*(t.units0||t.units);
    return risk>0 && Number.isFinite(t.net) ? t.net/risk : null;
  }
  function session(t){
    const h=new Date(t.openedAt*1000).getUTCHours();
    return h>=7&&h<12?'London':h>=12&&h<21?'New York':'Asia';
  }
  function score(t){
    const c=t.ctx&&!t.ctx.late?t.ctx:{};
    const planned=t.riskSet??c.riskSet, used=t.riskPct??c.riskPct;
    const entry=c.rr==null?null:Math.round(100*clamp(c.rr/2));
    const timing=!c.prev?null:c.revenge?0:100;
    const risk=planned>0 && used>0?Math.round(100*clamp(planned/used)):null;
    const exit=t.mfe>0 && Number.isFinite(t.R)?Math.round(100*clamp(t.R/t.mfe)):null;
    const parts={entry,timing,risk,exit};
    const known=Object.values(parts).filter(Number.isFinite);
    return {...parts,total:known.length===4?Math.round(avg(known)):null};
  }
  function edges(trades){
    const groups=new Map();
    for(const t of trades){
      const r=netR(t);
      if(!Number.isFinite(r)||t.partial)continue;
      const labels=[['Session',session(t)],['Side',t.side],...Array.from(new Set(t.tags||[]),v=>['Setup',v])];
      const c=t.ctx;
      if(c&&!c.late){
        if(c.htfRel)labels.push(['Trend',c.htfRel]);
        if(c.atr>0&&t.entry>0)labels.push(['ATR / price',c.atr/t.entry<.001?'Below 0.1%':c.atr/t.entry<.003?'0.1â€“0.3%':'0.3% or higher']);
      }
      for(const [kind,value] of labels){
        const k=JSON.stringify([kind,value]);
        if(!groups.has(k))groups.set(k,{kind,value,rs:[]});
        groups.get(k).rs.push(r);
      }
    }
    return Array.from(groups.values(),({kind,value,rs})=>{
      const n=rs.length,half=Math.floor(n/2);
      return {kind,value,n,mean:avg(rs),wins:rs.filter(x=>x>0).length,
        both:n>=10&&sum(rs.slice(0,half))>0&&sum(rs.slice(half))>0};
    }).sort((a,b)=>Number(b.n>=10)-Number(a.n>=10)||b.mean-a.mean);
  }
  function crossing(b,dir,stop,target){
    if(dir*(b.open-stop)<=0)return {price:b.open,reason:'Stop gap'};
    if(dir*(b.open-target)>=0)return {price:target,reason:'Target'};
    if(dir*(dir>0?b.low-stop:b.high-stop)<=0)return {price:stop,reason:'Stop'};
    if(dir*(dir>0?b.high-target:b.low-target)>=0)return {price:target,reason:'Target'};
    return null;
  }
  function alternative(t,bars,seconds,stopFactor,reward){
    if(t.type!=='market'||!t.ctx||t.ctx.late||t.ctx.tf!==seconds||t.ctx.at!==t.openedAt+seconds||
       !(t.r0>0)||!(t.units0>0)||!Number.isFinite(t.gross)||t.partial)return null;
    const start=bars.findIndex(b=>b.time===t.openedAt);
    if(start<0)return null;
    const dir=t.side==='buy'?1:-1;
    const width=t.r0*stopFactor,stop=t.entry-dir*width,target=t.entry+dir*width*reward;
    const units=t.units0/stopFactor,fee=t.gross-t.net;
    const base={stop,target,actual:t.net};
    for(let i=start+1;i<bars.length;i++){
      const result=crossing(bars[i],dir,stop,target);
      if(result)return {...base,reason:result.reason,net:units*dir*(result.price-t.entry)-fee,at:bars[i].time};
    }
    return {...base,reason:'Unresolved',net:null};
  }
  // Each strategy decides at a close. An entry is always on a subsequent open.
  const families=['EMA cross','Range break','Band fade'];
  function indicators(bars){
    let fast,slow;
    return bars.map((b,i)=>{
      const before=fast-slow;
      fast=i?fast+(b.close-fast)*2/10:b.close;
      slow=i?slow+(b.close-slow)*2/22:b.close;
      if(i<21)return null;
      const prior=bars.slice(i-20,i),cl=prior.map(x=>x.close),mean=avg(cl);
      const dev=Math.sqrt(avg(cl.map(x=>(x-mean)**2)));
      const high=Math.max(...prior.map(x=>x.high)),low=Math.min(...prior.map(x=>x.low));
      const atr=avg(prior.slice(-14).map((x,k)=>Math.max(x.high,prior[k+5].close)-Math.min(x.low,prior[k+5].close)));
      return {atr,signals:[
        fast>slow&&before<=0?1:fast<slow&&before>=0?-1:0,
        b.close>high?1:b.close<low?-1:0,
        b.close>mean+2*dev?-1:b.close<mean-2*dev?1:0
      ]};
    });
  }
  function simulate(bars,ind,start,end,config,friction){
    const {family,sl,tp}=config;
    const {spread,slip,delay,variable,fee}=friction;
    let position=null,order=null;
    const trades=[];
    for(let i=start;i<end;i++){
      const b=bars[i];
      if(order&&order.at===i){
        const {dir,width}=order;
        const prev=bars[i-1];
        const multiplier=variable?Math.max(1,Math.min(3,(prev.high-prev.low)/order.atr)):1;
        const cost=spread*multiplier+slip;
        const entry=b.open+dir*cost;
        const stop=b.open-dir*width,target=b.open+dir*width*tp;
        position={dir,entry,stop,target,risk:width+cost,at:i};
        order=null;
      }
      if(position){
        const {dir,entry,stop,target,risk,at}=position;
        const hit=crossing(b,dir,stop,target);
        if(hit||i===end-1){
          const exit=(hit?hit.price:b.close)-dir*(hit?.reason==='Target'?0:slip);
          trades.push({at,end:i,dir,entry,exit,reason:hit?.reason||'Period end',r:dir*(exit-entry)/risk-fee});
          position=null;
        }
      }
      const f=ind[i],dir=f?.signals[family];
      if(!position&&!order&&dir&&f.atr>0)order={dir,width:f.atr*sl,atr:f.atr,at:i+1+delay};
    }
    return trades;
  }
  function summary(trades){
    const rs=trades.map(t=>t.r);
    let equity=0,peak=0,draw=0;
    for(const x of rs){equity+=x;peak=Math.max(peak,equity);draw=Math.max(draw,peak-equity);}
    return {n:rs.length,net:equity,mean:avg(rs),draw,trim:equity-sum(rs.filter(x=>x>0).sort((a,b)=>b-a).slice(0,3))};
  }
  function validate(bars,family,friction){
    if(bars.length<150)return null;
    const ind=indicators(bars),configs=[];
    for(const sl of [1,1.5,2])for(const tp of [1,2,3])configs.push({family,sl,tp});
    const folds=[],out=[],stress=[];
    for(let k=2;k<5;k++){
      const a=Math.floor(bars.length*k/5),b=Math.floor(bars.length*(k+1)/5);
      const ranking=configs.map(cfg=>({cfg,train:summary(simulate(bars,ind,21,a,cfg,friction))}))
        .filter(x=>x.train.n>=5).sort((x,y)=>y.train.trim-x.train.trim);
      if(!ranking.length){folds.push({a,b});continue;}
      const {cfg,train}=ranking[0];
      const trades=simulate(bars,ind,a,b,cfg,friction);
      const extra=simulate(bars,ind,a,b,cfg,{...friction,spread:friction.spread*2,slip:friction.slip*2,delay:friction.delay+1,fee:friction.fee*2});
      folds.push({a,b,cfg,train,test:summary(trades),stress:summary(extra)});
      out.push(...trades);stress.push(...extra);
    }
    const test=summary(out),hard=summary(stress);
    const flags=[];
    if(test.n<30||folds.some(x=>!x.test?.n))flags.push('Too few test trades');
    if(folds.some(x=>x.train?.net>0&&x.test.net<=0))flags.push('A training gain disappeared in the next period');
    if(test.net>0&&test.trim<=0)flags.push('Profit depends on the three biggest wins');
    if(test.net<=0)flags.push('No net test profit');
    if(hard.net<=0)flags.push('Failed the higher-cost and delayed-entry run');
    return {folds,test,hard,flags,trades:out};
  }
  function challenge(trades,firm,risk,seed=42,runs=1000){
    const blocks=new Map();
    for(const t of trades.slice().sort((a,b)=>a.closedAt-b.closedAt)){
      const r=netR(t);
      if(t.partial||!Number.isFinite(r))continue;
      const day=Math.floor((t.closedAt-3600*(firm.dayStartUtc||0))/86400);
      if(!blocks.has(day))blocks.set(day,[]);
      blocks.get(day).push(r);
    }
    if(blocks.size<5 || !(risk>0))return null;
    const days=[...blocks.values()];
    const random=()=>((seed=(1664525*seed+1013904223)>>>0)/4294967296);
    const out={days:days.length,runs,pass:0,daily:0,draw:0,timeout:0,unfinished:0};
    for(let i=0;i<runs;i++){
      let outcome='unfinished';
      path:for(let phase=0;phase<firm.phases.length;phase++){
        let eq=1,peak=1,best=0;
        const limit=firm.maxDays>0?Math.min(180,firm.maxDays):180;
        for(let day=1;day<=limit;day++){
          const open=eq;
          for(const r of days[Math.floor(random()*days.length)]){
            eq+=r*risk;
            if(firm.dailyLoss>0&&open-eq>=firm.dailyLoss-1e-9){outcome='daily';break path;}
            if(firm.dd==='intraday')peak=Math.max(peak,eq);
            const floor=firm.dd==='static'?1-firm.maxLoss:Math.min(1,peak-firm.maxLoss);
            if(eq<=floor+1e-9){outcome='draw';break path;}
          }
          if(firm.dd==='eod')peak=Math.max(peak,eq);
          best=Math.max(best,eq-open);
          if(eq>=1+firm.phases[phase].target-1e-9&&day>=(firm.minDays||0)&&
            (!firm.consistency||best<=(eq-1)*firm.consistency+1e-9)){
            if(phase===firm.phases.length-1)outcome='pass';
            continue path;
          }
        }
        if(firm.maxDays>0&&firm.maxDays<=180)outcome='timeout';
        break;
      }
      out[outcome]++;
    }
    return out;
  }
  function rank(sessions,current,until,group){
    const rows=[];
    for(const s of [...Object.values(sessions).filter(x=>x&&x.id!==current.id),current]){
      if(!s.acct||!Array.isArray(s.acct.closed))continue;
      const rs=group(s.acct.closed.filter(t=>t.closedAt<until)).filter(t=>!t.partial).map(netR).filter(Number.isFinite);
      if(rs.length<5)continue;
      const half=Math.floor(rs.length/2);
      rows.push({id:s.id,name:s.name||s.sym,n:rs.length,mean:avg(rs),early:avg(rs.slice(0,half)),recent:avg(rs.slice(half))});
    }
    return rows.sort((a,b)=>b.mean-a.mean);
  }
  function importIndex(text,sec){
    const [header,...rows]=text.trim().split(/\r?\n/);
    if(header.trim().toLowerCase()!=='time,open,high,low,close'||!rows.length||rows.length>40000)throw Error('Use time,open,high,low,close Â· up to 40k rows');
    let prev=0;
    return rows.map((row,i)=>{
      const parts=row.split(','),[time,open,high,low,close]=parts.map(Number);
      if(parts.length!==5||!Number.isSafeInteger(time)||time>1e11||time-prev<sec||
        ![open,high,low,close].every(v=>Number.isFinite(v)&&v>0)||low>Math.min(open,close)||high<Math.max(open,close))
        throw Error('Check row '+(i+2)+' Â· ascending UTC seconds and OHLC');
      prev=time;
      return {time,open,high,low,close};
    });
  }
  function reactions(bars,end,lo,hi,since,until){
    let count=0,rejected=0;
    for(let i=1;i<end;i++){
      const b=bars[i],a=bars[i-1];
      if(b.time<since||b.time>until||b.low>hi||b.high<lo||a.high>=lo&&a.low<=hi)continue;
      const above=a.close>hi;
      if(above?b.open<lo:b.open>hi)continue;
      for(let j=i;j<Math.min(i+4,end);j++){
        const close=bars[j].close;
        if(close>=lo&&close<=hi)continue;
        count++; if((close>hi)===above)rejected++;
        i=j;break;
      }
    }
    return {count,rejected};
  }
  function releases(text){
    const [head,...rows]=text.trim().split(/\r?\n/);
    if(head.trim().toLowerCase()!=='time,title,actual,forecast'||!rows.length||rows.length>5000)throw Error('Use time,title,actual,forecast · up to 5,000 rows');
    return rows.map((row,i)=>{
      const [stamp,title,actual,forecast,...other]=row.split(',').map(x=>x.trim());
      if(!/^\d{9,10}$/.test(stamp)||!title||!actual||forecast==null||other.length||row.length>150)
        throw Error('Check row '+(i+2)+' · UTC seconds, title, actual and optional forecast. No extra commas.');
      return [+stamp,title+' · '+actual+(forecast?' vs '+forecast+' forecast':''),'import'];
    }).sort((a,b)=>a[0]-b[0]);
  }
  function knownNews(events,start,now){return events.filter(([t])=>t>=start&&t<=now);}
  return {knownNews,releases,importIndex,reactions,challenge,rank,completed,netR,session,score,edges,alternative,crossing,families,indicators,simulate,summary,validate};
});

// Local paper analysis. No orders, writes, or account identifiers.
const assets = {
  xau:['Gold','XAUUSD','GOLD','XAU'], xag:['Silver','XAGUSD','SILVER','XAG'],
  nas100:['Nasdaq 100','NAS100','USTEC','US100','NSXUSD','NAS100USD'],
  spx500:['S&P 500','SPX500','SPXUSD','US500','SPX500USD'],
  eurusd:['EUR/USD','EURUSD'],usdjpy:['USD/JPY','USDJPY'],
  gbpusd:['GBP/USD','GBPUSD'],audusd:['AUD/USD','AUDUSD']
};
const sum = a => a.reduce((s,v)=>s+v,0);
const mean = a => a.length ? sum(a)/a.length : null;
const quant = (a,q) => [...a].sort((x,y)=>x-y)[Math.round((a.length-1)*q)];
const finite = Number.isFinite;
const london = new Intl.DateTimeFormat('en-GB',{timeZone:'Europe/London',hour:'2-digit',hourCycle:'h23'});
const hour = t => new Date(t*1000).getUTCHours();
const isLondon = t => { const h=+london.format(t*1000); return h>=8 && h<17; };
const dir = (n) => n>0?1:n<0?-1:0;
const rangeMean = b => mean(b.map(x=>x.high-x.low));
const change = (a,b) => 100*(b/a-1);
const parseTime = t => typeof t==='string' ? Date.parse(t)/1000 : NaN;
export function normalise(list,now=Date.now()/1000) {
  if (!Array.isArray(list)) return [];
  const trades=[];
  for (const t of list) {
    if (!t || typeof t!=='object' || t.pending || !['buy','sell'].includes(t.side)) continue;
    const at=parseTime(t.openedAt), end=parseTime(t.closedAt), side=t.side==='buy'?1:-1;
    const entry=+t.entry, stop=+t.stop, exit=+t.exit, risk=side*(entry-stop);
    if (![entry,stop,exit,risk,at,end].every(n=>finite(n)&&n>0) || end<at || end>now) continue;
    const sym=String(t.symbol).toUpperCase().split(/[.#_]/)[0].replace(/[^A-Z0-9]/g,'');
    const key=Object.keys(assets).find(k=>assets[k].slice(1).some(x=>x===sym || x+'M'===sym));
    if (!key) continue;
    const r=side*(exit-entry)/risk;
    if (!finite(r)) continue;
    const tags=Array.isArray(t.tags)?t.tags.map(x=>String(x).trim().toLowerCase()):[];
    trades.push({key,at,end,side,entry,stop,risk,r,exit,plan:['yes','no','partly'].includes(t.plan)?t.plan:null,
      revenge:tags.includes('revenge')||tags.includes('revenge trading')});
  }
  return trades.sort((a,b)=>a.end-b.end);
}
export function candles(list,step,now=Date.now()/1000) {
  const out=new Map();
  for (const b of Array.isArray(list)?list:[]) {
    if (!b || !Number.isSafeInteger(b.time) || b.time<1 || b.time+step>now || b.complete===false) continue;
    if (![b.open,b.high,b.low,b.close].every(v=>finite(v)&&v>0)) continue;
    if (b.low>Math.min(b.open,b.close) || b.high<Math.max(b.open,b.close)) continue;
    out.set(b.time,b);
  }
  return [...out.values()].sort((a,b)=>a.time-b.time);
}
export function stats(values) {
  let peak=0,equity=0,dd=0;
  const path=[0];
  for(const x of values){equity+=x;peak=Math.max(peak,equity);dd=Math.max(dd,peak-equity);path.push(equity);}
  return {n:values.length,total:equity,avg:mean(values),dd,path,win:values.length?100*values.filter(x=>x>0).length/values.length:null};
}
// All replays start at a minute boundary. Partial entry minutes cannot establish order.
export function replay(t,bars,{delay=0,target=3,be=false,cost=0}={}) {
  const start=t.at+delay*60;
  if (start%60!==0 || !finite(target) || target<=0) return null;
  const i=bars.findIndex(x=>x.time===start);
  if (i<0) return null;
  const entry=delay?bars[i].open:t.entry, risk=t.side*(entry-t.stop);
  if (risk<=0 || (!delay && (entry<bars[i].low || entry>bars[i].high))) return null;
  const units=p=>t.side*(p-entry)/t.risk;
  const limit=entry+t.side*target*risk;
  let stop=t.stop;
  const result=(p,b,reason)=>({value:units(p)-cost,end:b.time+60,reason});
  for (let j=i;j<i+240;j++) {
    const b=bars[j];
    if(!b || b.time!==start+(j-i)*60) return null;
    const adverse=t.side===1?b.low:b.high, favourable=t.side===1?b.high:b.low;
    if (t.side*(adverse-stop)<=0) return result(t.side*(b.open-stop)<0?b.open:stop,b,'Stop');
    if (t.side*(favourable-limit)>=0) return result(limit,b,'Target');
    if (be && t.side*(favourable-entry)>=risk) stop=entry;
    if (j===i+239) return result(b.close,b,'4h limit');
  }
  return null;
}
export function parallel(trades,history,cost) {
  const policies=[
    ['Original stop · 3R',{target:3}],['Hold to 5R',{target:5}],
    ['Enter 15 min later · 3R',{delay:15,target:3}],['Breakeven at 1R · 3R',{be:true,target:3}],
    ['Skip London',t=>isLondon(t.at)],['Skip revenge tags',t=>t.revenge],
    ['Plan marked yes only',t=>t.plan!=='yes']
  ];
  return policies.map(([name,rule],i)=>{
    const rows=[];
    for(const t of trades){
      if(i===6 && !t.plan) continue;
      const base=t.r-cost;
      const simulated=typeof rule==='function' ? {value:rule(t)?0:base,reason:rule(t)?'Skipped':'Kept'} :
        replay(t,history.get(t)||[],{...rule,cost});
      if(simulated) rows.push({t,base,...simulated});
    }
    const recorded=stats(rows.map(r=>r.base)), alt=stats(rows.map(r=>r.value));
    return {name,rows,recorded,alt,delta:alt.total-recorded.total};
  });
}
function context(trades,cost) {
  let i=0, losses=0, day='',count=0;
  const result=new Map();
  for(const t of [...trades].sort((a,b)=>a.at-b.at)){
    while(i<trades.length && trades[i].end<t.at) losses=trades[i++].r-cost<0?losses+1:0;
    const date=Math.floor(t.at/86400);
    if(day!==date){day=date;count=0;}
    result.set(t,{losses,count:++count});
  }
  return result;
}
export function dna(trades,cost) {
  const ctx=context(trades,cost);
  return [
    ['London session',t=>isLondon(t.at)],['After two losses',t=>ctx.get(t).losses>=2],
    ['Third trade or later · UTC',t=>ctx.get(t).count>=3],['Held over one hour',t=>t.end-t.at>=3600],
    ['Plan marked yes',t=>t.plan==='yes'],['Long side',t=>t.side>0],
    ['Closed within 15 min',t=>t.end-t.at<=900],
    ['Opened 13–16 UTC',t=>hour(t.at)>=13 && hour(t.at)<16],
    ['Wider stop · over 0.5%',t=>t.risk/t.entry>.005],
    ...Object.keys(assets).filter(k=>trades.some(t=>t.key===k)).map(k=>[assets[k][0],t=>t.key===k])
  ].map(([name,test])=>{
    const valid=name==='Plan marked yes'?trades.filter(t=>t.plan):trades;
    const group=flag=>stats(valid.filter(t=>test(t)===flag).map(t=>t.r-cost));
    const a=group(true), b=group(false);
    return {name,a,b,enough:Math.min(a.n,b.n)>=10};
  });
}
export function review(trades,cost,market,side,at,planned) {
  const past=trades.filter(t=>t.end<at);
  const notes=[];
  const streak=past.slice(-2).filter(t=>t.r<cost).length===2;
  if(!planned) notes.push('No written plan confirmed.');
  if(streak) notes.push('The two most recent completed trades were losses.');
  const count=past.filter(t=>Math.floor(t.at/86400)===Math.floor(at/86400)).length;
  if(count>=2) notes.push(count+' earlier trades opened and closed today (UTC).');
  const cohort=past.filter(t=>t.key===market && t.side===side && isLondon(t.at)===isLondon(at));
  return {notes,cohort:stats(cohort.map(t=>t.r-cost)),past:stats(past.map(t=>t.r-cost)),streak};
}
function signature(b,i) {
  const window=b.slice(i-23,i+1), unit=rangeMean(window);
  if (!(unit>0)) return null;
  const last=b[i].close, lo=Math.min(...window.map(x=>x.low)), hi=Math.max(...window.map(x=>x.high));
  return [(last-b[i-6].close)/(unit*3),(last-b[i-23].close)/(unit*5),
    (last-lo)/(hi-lo),rangeMean(window.slice(-6))/unit,
    Math.log(unit/last),Math.sin(hour(b[i].time)*Math.PI/12),Math.cos(hour(b[i].time)*Math.PI/12)];
}
export function echoes(b, horizon=6) {
  const end=b.length-1;
  if(end<48+horizon) return [];
  const ref=signature(b,end);
  if(!ref) return [];
  const pool=[], result=[];
  for(let i=23;i+horizon<=end-24;i++) {
    const sig=signature(b,i);
    if(!sig || b[i+horizon].time-b[i].time!==horizon*3600) continue;
    const distance=Math.sqrt(sum(sig.map((v,k)=>(v-ref[k])**2)));
    pool.push({i,distance,time:b[i].time+3600});
  }
  for(const item of pool.sort((a,b)=>a.distance-b.distance)) {
    if(result.some(x=>Math.abs(x.i-item.i)<24+horizon)) continue;
    const slice=b.slice(item.i,item.i+horizon+1);
    const path=slice.map(x=>change(slice[0].close,x.close));
    result.push({...item,path,outcome:path.at(-1)});
    if(result.length===30) break;
  }
  return result;
}
export function fan(matches) {
  if(!matches.length) return [];
  return matches[0].path.map((_,i)=>[.1,.25,.5,.75,.9].map(q=>quant(matches.map(m=>m.path[i]),q)));
}
// Independent fixed-horizon experiments. Parameters are selected only from the first 70%.
export function calibration(b,horizon) {
  // Walk backwards over separate test windows. Retrieve analogues from a prefix only.
  const checks=[];
  for(let i=b.length-1-horizon;i>=360 && checks.length<18;i-=24+horizon) {
    if(b[i+horizon].time-b[i].time!==horizon*3600)continue;
    const analogues=echoes(b.slice(0,i+1),horizon);
    if(analogues.length<8)continue;
    const outcomes=analogues.map(m=>m.outcome);
    const realised=change(b[i].close,b[i+horizon].close);
    const lo=quant(outcomes,.1),hi=quant(outcomes,.9);
    checks.push({time:b[i].time+3600,realised,lo,hi,covered:realised>=lo&&realised<=hi});
  }
  return checks;
}
export function evolution(b,cost) {
  const split=Math.floor(b.length*.7);
  if(split<100) return [];
  const rows=[];
  for (const look of [6,12,24]) for(const hold of [3,6,12]) for(const family of ['Momentum','Reversion','Breakout','Trend + breakout']){
    const sample=(start,stop)=>{
      const signals=[];
      for(let i=Math.max(look+1,start);i+hold<=stop;i++){
        const prior=b.slice(i-look-1,i-1), prev=b[i-1].close;
        const trend=dir(prev-prior[0].close);
        const breakout=prev>Math.max(...prior.map(x=>x.high))?1:prev<Math.min(...prior.map(x=>x.low))?-1:0;
        const side=family==='Momentum'?trend:family==='Reversion'?-trend:family==='Breakout'?breakout:breakout===trend && dir(prior.at(-1).close-prior[0].close)===trend?trend:0;
        if(!side || b[i+hold-1].time-b[i].time!==(hold-1)*3600) continue;
        const unit=rangeMean(prior);
        if(!(unit>0)) continue;
        const trending=Math.abs(prior.at(-1).close-prior[0].close)>2*unit;
        signals.push({time:b[i].time,trending,r:side*(b[i+hold-1].close-b[i].open)/unit});
        i+=hold-1;
      }
      return signals;
    };
    const train=sample(0,split), test=sample(split,b.length);
    const measure=(x,factor=1)=>stats(x.map(v=>v.r-factor*cost));
    rows.push({family,look,hold,train:measure(train),test:measure(test),stress:measure(test,2),
      trend:measure(test.filter(t=>t.trending)),quiet:measure(test.filter(t=>!t.trending)),
      early:measure(test.slice(0,Math.floor(test.length/2))),late:measure(test.slice(Math.floor(test.length/2)))});
  }
  return rows.filter(x=>x.train.n>=15).sort((a,b)=>b.train.avg-a.train.avg);
}

const fmt=(n,d=2)=>finite(n)?n.toFixed(d):'—';
const signed=(n,unit='R')=>finite(n)?(n>0?'+':'')+fmt(n)+unit:'—';
const tone=n=>n>0?'up':n<0?'down':'';
const utc=t=>new Date(t*1000).toISOString().slice(0,16).replace('T',' ');
const pretty=t=>utc(t).slice(5);
const colors=['#eec88a','#71d6cb','#a8b4ce','#e59e92'];
function graph(series,unit='R',area=false) {
  const all=series.flatMap(s=>s.values);
  if(!all.length)return '';
  const max=Math.max(...all,0), min=Math.min(...all,0), span=max-min||1;
  const x=(i,n)=>20+566*i/Math.max(1,n-1), y=v=>18+(max-v)/span*162;
  const points=values=>values.map((v,i)=>x(i,values.length)+','+y(v)).join(' ');
  const ticks=[0,.25,.5,.75,1].map(k=>max-span*k);
  const grid=ticks.map(v=>`<line x1="20" x2="595" y1="${y(v)}" y2="${y(v)}" stroke="#ffffff13"/><text x="650" y="${y(v)+4}" text-anchor="end">${fmt(v,1)}${unit}</text>`).join('');
  const layers=area?[0,1].map(i=>`<polygon points="${points(series[i].values)} ${points(series[4-i].values).split(' ').reverse().join(' ')}" fill="#71d6cb" opacity=".13"/>`).join(''):'';
  const lines=series.map(({values},i)=>{
    const c=area?'#71d6cb':colors[i%colors.length];
    return `<polyline points="${points(values)}" fill="none" stroke="${c}" stroke-opacity="${area&&i!==2?.4:1}" stroke-width="${area&&i!==2?1:2.4}" stroke-linecap="round" stroke-linejoin="round" vector-effect="non-scaling-stroke"/><circle cx="${x(values.length-1,values.length)}" cy="${y(values.at(-1))}" r="3.8" fill="${c}"/>`;
  }).join('');
  return `<svg class="plot" role="img" aria-label="Comparison in ${unit}, from ${fmt(min)} to ${fmt(max)}" viewBox="0 0 660 202">${grid}<path d="M20 ${y(0)}H595" stroke="#ffffff42" stroke-dasharray="4 5"/>${layers}${lines}</svg>`;
}
const card=(label,value,sub='',cls='')=>`<div class="metric"><small>${label}</small><b class="${cls}">${value}</b><small>${sub}</small></div>`;
const note=t=>`<p class="note">${t}</p>`;
const table=(headers,rows)=>`<div class="scroll"><table><thead><tr>${headers.map(h=>'<th>'+h+'</th>').join('')}</tr></thead><tbody>${rows.map(r=>'<tr>'+r.map(x=>'<td>'+x+'</td>').join('')+'</tr>').join('')}</tbody></table></div>`;
const tabs=['Parallel','DNA','Echo','Futures','Guardian','Evolution'];
const intros=['Replay a different decision on the same trades.','See which habits coincide with different outcomes.','Find earlier sessions with a similar price pattern.','Explore how similar sessions unfolded.','Compare a paper idea with your own record.','Compete 36 rule sets on a chronological split.'];
const legend=(a,b)=>`<div class="legend"><span>${a}</span><span>${b}</span></div>`;
const marketOptions=key=>Object.entries(assets).map(([k,[name]])=>`<option value="${k}" ${k===key?'selected':''}>${name}</option>`).join('');
const controls=(values,chosen,kind,suffix)=>values.map(n=>`<button data-${kind}="${n}" aria-pressed="${n===chosen}">${n}${suffix}</button>`).join('');
export function mountTwin({styleURL,icon,fixture=null}) {
  const host=document.createElement('dialog');
  host.id='au-twin';
  host.setAttribute('aria-label','Aureum Twin · paper research');
  const root=document.createElement('div');
  host.append(root);
  document.body.append(host);
  const shadow=root.attachShadow({mode:'open'});
  const theme=document.createElement('link');
  theme.rel='stylesheet';theme.href=styleURL;
  shadow.append(theme);
  const frame=document.createElement('div');
  frame.className='frame';
  shadow.append(frame);
  const $=q=>shadow.querySelector(q);
  const demo=!!fixture;
  frame.innerHTML=`<header><img width="34" height="34" alt=""><strong>Aureum <em>Twin</em></strong>
  <small class="pill">${demo?'Historical demo':'Paper research'}</small>
  <button class="exit" aria-label="Close Twin">×</button></header>
  <nav aria-label="Twin views">${tabs.map((name,i)=>`<button data-tab="${i}">${name}</button>`).join('')}</nav>
  <main><div class="intro"><div><h1></h1><p></p></div><div id="tools"></div></div>
  <div id="output" aria-live="polite"></div>
  <footer>${demo?'Simulated journal decisions · Historical prices from local 2026 files · No real account':'Read-only analysis · No orders or account changes'} · UTC · Past observations do not predict results.</footer></main>`;
  $('img').src=icon;
  const output=$('#output');
  const tools=$('#tools');
  let tab=0, market='xau', cost=.05, scenario=0, horizon=6, side=1, planned=false, candidate=0;
  let trades=[], total=0, journal=false, fetching=false, problem='', missing=0, selected=null;
  const hourly=new Map(), history=new Map(), requests=new Set();
  const validations=new Map();
  let epoch=0;
  const get=async url=>{
    const controller=new AbortController();
    requests.add(controller);
    const t=setTimeout(()=>controller.abort(),15000);
    try {
      const r=await fetch(url,{credentials:'same-origin',cache:'no-store',signal:controller.signal});
      if(!r.ok) throw Error('unavailable');
      return await r.json();
    } finally {clearTimeout(t);requests.delete(controller);}
  };
  function reset(){
    epoch++;
    for(const r of requests)r.abort();
    requests.clear();history.clear();hourly.clear();validations.clear();trades=[];total=0;
    selected=null;journal=false;fetching=false;problem='';missing=0;
    output.replaceChildren();tools.replaceChildren();
  }
  async function run(fn){
    if(fetching)return;
    const id=epoch;
    problem='';fetching=true;draw();
    try {await fn(id);}
    catch {if(id===epoch)problem='Could not read the requested data. Check your session and connection, then retry.';}
    finally {if(id===epoch){fetching=false;draw();}}
  }
  const readJournal=()=>run(async id=>{
    trades=[];journal=false;history.clear();total=0;missing=0;
    const data=demo?fixture:await get('/api/trade-journal');
    if(id!==epoch)return;
    if(!Array.isArray(data.entries))throw Error();
    trades=normalise(data.entries);
    total=data.entries.length;journal=true;history.clear();scenario=demo?0:4;
  });
  const readHistory=()=>run(async id=>{
    history.clear();
    const queue=trades.filter(t=>t.at%60===0).slice(-12).reverse();
    missing=0;
    async function worker(){
      while(queue.length && id===epoch){
        const t=queue.shift();
        const end=Math.min(t.at+255*60,Math.floor(Date.now()/1000));
        try {
          const raw=demo?fixture.minutes[t.at]:(await get('/md/bars?sym='+t.key+'&tf=1m&from='+t.at+'&to='+end)).bars;
          if(id!==epoch)return;
          const bars=candles(raw,60);
          if(!bars.length)throw Error();
          history.set(t,bars);
        } catch {if(id===epoch)missing++;}
      }
    }
    await Promise.all([worker(),worker()]);
    if (id===epoch && history.size) scenario=0;
  });
  const loadMarket=()=>run(async id=>{
    const k=market;
    const data=demo?fixture.hourly[k]:(await get('/md/bars?sym='+k+'&tf=1h&n=1800')).bars;
    if(id!==epoch)return;
    const b=candles(data,3600);
    if(b.length<80) throw Error();
    hourly.set(k,b);validations.clear();candidate=0;selected=null;
  });
  function parallelView(){
    const list=parallel(trades,history,cost);
    const item=list[scenario], {recorded:a,alt:b,rows}=item;
    return `<div class="split"><article><div class="row"><h2>${item.name}</h2><small>${a.n} matched</small></div>
      ${!a.n?'<p>There are no eligible comparisons for this rule. Load minute candles for time-aligned trades or choose a filter below.</p>':`
      <div class="metrics">${card('Recorded',signed(a.total),'DD '+fmt(a.dd)+'R')}${card('Alternative',signed(b.total),'DD '+fmt(b.dd)+'R')}${card('Difference',signed(item.delta),'Matched sample',tone(item.delta))}</div>
      ${legend('Recorded','Alternative')}${graph([{values:a.path},{values:b.path}])}
      <div class="ends"><span>Start</span><span>Trade sequence · ${a.n}</span></div>`}
      <button class="primary" data-action="history">Load minute replays</button>
      ${note('Up to 12 recent minute-aligned entries. '+history.size+' histories loaded · '+missing+' unavailable. Filters use the eligible journal.')}
    </article><article><h2>Alternate decisions</h2>${list.map((x,i)=>`<button class="choice" data-choice="${i}" aria-pressed="${i===scenario}"><span>${x.name}<small>${x.rows.length} matched</small></span><b class="${tone(x.delta)}">${x.rows.length?signed(x.delta):'—'}</b></button>`).join('')}</article></div>
    ${rows.length?`<details><summary>Inspect matched trades · ${rows.length}</summary>${table(['Entry UTC','Market','Recorded','Alternative','Exit rule','Change'],rows.slice(-100).reverse().map(r=>[utc(r.t.at),assets[r.t.key][0],signed(r.base),signed(r.value),r.reason,signed(r.value-r.base)]))}</details>`:''}
    ${note('R is the recorded entry-to-stop distance. Identical cost per taken trade. Price-only results exclude broker cash flows. Skipped trades score zero. Drawdown uses cumulative R in recorded close order, not intraday equity. Replays require continuous one-minute bars until exit or a four-hour cutoff. Stop first on ties, adverse opening gaps at open. Delayed entries retain the recorded stop and original position size. Breakeven applies from the next bar. Plan and revenge filters rely on journal labels and can reflect hindsight.')}`;
  }
  function dnaView(){
    const profile=dna(trades,cost), statsAll=stats(trades.map(t=>t.r-cost));
    const minutes=trades.map(t=>(t.end-t.at)/60);
    return `<article><div class="metrics">${card('Avg. outcome',signed(statsAll.avg),'Per recorded trade')}${card('Win rate',fmt(statsAll.win,1)+'%',statsAll.n+' observations')}${card('Median duration',fmt(quant(minutes,.5),0)+' min','Entry to close')}</div>
    <h2>Behaviour fingerprint</h2>${table(['Condition','Matches','Mean','Other trades','Mean','Difference'],profile.map(x=>[x.name,x.a.n,signed(x.a.avg),x.b.n,signed(x.b.avg),x.enough?signed(x.a.avg-x.b.avg):'Thin sample']))}
    ${note('Difference requires 10 observations on each side. This is descriptive, not a causal estimate. London uses 08:00–17:00 local time. Streaks count only exits before the next entry. Untagged plan records are excluded from the plan split.')}</article>`;
  }
  function guardianView(){
    const now=demo?trades.at(-1).end+3600:Date.now()/1000;
    const r=review(trades,cost,market,side,now,planned);
    const historyStats=dna(trades,cost)[1];
    return `<div class="split"><article><h2>Paper decision</h2><p>${utc(now)} UTC · ${isLondon(now)?'London hours':'Outside London hours'}</p>
      <label>Market <select id="idea">${marketOptions(market)}</select></label>
      <div class="switch"><button data-side="1" aria-pressed="${side===1}">Long</button><button data-side="-1" aria-pressed="${side===-1}">Short</button></div>
      <label><input type="checkbox" id="plan" ${planned?'checked':''}> I have a written plan for this idea</label>
      ${note('No order is created. Your answers stay in this window.')}</article>
      <article><h2>Decision review</h2>${r.notes.map(n=>'<p class="warn">'+n+'</p>').join('')||'<p>No flagged conditions. This is not a trade recommendation.</p>'}
      <p>${r.cohort.n} earlier trades match market, direction and London session status.</p>
      ${r.cohort.n>=10?card('Matched vs all',signed(r.cohort.avg)+' / '+signed(r.past.avg),'Mean outcome'):'<small>Fewer than 10 matches. No estimate shown.</small>'}
      ${r.streak&&historyStats.enough?note('After two losses your historical mean was '+signed(historyStats.a.avg)+' versus '+signed(historyStats.b.avg)+' otherwise.'):''}</article></div>`;
  }

  function marketView(b){
    const stamp=utc(b.at(-1).time+3600);
    const info=note(assets[market][0]+' · '+b.length+' closed hourly bars · '+utc(b[0].time)+' through '+stamp+' UTC. '+(Date.now()/1000-b.at(-1).time>10800?'Historical or delayed data.':''));
    if(tab===5) {
      const ranked=evolution(b,cost);
      if(!ranked.length)return info+note('Insufficient history to compare models.');
      const item=ranked[candidate]||ranked[0];
      const cut=utc(b[Math.floor(b.length*.7)].time);
      const label=r=>r.family+' · '+r.look+' / '+r.hold;
      return info+`<div class="split"><article><h2>${label(item)}</h2><p>Parent rule · lookback / hold in hourly bars</p>
        <div class="metrics">${card('Training',signed(item.train.avg,'u'),item.train.n+' entries')}${card('Later test',signed(item.test.avg,'u'),item.test.n+' entries')}${card('Double costs',signed(item.stress.avg,'u'),'Later test')}</div>
        ${item.test.n?legend('Test','Double costs')+graph([{values:item.test.path},{values:item.stress.path}],'u'):note('No test trades.')}
        ${note('Later test from '+cut+' UTC · '+fmt(item.test.dd)+'u close-to-close drawdown.')}
        ${table(['Prior move','Test trades','Mean'],[['Over 2 ranges',item.trend.n,signed(item.trend.avg,'u')],['Within 2 ranges',item.quiet.n,signed(item.quiet.avg,'u')]])}
        ${item.test.n>=20?note('Mean by test half: '+signed(item.early.avg,'u')+' then '+signed(item.late.avg,'u')+'. '+(item.late.avg<item.early.avg?'Later performance weakened.':'No decline in this split.')):note('Too few later trades to assess deterioration.')}</article>
        <article class="shortlist"><h2>Training rank</h2>${ranked.map((r,i)=>`<button data-model="${i}" aria-pressed="${item===r}" class="choice"><span>${label(r)}<small>${r.train.n} training trades</small></span><b>${signed(r.train.avg,'u')}</b></button>`).join('')}</article></div>
        ${note('36 candidates across four families. Minimum 15 training trades. Ranked by mean after costs on the first 70% only. The remaining 30% is reused when you explore candidates. One unit (u) is the mean prior candle range. Entry at next open, fixed holding period, no overlapping positions within a strategy. Windows crossing data gaps are skipped. This research is selection-biased and requires independent validation.')}`;
    }
    const matches=echoes(b,horizon);
    if(matches.length<3)return info+note('Fewer than three non-overlapping examples. Try another market.');
    const outcomes=matches.map(x=>x.outcome);
    const central=quant(outcomes,.5);
    const head=`<div class="metrics">${card('Matches',matches.length,'Non-overlapping')}${card('Median move',signed(central,'%'),horizon+' hours later',tone(central))}${card('Positive',outcomes.filter(x=>x>0).length+' / '+matches.length,'Historical count')}</div>`;
    const methods=note('Nearest available patterns by 6- and 23-bar movement, location in the range, volatility and UTC hour. Each match uses 24 observed bars and a continuous forward window. All matches finish before the present pattern begins. A nearest match can still be distant. Historical frequencies are not forecast probabilities.');
    if(tab===2) {
      const ref=selected===null?matches[0]:matches.find(x=>x.i===selected)||matches[0];
      const trace=i=>b.slice(i-23,i+1).map(x=>change(b[i-23].close,x.close));
      return info+`<div class="split"><article><h2>Pattern overlay</h2>${head}${legend('Latest 24 bars','Historical match')}${graph([{values:trace(b.length-1)},{values:trace(ref.i)}],'%')}
        <p>${utc(ref.time)} UTC · ${signed(ref.outcome,'%')} after ${horizon} hours.</p>
        <button class="primary" data-tab="3">Explore paths →</button></article>
        <article class="shortlist"><h2>Closest matches</h2>${matches.map(x=>`<button class="choice" data-match="${x.i}" aria-pressed="${x===ref}"><span>${pretty(x.time)}<small>Distance ${fmt(x.distance)}</small></span><b class="${tone(x.outcome)}">${signed(x.outcome,'%')}</b></button>`).join('')}</article></div>`+methods;
    }
    const bands=fan(matches);
    const threshold=100*rangeMean(b.slice(-24))/b.at(-1).close;
    const cacheKey=market+'-'+horizon;
    if(!validations.has(cacheKey))validations.set(cacheKey,calibration(b,horizon));
    const checks=validations.get(cacheKey);
    const coverage=checks.length?checks.filter(m=>m.covered).length+' of '+checks.length+' later outcomes fell inside the historical 10th–90th percentile band.':'Not enough separate test periods to check coverage.';
    const groups=[['Higher',x=>x>threshold],['Within one range',x=>Math.abs(x)<=threshold],['Lower',x=>x< -threshold]];
    return info+`<div class="split"><article><h2>Historical paths</h2>${head}
      ${graph([0,1,2,3,4].map(i=>({values:bands.map(x=>x[i])})),'%',true)}
      <div class="ends"><span>Now</span><span>+${horizon} hours</span></div>
      ${note('Median line with the middle 50% and 80% of observed paths at each hour. No extrapolation.')}</article>
      <article><h2>Scenario frequencies</h2>${groups.map(([name,test])=>{
        const n=outcomes.filter(test).length;
        return `<div class="frequency"><div class="row">${name}<b>${n} / ${matches.length}</b></div><meter max="${matches.length}" value="${n}"></meter></div>`;
      }).join('')}${note('Threshold ±'+fmt(threshold)+'% from the latest 24-bar mean high–low range.')}
      <p>Worst observed ${signed(Math.min(...outcomes),'%')}<br>Best observed ${signed(Math.max(...outcomes),'%')}</p></article></div>
      <details><summary>Walk-forward check · ${coverage}</summary>
      ${note('Each check reconstructs the range using only information available at that time. At least eight matches required per check. Small samples can give unstable coverage.')}
      ${table(['Test start','10th percentile','90th percentile','Observed'],checks.map(x=>[utc(x.time),signed(x.lo,'%'),signed(x.hi,'%'),signed(x.realised,'%')]))}</details>`+methods;
  }
  function draw() {
    const personal=[0,1,4].includes(tab);
    for(const button of shadow.querySelectorAll('nav button')) button.setAttribute('aria-pressed',String(+button.dataset.tab===tab));
    $('h1').textContent=tabs[tab];
    $('.intro p').textContent=intros[tab];
    tools.innerHTML=(personal||tab===5?`<label>Cost <select id="cost">${[0,.025,.05,.1,.2].map(x=>`<option value="${x}" ${x===cost?'selected':''}>${x}${personal?'R':'u'}</option>`).join('')}</select></label>`:'')+
      (personal?`<button data-action="journal">${journal?'Refresh journal':'Read journal'}</button>`:
      `<select aria-label="Market" id="market">${marketOptions(market)}</select>${tab===5?'':'<div class="switch">'+controls([3,6,12],horizon,'horizon','h')+'</div>'}<button data-action="market">Refresh</button>`);
    if(fetching){for(const el of tools.querySelectorAll('select,button'))el.disabled=true;output.innerHTML=note('Reading data for this window…');return;}
    const error=problem?'<p class="warn">'+problem+'</p>':'';
    if(personal){
      const coverage=journal?note(trades.length+' of '+total+' journal records eligible · '+(total-trades.length)+' excluded for missing or invalid prices, stops, times or unsupported markets. '+(trades.length?utc(trades[0].end)+' to '+utc(trades.at(-1).end)+' UTC.':'')+' Cost is an assumed round trip, not a broker charge.'):'';
      output.innerHTML=error+coverage+(trades.length?(tab===0?parallelView():tab===1?dnaView():guardianView()):
        '<article><h2>'+ (journal?'No eligible records':'Start with your saved journal')+'</h2><p>Analysis needs opening and closing times, side, market, entry, exit and original stop. No broker connection is used.</p><button class="primary" data-action="journal">Read journal</button></article>');
    }else output.innerHTML=error+(hourly.has(market)?marketView(hourly.get(market)):note('Select Refresh to read closed hourly bars.'));
  }
  function switchTab(n) {
    tab=n;
    if(![0,1,4].includes(tab)&&!hourly.has(market))loadMarket();
    else draw();
  }
  frame.onclick=e=>{
    const btn=e.target.closest('button');
    if(!btn)return;
    if(btn.classList.contains('exit')){reset();host.close();return;}
    if(fetching)return;
    const d=btn.dataset;
    if(d.tab!==undefined)return switchTab(+d.tab);
    if(d.action==='journal')return readJournal();
    if(d.action==='history')return readHistory();
    if(d.action==='market')return loadMarket();
    if(d.choice!==undefined)scenario=+d.choice;
    if(d.horizon){horizon=+d.horizon;selected=null;}
    if(d.side)side=+d.side;
    if(d.match!==undefined)selected=+d.match;
    if(d.model!==undefined)candidate=+d.model;
    const scroll=$('.shortlist')?.scrollTop;
    draw();
    if(scroll && $('.shortlist'))$('.shortlist').scrollTop=scroll;
    const attr=btn.getAttributeNames().find(a=>a.startsWith('data-'));
    if(attr)shadow.querySelector('['+attr+'="'+btn.getAttribute(attr)+'"]')?.focus({preventScroll:true});
  };
  frame.onchange=e=>{
    const el=e.target;
    if(fetching)return;
    if(el.id==='cost')cost=+el.value;
    if(el.id==='plan')planned=el.checked;
    if(el.id==='idea'||el.id==='market'){
      market=el.value;selected=null;candidate=0;
      if(el.id==='market'&&!hourly.has(market))return loadMarket();
    }
    draw();$('#'+el.id)?.focus({preventScroll:true});
  };
  host.onkeydown=e=>e.stopPropagation();
  host.addEventListener('cancel',reset);
  host.onclose=()=>{if(!host.open)reset();};
  addEventListener('pagehide',()=>{if(host.open)host.close();reset();});
  return async ()=>{
    if(host.open)return;
    host.showModal();host.scrollTop=0;
    shadow.querySelector('nav button').focus({preventScroll:true});
    tab=0;planned=false;
    if(demo){await readJournal();await readHistory();}
    else draw();
  };
}

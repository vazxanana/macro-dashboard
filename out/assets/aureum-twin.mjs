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
// Linear interpolation gives the midpoint for even-sized samples.
export function quant(a,q) {
  if (!a.length || !finite(q) || q<0 || q>1) return null;
  const sorted=[...a].sort((x,y)=>x-y), i=(sorted.length-1)*q, left=Math.floor(i);
  return sorted[left]+(sorted[Math.ceil(i)]-sorted[left])*(i-left);
}
function continuous(b,start,end) {
  if(start<0 || end>=b.length) return false;
  for(let i=start+1;i<=end;i++) if(b[i].time-b[i-1].time!==3600) return false;
  return true;
}
// Some markets pause for an hour each day. Match like-for-like observation
// coverage but never bridge a missing hour in a simulated forward outcome.
function gaps(b,start,end){
  if(start<0 || end>=b.length)return Infinity;
  let missed=0;
  for(let i=start+1;i<=end;i++){
    const step=(b[i].time-b[i-1].time)/3600;
    if(step<1 || !Number.isInteger(step))return Infinity;
    missed+=step-1;
  }
  return missed;
}
const finite = Number.isFinite;
const london = new Intl.DateTimeFormat('en-GB',{timeZone:'Europe/London',hour:'2-digit',hourCycle:'h23'});
const hour = t => Math.floor(t/3600)%24;
const isLondon = t => { const h=+london.format(t*1000); return h>=8 && h<17; };
const dir = (n) => n>0?1:n<0?-1:0;
const rangeMean = b => mean(b.map(x=>x.high-x.low));
const change = (a,b) => 100*(b/a-1);
const parseTime = t => typeof t==='string' && /(?:Z|[+-]\d{2}:?\d{2})$/i.test(t) ? Date.parse(t)/1000 : NaN;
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
      lots:finite(+t.lots)&&+t.lots>0?+t.lots:null,setup:typeof t.setup==='string'?t.setup.slice(0,80):'',
      moved:tags.includes('moved stop'),early:tags.includes('early exit'),aPlus:tags.includes('a+'),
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
  if (start%60!==0 || !Number.isInteger(delay) || delay<0 || !finite(cost) || cost<0 || !finite(target) || target<=0) return null;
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
    if (t.side*(adverse-stop)<=0) return result(j>i && t.side*(b.open-stop)<0?b.open:stop,b,'Stop');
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
  const past=trades.filter(t=>t.end<at).sort((a,b)=>a.end-b.end);
  const notes=[];
  const streak=past.slice(-2).filter(t=>t.r<cost).length===2;
  if(!planned) notes.push('No written plan confirmed.');
  if(streak) notes.push('The two most recent completed trades were losses.');
  const count=past.filter(t=>Math.floor(t.at/86400)===Math.floor(at/86400)).length;
  if(count>=2) notes.push(count+' earlier trades opened and closed today (UTC).');
  const cohort=past.filter(t=>t.key===market && t.side===side && isLondon(t.at)===isLondon(at));
  return {notes,cohort:stats(cohort.map(t=>t.r-cost)),past:stats(past.map(t=>t.r-cost)),streak};
}
// A decision made inside an open bar starts with the next full bar.
// The range used for sizing is frozen at the most recent completed close.
export function settleDecision(b,l){
  const i=b.findIndex(x=>x.time===l.at);
  if(i<24||!continuous(b,i-1,i+6)||!finite(l.cost)||!finite(l.unit)||l.cost<0)return null;
  const p=paperPath(b,i,6,l.side,l.unit,l.target);
  return p?{v:net(p,l.cost),skip:!!l.skip,hit:p.reason==='Target',prob:l.chance}:null;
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
  const end=b.length-1, missing=gaps(b,end-23,end);
  if(!Number.isSafeInteger(horizon) || horizon<1 || end<47+horizon || missing>1) return [];
  const ref=signature(b,end);
  if(!ref) return [];
  const pool=[], result=[];
  for(let i=23;i+horizon<=end-24;i++) {
    if (gaps(b,i-23,i)!==missing || !continuous(b,i,i+horizon)) continue;
    const sig=signature(b,i);
    if(!sig) continue;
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
  if(!Number.isSafeInteger(horizon) || horizon<1)return checks;
  for(let i=b.length-1-horizon;i>=360 && checks.length<18;i-=24+horizon) {
    if(!continuous(b,i,i+horizon))continue;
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
        if(gaps(b,i-look-1,i-1)>1 || !continuous(b,i-1,i+hold-1)) continue;
        const prior=b.slice(i-look-1,i-1), prev=b[i-1].close;
        const trend=dir(prev-prior[0].close);
        const breakout=prev>Math.max(...prior.map(x=>x.high))?1:prev<Math.min(...prior.map(x=>x.low))?-1:0;
        const side=family==='Momentum'?trend:family==='Reversion'?-trend:family==='Breakout'?breakout:breakout===trend && dir(prior.at(-1).close-prior[0].close)===trend?trend:0;
        if(!side) continue;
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

const fmt=(n,d=2)=>finite(n)?(Math.abs(n)<.5*10**-d?0:n).toFixed(d):'—';
const signed=(n,unit='R')=>finite(n)?(n>=.005?'+':'')+fmt(n)+unit:'—';
const tone=n=>n>0?'up':n<0?'down':'';
const utc=t=>new Date(t*1000).toISOString().slice(0,16).replace('T',' ');
const pretty=t=>utc(t);
const colors=['#eec88a','#71d6cb','#a8b4ce','#e59e92'];
function insight(title,explanation,kind='') {
  return `<div class="insight ${kind}"><strong>${title}</strong><span>${explanation}</span></div>`;
}
function graph(series,unit='R',area=false) {
  const all=series.flatMap(s=>s.values);
  if(!all.length)return '';
  const max=Math.max(...all,0), min=Math.min(...all,0), span=max-min||1;
  const x=(i,n)=>20+566*i/Math.max(1,n-1), y=v=>18+(max-v)/span*162;
  const points=values=>values.map((v,i)=>x(i,values.length)+','+y(v)).join(' ');
  const ticks=max===min?[max]:[0,.25,.5,.75,1].map(k=>max-span*k);
  const grid=ticks.map(v=>`<line x1="20" x2="595" y1="${y(v)}" y2="${y(v)}" stroke="#ffffff13"/><text x="650" y="${y(v)+4}" text-anchor="end">${fmt(v,1)}${unit}</text>`).join('');
  const layers=area?[0,1].map(i=>`<polygon points="${points(series[i].values)} ${points(series[4-i].values).split(' ').reverse().join(' ')}" fill="#71d6cb" opacity=".13"/>`).join(''):'';
  const lines=series.map(({values},i)=>{
    const c=area?'#71d6cb':series[i].ink||colors[i%colors.length];
    return `<polyline points="${points(values)}" fill="none" stroke="${c}" stroke-opacity="${area&&i!==2?.4:1}" stroke-width="${area&&i!==2?1:2.4}" stroke-linecap="round" stroke-linejoin="round" vector-effect="non-scaling-stroke"/><circle cx="${x(values.length-1,values.length)}" cy="${y(values.at(-1))}" r="3.8" fill="${c}"/>`;
  }).join('');
  return `<svg class="plot" role="img" aria-label="Comparison in ${unit}, from ${fmt(min)} to ${fmt(max)}" viewBox="0 0 660 202">${grid}<path d="M20 ${y(0)}H595" stroke="#ffffff42" stroke-dasharray="4 5"/>${layers}${lines}</svg>`;
}
const card=(label,value,sub='',cls='')=>`<div class="metric"><small>${label}</small><b class="${cls}">${value}</b><small>${sub}</small></div>`;
const note=t=>`<p class="note">${t}</p>`;
const table=(headers,rows)=>`<div class="scroll"><table><thead><tr>${headers.map(h=>'<th>'+h+'</th>').join('')}</tr></thead><tbody>${rows.map(r=>'<tr>'+r.map(x=>'<td>'+x+'</td>').join('')+'</tr>').join('')}</tbody></table></div>`;
// Twin research • prices are closed bars, timestamps in seconds.
// Monetary inputs are hypothetical USD. Work in cents so a lot step never
// rounds a scenario above the smaller of the user's two limits.
export function paperBudget({limit,loss,reserved,cap,unit,step,friction,shock}){
  const values=[limit,loss,reserved,cap,unit,step,friction,shock];
  if(!values.every(x=>finite(x)&&x>=0&&x<=1e9)||!limit||!cap||!unit||!step)return null;
  const cents=x=>Math.round(x*100);
  if(!values.slice(0,4).every(x=>Math.abs(x*100-cents(x))<1e-5))return null;
  const remaining=cents(limit)-cents(loss)-cents(reserved);
  const ceiling=Math.max(0,Math.min(remaining,cents(cap)));
  const perStep=Math.ceil(unit*step*(1+friction+shock)*100-1e-8);
  if(!(perStep>0)||!Number.isSafeInteger(perStep))return null;
  const steps=Math.floor(ceiling/perStep);
  return {remaining:remaining/100,size:steps*step,charged:steps*perStep/100,
    free:(remaining-steps*perStep)/100,steps};
}
export function dayGroups(trades,cost){
  const days=new Map();
  for(const t of trades){
    const day=Math.floor(t.end/86400);
    if(!days.has(day))days.set(day,{day,values:[],total:0});
    const d=days.get(day);d.values.push(t.r-cost);d.total+=t.r-cost;
  }
  return [...days.values()].sort((a,b)=>a.day-b.day);
}
export function sessionStress(days,limit){
  if(days.length<5||!(limit>0)||!finite(limit))return null;
  const totals=[],dds=[],curves=Array.from({length:21},()=>[]);
  let seed=120913,breaches=0;
  // Resample entire trading days. Within each day preserve the order of closes.
  for(let n=0;n<1000;n++){
    let peak=0,net=0,maxDD=0;
    curves[0].push(0);
    for(let k=1;k<=20;k++){
      seed=(Math.imul(seed,1664525)+1013904223)>>>0;
      const day=days[Math.floor(seed/4294967296*days.length)];
      for(const r of day.values){
        net+=r;peak=Math.max(peak,net);maxDD=Math.max(maxDD,peak-net);
      }
      curves[k].push(net);
    }
    totals.push(net);dds.push(maxDD);if(maxDD>=limit)breaches++;
  }
  return {breaches,negative:totals.filter(x=>x<0).length,dd:quant(dds,.9),
    paths:[.9,.5,.1].map(q=>({values:curves.map(xs=>quant(xs,q))}))};
}
// A stopped session cannot be reopened by a later overlapping winner.
// Only exits strictly before the new decision are known.
export function brakeReplay(trades,cost,threshold){
  const active=[],closed=[],skipped=[];
  let day=-1,net=0,paused=false;
  for(const t of [...trades].sort((a,b)=>a.at-b.at)){
    const current=Math.floor(t.at/86400);
    if(day!==current){net=0;paused=false;day=current;}
    while(active.length&&active[0].end<t.at){
      const x=active.shift();closed.push(x);
      if(Math.floor(x.end/86400)===day){
        net+=x.r-cost;
        if(net<=-threshold)paused=true;
      }
    }
    if(paused)skipped.push(t);
    else {active.push(t);active.sort((a,b)=>a.end-b.end);}
  }
  const kept=new Set([...closed,...active]);
  const ordered=[...trades].sort((a,b)=>a.end-b.end);
  const runs=rows=>{
    const base=expectancy(rows,cost),alt=expectancy(rows.filter(t=>kept.has(t)),cost);
    return {base,alt,diff:alt.total-base.total};
  };
  const dates=[...new Set(trades.map(t=>Math.floor(t.at/86400)))].sort((a,b)=>a-b);
  const cut=dates[Math.floor(dates.length*.7)]*86400;
  return {all:runs(ordered),skipped,cut,early:runs(ordered.filter(t=>t.end<cut)),late:runs(ordered.filter(t=>t.at>=cut))};
}
export function executionStress(paths,cost,slip){
  if(!paths.length||![cost,slip].every(v=>finite(v)&&v>=0))return null;
  const base=paths.map(p=>p.value-cost);
  const stressed=base.map(x=>x-slip);
  return {base:stats(base),stress:stats(stressed),flipped:base.filter((x,i)=>x>0&&stressed[i]<=0).length};
}

// Build a price distribution from prior contiguous windows. No price label is used
// in neighbour selection. The same method can be replayed at an earlier close.
// Direction of observed midpoint changes only. No executed size or book depth.
export function quoteActivity(ticks){
  let up=0,down=0;
  for(let i=1;i<ticks.length;i++){
    const a=ticks[i-1],b=ticks[i];
    if(!finite(a.mid)||!finite(b.mid)||b.t<=a.t||b.t-a.t>15)continue;
    if(b.mid>a.mid)up++;
    if(b.mid<a.mid)down++;
  }
  return {up,down,share:up+down>=10?100*up/(up+down):null};
}
// Sign the chart feed's activity by completed minute direction. Flat bars stay neutral.
export function activityTrend(rows,now){
  const r=minutePressure(rows,15,now);
  if(!r)return null;
  const w=rows.slice(-15),path=[0];
  for(const b of w)path.push(path.at(-1)+100*Math.sign(b.close-b.open)*b.volume/r.total);
  const delta=w.at(-1).close-w[0].open;
  return {path,net:r.pressure,opposed:delta*r.pressure<0};
}
// Quote activity is not traded delta. Never pass this annotation to priceOutlook.
export function levelResponse(rows,now){
  if(!minutePressure(rows,22,now)||!finite(rows.at(-1).time))return null;
  const w=rows.slice(-22);
  if(w.some(b=>!(b.volume>0)||![b.open,b.high,b.low,b.close].every(finite)||
    b.low>Math.min(b.open,b.close)||b.high<Math.max(b.open,b.close)))return null;
  for(const i of [21,20]){
    const base=w.slice(i-20,i),x=w[i],y=w[i+1];
    const lo=Math.min(...base.map(b=>b.low)),hi=Math.max(...base.map(b=>b.high));
    if(hi<=lo||x.low<lo&&x.high>hi)return null;
    const side=x.low<lo?1:x.high>hi?-1:0;
    if(!side||x.close<=lo||x.close>=hi)continue;
    const level=side===1?lo:hi,extreme=side===1?x.low:x.high;
    const trigger=side===1?x.high:x.low;
    const ratio=x.volume/quant(base.map(b=>b.volume),.5);
    const activity=ratio>=1.5?'high':ratio<=0.7?'low':'typical';
    const state=!y?'waiting':side*(y.close-level)<=0?'failed':
      side*(y.close-trigger)>0?'follow-through':'unresolved';
    return {side,level,extreme,trigger,ratio,activity,state};
  }
  return null;
}

export function minutePressure(rows,n,now){
  const w=rows.slice(-n),end=w.at(-1)?.time+60;
  if(!finite(now)||w.length!==n||end>now||now-end>65)return null;
  let up=0,down=0,total=0;
  for(const [i,b] of w.entries()){
    if(b.time!==end-(n-i)*60||b.complete===false||!finite(b.volume)||b.volume<0)return null;
    if(b.close>b.open)up+=b.volume;
    if(b.close<b.open)down+=b.volume;
    total+=b.volume;
  }
  return total?{up,down,total,pressure:100*(up-down)/total}:null;
}

export function quoteState(q,now){
  if(!q||![q.t,q.b,q.a].every(finite)||q.b<=0||q.a<q.b)return {status:'No usable quote'};
  const age=now-q.t;
  const status=q.ok===false?'Feed unavailable':age< -2?'Clock mismatch':age>15?'Stale quote':q.ok!==true?'Unverified feed':'Live';
  return {status,age,mid:(q.b+q.a)/2,spread:q.a-q.b};
}
function liveFeatures(b,i,peers){
  const p=b[i],price=p.close;
  const recent=b.slice(i-14,i+1),hourly=b.slice(i-59,i+1);
  const unit=rangeMean(hourly);
  if(!(unit>0))return null;
  const hi=Math.max(...hourly.map(x=>x.high)),lo=Math.min(...hourly.map(x=>x.low));
  const vol=rangeMean(recent)/unit,base=hourly.slice(0,-1);
  const sweep=p.low<Math.min(...base.map(x=>x.low))&&price>p.low+unit*.5?1:
    p.high>Math.max(...base.map(x=>x.high))&&price<p.high-unit*.5?-1:0;
  const phase=p.time*2*Math.PI/86400;
  const momentum=[5,15,60].map(n=>(price-b[i-n].close)/(unit*Math.sqrt(n)));
  const peerMoves=peers.map(rows=>{
    const a=rows.get(p.time),z=rows.get(p.time-900);
    return a&&z?change(z,a):null;
  });
  const volume=hourly.every(x=>finite(x.volume)&&x.volume>=0)?sum(hourly.map(x=>x.volume)):0;
  const vwap=volume?sum(hourly.map(x=>x.volume*(x.high+x.low+x.close)/3))/volume:null;
  const features=[...momentum,(price-lo)/(hi-lo)*2,Math.log(unit/price),vol,sweep,.65*Math.sin(phase),.65*Math.cos(phase),vwap?(price-vwap)/unit/4:null];
  return {price,unit,hi,lo,momentum,peerMoves,features,vwap,sweep};
}
// Trailing absolute range relative to price keeps different price regimes comparable.
// Evaluate only older examples with fully known outcomes at each test origin.
export function regimeStudy(b,a){
  const last=b.at(-1);
  const range=(i,n)=>rangeMean(b.slice(i-n+1,i+1))/b[i].close;
  const current=range(b.length-1,15),prior=range(b.length-16,45);
  const atr=[];
  let run=0;
  for(let i=0;i<b.length;i++){
    run=i&&b[i].time-b[i-1].time===60?run+1:1;
    if(run>=15&&i%15===0&&i<b.length-15)atr.push(range(i,15));
  }
  const up=a.matches.map(m=>Math.max(0,...m.path.map(x=>x.hi))*a.unit);
  const down=a.matches.map(m=>Math.max(0,...m.path.map(x=>-x.lo))*a.unit);
  const pct=atr.length?100*atr.filter(x=>x<=current).length/atr.length:null;
  return {pct,atr:current*last.close,ratio:prior>0?current/prior:null,n:atr.length,
    upper:[.5,.9].map(q=>quant(up,q)),lower:[.5,.9].map(q=>quant(down,q))};
}
export function checkOutlook(b,h,peers=[],maxChecks=24){
  return Array.from(outlookChecks(b,h,peers,maxChecks));
}
function* outlookChecks(b,h,peers,maxChecks){
  if(![5,15,30,60].includes(h))return;
  const tests=[];
  const features=new Map();
  const maps=peers.map(rows=>new Map(rows.map(x=>[x.time,x.close])));
  let run=0;
  const origins=[];
  for(let i=0;i<b.length;i++){
    run=i&&b[i].time-b[i-1].time===60?run+1:1;
    if(run>=61+h)origins.push(i-h);
  }
  const usable=origins.filter((_,i)=>i%3===0);
  let next=b.length;
  for(let ix=usable.length-1;ix>=0&&tests.length<maxChecks;ix--){
    const j=usable[ix];
    if(j+h>=next)continue;
    if(j<20*(61+h))break;
    const result=priceOutlook(b,h,peers,j,{features,maps});
    if(!result||result.matches.length<20)break;
    const realised=(b[j+h].close-b[j].close)/result.unit;
    const y=realised>result.band?0:realised< -result.band?2:1;
    const p=result.counts.map(n=>n/result.matches.length);
    const score=sum(p.map((v,k)=>(v-Number(k===y))**2));
    const model=p.indexOf(Math.max(...p));
    const baseline=result.baseline;
    const ref=sum(baseline.map((v,k)=>(v-Number(k===y))**2));
    tests.push({time:b[j].time,score,ref,correct:model===y,tie:p.filter(x=>x===p[model]).length>1,
      inside:realised>=result.levels[0]&&realised<=result.levels[2]});
    yield tests.at(-1);
    next=j-60;
  }
  return tests;
}

export function priceOutlook(b,h,peerBars=[],end=b.length-1,cache=null){
  if(![5,15,30,60].includes(h)||!Number.isInteger(end)||end<60||end>=b.length)return null;
  const chain=[1];
  for(let i=1;i<=end;i++)chain[i]=b[i].time-b[i-1].time===60?chain[i-1]+1:1;
  if(chain[end]<61)return null;
  const peers=cache?.maps||peerBars.map(rows=>new Map(rows.map(x=>[x.time,x.close])));
  const ref=liveFeatures(b,end,peers);
  if(!ref)return null;
  const candidates=[],baseline=[0,0,0];
  for(let i=60;i+h<=end-61;i++){
    if(chain[i+h]<61+h)continue;
    let past=cache?.features.get(i);
    if(!past){past=liveFeatures(b,i,peers);if(past)cache?.features.set(i,past);}
    if(!past)continue;
    let d=0;
    for(let j=0;j<ref.features.length;j++){
      const a=ref.features[j],z=past.features[j];
      if(finite(a))d+=finite(z)?(a-z)**2:1;
    }
    for(let j=0;j<peers.length;j++){
      const a=ref.peerMoves[j],z=past.peerMoves[j];
      if(finite(a))d+=finite(z)?Math.min(2,Math.abs(a-z)*5)**2:1;
    }
    const move=(b[i+h].close-b[i].close)/past.unit,cut=.25*Math.sqrt(h);
    baseline[move>cut?0:move< -cut?2:1]++;
    candidates.push({i,d,unit:past.unit});
  }
  const matches=[];
  for(const x of candidates.sort((a,z)=>a.d-z.d)){
    if(matches.some(m=>Math.abs(m.i-x.i)<h+61))continue;
    const start=b[x.i].close;
    const path=b.slice(x.i+1,x.i+h+1).map(v=>({open:(v.open-start)/x.unit,hi:(v.high-start)/x.unit,lo:(v.low-start)/x.unit,close:(v.close-start)/x.unit}));
    matches.push({...x,path,last:path.at(-1).close});
    if(matches.length===40)break;
  }
  const band=.25*Math.sqrt(h);
  const up=matches.filter(m=>m.last>band).length,down=matches.filter(m=>m.last< -band).length;
  return {...ref,h,baseline:baseline.map(x=>x/Math.max(1,candidates.length)),at:b[end].time+60,matches,band,counts:[up,matches.length-up-down,down],
    levels:[.1,.5,.9].map(q=>quant(matches.map(m=>m.last),q))};
}
// Allocate the last tenth of a percent to the largest fractional remainder.
export function outcomeShares(counts){
  const n=sum(counts);
  if(!n)return [];
  const parts=counts.map(x=>Math.floor(x*1000/n));
  const order=counts.map((x,i)=>({i,r:x*1000%n})).sort((a,b)=>b.r-a.r);
  const left=1000-sum(parts);
  for(let j=0;j<left;j++)parts[order[j].i]++;
  return parts.map(x=>x/10+'%');
}

// Historical evidence only. Keys are chart instruments, not proxy venues.
// Each row is the discovery pick, October and November net bps, November count,
// and November price-only net bps. Generated by scripts/twin-flow-history.py.
const reclaimResearch = {
  "nas100": {
    "5": [
      "taker pressure and delta divergence",
      -1.74,
      -1.26,
      242,
      -2.43
    ],
    "15": [
      "pressure reversal or depth withdrawal",
      -0.96,
      -2.11,
      161,
      -2.57
    ],
    "30": [
      "taker pressure or depth withdrawal",
      0.14,
      -2.27,
      205,
      -2.3
    ]
  },
  "xag": {
    "5": [
      "taker pressure or book imbalance",
      -8.1,
      -7.11,
      455,
      -6.86
    ],
    "15": [
      "stalled pressure or pressure reversal",
      -7.15,
      -6.44,
      185,
      -6.01
    ],
    "30": [
      "taker pressure or book imbalance",
      -9.55,
      -6.87,
      168,
      -6.04
    ],
    "60": [
      "five-minute delta",
      -7.53,
      -10.77,
      59,
      -0.48
    ]
  },
  "xau": {
    "15": [
      "taker pressure or fading pressure",
      -2.26,
      -1.44,
      241,
      -2.92
    ],
    "30": [
      "stalled pressure or fading pressure",
      -3.83,
      -1.04,
      94,
      -3.51
    ],
    "60": [
      "five-minute delta or depth withdrawal",
      1.29,
      -4.51,
      31,
      -3.25
    ]
  }
};
export function reclaimReview(market,horizon,response,time){
  if(!response||response.state!=='waiting'||!finite(time)||time<Date.UTC(2026,11,1)/1000)return null;
  const weekday=new Date(time*1000).getUTCDay();
  const row=reclaimResearch[market]?.[horizon];
  if(!weekday||weekday===6||!Array.isArray(row))return null;
  const [pair,check,final,n,baseline]=row;
  if(![check,final,n,baseline].every(finite)||n<30)return null;
  return {side:response.side,pair,check,final,n,baseline,
    weak:check<=0&&final<=0&&baseline<=0};
}

// Prioritize blockers. Correlated tools do not count as independent votes.
// UTC close minute, lookback, direction versus price and maximum hold.
const timedStudies={xau:[315,15,1,120],xag:[75,60,-1,30],nas100:[1035,15,1,180]};
export function timedRead(rows,proxy,key,now){
  const rule=timedStudies[key];
  if(!Array.isArray(rule)||!proxy||proxy.key!==key||![-1,1].includes(proxy.side)||
     !Number.isSafeInteger(proxy.time)||!finite(now)||now-proxy.time<60||now-proxy.time>=120)return null;
  const [minute,n,style,hold]=rule;
  const time=proxy.time,weekday=new Date(time*1000).getUTCDay();
  if(!weekday||weekday===6||time%86400!==(minute-1)*60)return null;
  const w=rows.slice(-121);
  if(w.length!==121||w.some((r,i)=>r.time!==time+(i-120)*60||r.complete===false||
     ![r.close,r.high,r.low].every(finite)||r.close<=0||r.close>r.high||r.close<r.low))return null;
  const side=style*Math.sign(w[120].close-w[120-n].close);
  if(side!==proxy.side)return null;
  return {side,hold,key};
}
export function timedNote(read,direction,horizon){
  if(!read)return '';
  const setup=read.key==='xag'?'High volume against the trend':read.key==='xau'?'High volume with the trend':'Buying or selling pressure';
  const relation=read.hold===horizon&&direction?(read.side===direction?' Agrees with the outlook.':' Opposes the outlook.'):'';
  return setup+' · '+(read.side===1?'up':'down')+' · up to '+read.hold+' min.'+relation+' Practice only.';
}

export function pressureObservation(rows,proxy,now){
  if(!proxy||![-1,1].includes(proxy.dir)||!finite(now)||!Number.isSafeInteger(proxy.time)||
      proxy.time%300!==240||now-proxy.time<60||now-proxy.time>=120)return 0;
  const t=new Date(proxy.time*1000);
  if(t.getUTCHours()>=20||[0,6].includes(t.getUTCDay()))return 0;
  const w=rows.slice(-61);
  if(w.length!==61||w.some((b,i)=>b.time!==proxy.time-60*(60-i)||b.complete===false||
    ![b.high,b.low,b.close].every(finite)||b.high<b.close||b.low>b.close))return 0;
  const unit=rangeMean(w.slice(-30));
  const last=w[60],dir=proxy.dir;
  return unit>0&&dir*(last.close-w[59].close)>-.15*unit&&
    dir*(last.close-w[30].close)>.6*unit*Math.sqrt(30)?dir:0;
}

// Retain the primary risk judgment and never increase forecast probabilities.
export function paperNote(signal,direction){
  if(!signal)return '';
  const side=signal===1?'up':'down';
  const relation=!direction?'No directional majority.':signal===direction?'Matches the historical lean.':'Conflicts with the historical lean.';
  return 'QQQ proxy points '+side+' · paper only. '+relation+' A few trades drove the result.';
}

export function twinRead(x){
  if(finite(x.risk)&&x.risk<=0)return ['Pause','You’ve reached your daily practice loss limit.'];
  if(x.shock>=3)return ['Wait','Price just moved much more than usual. Check again in a minute.'];
  if(x.wide)return ['Wait','The gap between the buy and sell prices is too wide.'];
  if(x.invalid)return ['Check levels','Enter a valid stop and target for the selected side.'];
  if(!x.calendar)return ['Wait','Twin couldn’t check for upcoming news. Check the calendar first.'];
  if(x.checking||x.tested<12||!x.better)return ['No reliable lean',x.checking?'Checking earlier forecasts.':x.tested<12?'Twin needs more past examples to check its forecasts.':'Twin’s past forecasts did no better than the usual market pattern.'];
  if(x.rows&&x.rows.every(r=>r.mean<=0))return ['Skip this setup','After costs, none of the entry options made money on average.'];
  if(x.rows&&x.tight)return ['Review stop','Your stop is closer than the typical move against this trade.'];
  if(x.volatility>=90)return ['Wait','Price is moving faster than usual. Check how much you could lose.'];
  if(!x.direction)return ['No clear lean','No directional majority in similar periods.'];
  if(x.against>=2||x.conflict)return ['Mixed evidence','The latest move goes against the past pattern. Check again in a minute.'];
  // A fresh reclaim cannot confirm an entry when even the selected filter
  // lost after costs in both later periods. Other independent checks retain priority.
  if(x.review?.weak&&x.review.side===x.direction&&(!x.rows||x.side===x.direction))
    return ['Reclaim unconfirmed','Similar moves lost money after costs. Wait to see if the price holds.'];
  if(x.rows){
    if(x.side!==x.direction)return ['Mixed evidence','You chose the opposite direction from most past examples.'];
    const [now,wait]=x.rows;
    const best=x.rows.reduce((b,r)=>r.mean>b.mean?r:b);
    if(best.n<12||!(best.withoutBest>0))return ['No robust entry','Too few trades went through, or one big win made the difference.'];
    if(best===x.rows[2])return ['Wait for a pullback','Past trades did better when a minute ended '+x.pull+'.'];
    if(wait.mean>now.mean)return ['Wait for confirmation','Past trades did better when a minute ended '+x.trigger+'.'];
    if(wait.mean===now.mean)return ['Timing unclear','Both entry methods averaged the same result.'];
    return ['Immediate entry led','Earlier paper entries averaged more than waiting. Check risk before acting.'];
  }
  return [x.direction>0?'Upward lean':'Downward lean','Most similar moves went this way. Test a stop and target before deciding.'];
}

export function summaryCaution(x){
  if(finite(x.risk)&&x.risk<=0)return 'Your daily paper risk budget is used up.';
  if(x.shock>=3)return 'The last minute moved through at least three times its usual range.';
  if(x.samples>=10&&x.typical>0&&x.spread>1.5*x.typical)return 'The spread is over 1.5 times its recent median.';
  if(x.checking)return 'Checking how these estimates performed in earlier windows.';
  if(x.tested<12)return 'Too few earlier checks to judge reliability.';
  if(!x.better)return 'These estimates did no better than the historical base rates.';
  if(!x.calendar)return 'Economic calendar unverified. Release risk is unknown.';
  if(x.volatility>=90)return 'Volatility is in the highest tenth of recent observations.';
  if(x.opposed)return 'The activity estimate gives no confirmation of the move.';
  return 'Historical frequencies can change as market conditions shift.';
}

// Actual paths ranked by terminal move retain wick and body order.
export function marketLens(rows,a){
  const b=rows.slice(-60),last=b.at(-1);
  if(b.length<60||!a.matches.length||!(a.unit>0))return null;
  const sorted=[...a.matches].sort((x,y)=>x.last-y.last);
  const paths=[.85,.5,.15].map(p=>sorted[Math.round((sorted.length-1)*p)].path);
  const levels=[];
  for(const above of [true,false]){
    const marks=[],field=above?'high':'low',sign=above?1:-1;
    for(let i=2;i<58;i++){
      const price=b[i][field];
      if(sign*(price-b[i-1][field])<=0||sign*(price-last.close)<=0||b.slice(i-2,i+3).some(z=>sign*(z[field]-price)>0))continue;
      if(b.slice(i+1).some(z=>sign*(z[field]-price)>.2*a.unit))continue;
      const match=marks.find(x=>Math.abs(x.price-price)<=.2*a.unit);
      if(!match)marks.push({above,price,count:1,i});
      else if(i-match.i>=4){match.i=i;match.count++;}
    }
    const best=marks.filter(x=>x.count>=2).sort((x,y)=>Math.abs(x.price-last.close)-Math.abs(y.price-last.close))[0];
    if(best)levels.push(best);
  }
  const net=last.close-b[44].close;
  const distance=sum(b.slice(45).map((z,j)=>Math.abs(z.close-b[j+44].close)));
  const efficiency=distance?Math.abs(net)/distance:0,prior=rangeMean(b.slice(0,-1));
  const shock=prior>0?(last.high-last.low)/prior:null;
  const regime=efficiency<.25?'Range':efficiency<.55?'Mixed':net>0?'Uptrend':'Downtrend';
  return {paths,levels,regime,efficiency,shock};
}

export function entryGrid(a,mid,spread,side,cost){
  if(a.matches.length<30||!finite(cost)||cost<0||!(a.unit>0))return null;
  const ordered=[...a.matches].sort((x,y)=>x.i-y.i),cut=Math.floor(ordered.length*.65);
  const older={...a,matches:ordered.slice(0,cut)},later={...a,matches:ordered.slice(cut)};
  const candidates=[];
  for(const width of [1,1.5,2])for(const multiple of [1,1.5,2]){
    const risk=width*a.unit,entry=mid+side*spread/2;
    const stop=entry-side*risk,target=entry+side*risk*multiple;
    const sample=compareDecisions(older,mid,spread,side,stop,target,cost);
    if(sample)candidates.push({stop,target,width,multiple,avg:sample[0].mean});
  }
  if(!candidates.length)return null;
  const best=[...candidates].sort((x,y)=>y.avg-x.avg)[0];
  const check=compareDecisions(later,mid,spread,side,best.stop,best.target,cost);
  return {candidates,best,cut,check,n:later.matches.length};
}

export function personalSplit(trades,cost){
  if(trades.length<60)return null;
  const ordered=[...trades].sort((a,b)=>a.at-b.at),cut=Math.floor(ordered.length*.65);
  const first=dna(ordered.slice(0,cut).filter(t=>t.end<=ordered[cut].at),cost);
  const winner=first.filter(x=>x.enough).sort((x,y)=>(y.a.avg-y.b.avg)-(x.a.avg-x.b.avg))[0];
  if(!winner||winner.a.avg<=winner.b.avg)return null;
  const later=dna(ordered.slice(cut),cost).find(x=>x.name===winner.name);
  return {winner,later};
}

export function lossReview(trades,history,cost){
  return trades.filter(t=>t.r-cost<0&&history.has(t)).slice(-12).reverse().map(t=>{
    const bars=history.get(t);
    const tests=[{target:3},{delay:15,target:3},{target:3,be:true}].map(rule=>replay(t,bars,{...rule,cost})?.value??null);
    return {at:t.at,market:t.key,actual:t.r-cost,tests};
  }).filter(x=>x.tests.some(finite));
}

// Replay both nearby price levels on each historical path. Do not infer intrabar order.
export function routeStudy(a,lens,mid){
  const above=lens.levels.find(x=>x.above&&x.price>mid);
  const below=lens.levels.find(x=>!x.above&&x.price<mid);
  const high=above?.price??a.hi,low=below?.price??a.lo;
  if(!(low<mid&&high>mid))return null;
  const counts=[0,0,0,0];
  for(const m of a.matches){
    const first=m.path.find(v=>mid+v.hi*a.unit>=high||mid+v.lo*a.unit<=low);
    const up=first&&mid+first.hi*a.unit>=high,down=first&&mid+first.lo*a.unit<=low;
    counts[!first?3:up&&down?2:up?0:1]++;
  }
  return {high,low,counts,highType:above?'repeated high':'hour high',lowType:below?'repeated low':'hour low'};
}

export function stopStudy(a,mid,spread,side,stop,target){
  const t=firstTouch(a,mid,spread,side,stop,target);
  if(!t)return null;
  let recovery=0,miss=0;
  const exit=mid-side*spread/2;
  for(const m of a.matches){
    let stopped=false;
    for(const p of m.path){
      const bad=exit+a.unit*(side===1?p.lo:p.hi),good=exit+a.unit*(side===1?p.hi:p.lo);
      if(side*(good-target)>=0){if(stopped)recovery++;break;}
      if(side*(bad-stop)<=0)stopped=true;
    }
    if(stopped)miss++;
  }
  return {recovery,clearStops:miss,ambiguous:t.both};
}

// A pullback requires a completed close. No fills before confirmation or after an exit.
export function pullbackEntry(a,mid,spread,side,stop,target,cost){
  const t=firstTouch(a,mid,spread,side,stop,target);
  if(!t||!finite(cost)||cost<0||!a.matches.length)return null;
  const values=[];
  let n=0;
  for(const m of a.matches){
    let entry=null,r=0;
    for(const [i,p] of m.path.entries()){
      const out=x=>mid+x*a.unit-side*spread/2;
      const bad=side*(out(side===1?p.lo:p.hi)-stop)<=0;
      const good=side*(out(side===1?p.hi:p.lo)-target)>=0;
      if(entry===null){
        if(bad||good)break;
        if(side*p.close<=-.5&&i<m.path.length-1){
          entry=t.entry+a.unit*p.close;
          n++;
        }
      }else if(bad||good||i===m.path.length-1){
        r=side*((bad?stop:good?target:out(p.close))-entry)/t.risk-cost;break;
      }
    }
    values.push(r);
  }
  return {n,mean:mean(values),worst:Math.min(...values),withoutBest:values.length>1?(sum(values)-Math.max(...values))/(values.length-1):null};
}

export function journalPattern(trades,market,side,now,cost){
  const group=trades.filter(t=>t.key===market&&t.side===side&&t.end<=now&&block(t.at)===block(now));
  const pool=new Map();
  for(const t of group){
    const k=t.setup?.trim();if(!k)continue;
    if(!pool.has(k))pool.set(k,[]);
    pool.get(k).push(t);
  }
  const common=[...pool].sort((a,b)=>b[1].length-a[1].length)[0];
  const values=group.map(t=>t.r-cost);
  return {n:group.length,avg:mean(values),trim:mean(values.slice().sort((a,b)=>b-a).slice(3)),
    setup:common?.[0],count:common?.[1].length,setupMean:common?mean(common[1].map(t=>t.r-cost)):null};
}

export function peerCheck(rows,peer){
  const w=rows.slice(-61),p=peer.slice(-61);
  if(w.length<61||p.length<61||w.some((b,i)=>b.time!==p[i].time||(i&&b.time-w[i-1].time!==60)))return null;
  const steps=x=>x.slice(1).map((b,i)=>b.close/x[i].close-1);
  const rho=correlation(steps(w),steps(p));
  if(!finite(rho))return null;
  const move=change(p[45].close,p[60].close);
  return {rho,move,aligned:Math.abs(rho)>=.4?Math.sign(move*rho):0};
}

export function forecastStats(log,market,h){
  const rows=log.filter(x=>x.market===market&&x.h===h);
  const done=rows.filter(x=>x.status==='scored');
  const spaced=[];
  for(const x of done)if(!spaced.length||spaced.at(-1).until<=x.at)spaced.push(x);
  const winners=done.filter(x=>x.p.filter(v=>v===Math.max(...x.p)).length===1);
  const hit=x=>x.p.indexOf(Math.max(...x.p))===x.actual;
  const bins=[0,.5,.65,1.01].slice(0,3).map((lo,i)=>{
    const xs=winners.filter(x=>Math.max(...x.p)>=lo&&Math.max(...x.p)<[.5,.65,1.01][i]);
    return {n:xs.length,confidence:mean(xs.map(x=>Math.max(...x.p))),hits:xs.filter(hit).length};
  });
  const score=mean(spaced.map(x=>x.score)),base=mean(spaced.map(x=>x.base));
  return {n:done.length,independent:spaced.length,score,base,bins,
    weak:spaced.length>=20&&score>=base,pending:rows.filter(x=>x.status==='pending').length,
    gaps:rows.filter(x=>x.status==='gap').length,rows:rows.slice(-6).reverse()};
}

export function usableLog(rows){
  const prob=p=>Array.isArray(p)&&p.length===3&&p.every(x=>finite(x)&&x>=0&&x<=1)&&Math.abs(sum(p)-1)<.00001;
  return Array.isArray(rows)?rows.slice(-400).filter(x=>x&&Object.hasOwn(assets,x.market)&&[5,15,30,60].includes(x.h)&&
    Number.isSafeInteger(x.at)&&x.at>0&&x.at<1e11&&x.until===x.at+x.h*60&&finite(x.mid)&&finite(x.band)&&prob(x.p)&&prob(x.baseRates)&&
    (x.status==='pending'||x.status==='gap'||(x.status==='scored'&&finite(x.score)&&finite(x.base)&&[0,1,2].includes(x.actual)))):[];
}

function pathRibbon(a,mid,px){
  const path=Array.from({length:a.h+1},(_,i)=>i?a.matches.map(m=>m.path[i-1].close):[0]);
  const lines=[.1,.5,.9].map(p=>path.map(xs=>quant(xs,p)));
  const hi=Math.max(...lines[2]),lo=Math.min(...lines[0]),y=v=>5+64*(hi-v)/(hi-lo||1);
  const points=xs=>xs.map((v,i)=>(i*300/a.h).toFixed(1)+','+y(v).toFixed(1));
  return '<div class="trail"><svg viewBox="0 0 300 75" preserveAspectRatio="none" aria-label="Historical median and middle 80 percent of closes" role="img">'+
    '<polygon fill="#69bde52b" points="'+points(lines[0]).concat(points(lines[2]).reverse()).join(' ')+'"/>'+
    '<path d="M0 '+y(0)+'H300" stroke="#96aabe77" stroke-dasharray="3 4"/>'+
    '<polyline fill="none" stroke="#f2c77e" stroke-width="1.8" points="'+points(lines[1]).join(' ')+'"/></svg>'+
    '<div><span>Now</span><span>Median '+px(mid+a.unit*lines[1].at(-1))+' · +'+a.h+'m</span></div></div>';
}

export function decisionCheck(x){
  const main=twinRead(x);
  if(!['Upward lean','Downward lean','Immediate entry led','Wait for confirmation','Wait for a pullback','Timing unclear'].includes(main[0]))return main;
  if(x.weak)return ['Wait','Recent forecasts were no better than the usual pattern. Check again later.'];
  if(x.trap)return ['Review stop','Similar trades often hit your stop before reaching your target.'];
  if(x.dnaRisk)return ['Review your plan','Your journal shows a loss on average for this market, side and session.'];
  if(x.flowConflict||x.peerConflict||x.regimeConflict||x.routeConflict)return ['Mixed evidence',
    x.flowConflict?'Buyers and sellers on another market point the other way.':
    x.peerConflict?'Related markets point the other way.':
    x.regimeConflict?'The current trend opposes the historical lean.':'Price hit the other side of the range first more often.'];
  return main;
}

// Rolling forecast audit. Score the first displayed estimate per origin and horizon.
export function auditWindows(log,market,a,mid,now,rows,detail=null){
  for(const item of log){
    if(item.market!==market||item.status!=='pending'||now<item.until)continue;
    const i=rows.findLastIndex(b=>b.time===item.until-60);
    if(i<0||rows[i-item.h+1]?.time!==item.at||rows.slice(i-item.h+1,i+1).some((b,j)=>b.time!==item.at+j*60||b.complete===false||!finite(b.close))){if(rows.at(-1)?.time>=item.until-60)item.status='gap';continue;}
    const move=rows[i].close-item.mid;
    const actual=move>item.band?0:move< -item.band?2:1;
    const error=p=>sum(p.map((n,j)=>(n-Number(j===actual))**2));
    item.actual=actual;item.close=rows[i].close;item.score=error(item.p);item.base=error(item.baseRates);item.status='scored';
  }
  if(a&&now>=a.at&&now<a.at+60&&(!detail||a.at%300===0)&&
     !log.some(x=>x.market===market&&x.h===a.h&&(detail?x.at===a.at:x.until>a.at))){
    log.push({...(detail||{}),market,h:a.h,at:a.at,until:a.at+a.h*60,mid,band:a.band*a.unit,
      p:a.counts.map(n=>n/a.matches.length),baseRates:a.baseline.slice(),status:'pending'});
    if(log.length>400)log.shift();
  }
  return [5,15,30,60].map(h=>{
    const items=log.filter(x=>x.market===market&&x.h===h),done=items.filter(x=>x.status==='scored');
    return {h,n:done.length,pending:items.filter(x=>x.status==='pending').length,gaps:items.filter(x=>x.status==='gap').length,
      score:mean(done.map(x=>x.score)),base:mean(done.map(x=>x.base))};
  });
}

export function firstTouch(outlook,mid,spread,side,stop,target){
  if(!outlook||![mid,spread,stop,target].every(finite)||Math.min(mid,stop,target)<=0||spread<0||![1,-1].includes(side))return null;
  const entry=mid+side*spread/2,exit=mid-side*spread/2;
  const risk=side*(entry-stop),reward=side*(target-entry);
  if(!(risk>spread&&reward>0))return null;
  let wins=0,losses=0,both=0;
  for(const m of outlook.matches){
    for(const p of m.path){
      const low=exit+p.lo*outlook.unit,high=exit+p.hi*outlook.unit;
      const hit=side===1?high>=target:low<=target,fail=side===1?low<=stop:high>=stop;
      if(fail){losses++;if(hit)both++;break;}
      if(hit){wins++;break;}
    }
  }
  return {entry,risk,reward,wins,losses,both,neither:outlook.matches.length-wins-losses};
}

// Match all alternatives to the same observed path. Each buy enters at ask and
// exits at bid (opposite for shorts). A wait requires a completed confirming bar.
export function compareDecisions(a,mid,spread,side,stop,target,cost){
  const test=firstTouch(a,mid,spread,side,stop,target);
  if(!test||!finite(cost)||cost<0||!a.matches.length)return null;
  return [0,1].map(mode=>{
    const rows=a.matches.map(m=>{
      const index=mode?m.path.findIndex(v=>side*v.close>=.5)+1:0;
      if(mode&&(!index||index>=m.path.length))return {v:0,skip:true};
      const price=v=>mid+a.unit*v-side*spread/2;
      const touched=(v,isStop)=>isStop?side*(price(side===1?v.lo:v.hi)-stop)<=0:
        side*(price(side===1?v.hi:v.lo)-target)>=0;
      if(mode&&m.path.slice(0,index).some(x=>touched(x,true)||touched(x,false)))return {v:0,skip:true};
      const entry=test.entry+(mode?a.unit*m.path[index-1].close:0);
      if(side*(target-entry)<=0||side*(entry-stop)<=spread)return {v:0,skip:true};
      let exit=price(m.last);
      for(const bar of m.path.slice(index)){
        if(touched(bar,true)){exit=stop;break;}
        if(touched(bar,false)){exit=target;break;}
      }
      return {v:side*(exit-entry)/test.risk-cost,skip:false};
    });
    const values=rows.map(x=>x.v);
    return {n:rows.filter(x=>!x.skip).length,mean:mean(values),withoutBest:values.length>1?(sum(values)-Math.max(...values))/(values.length-1):null,
      worst:Math.min(...values),positive:values.filter(x=>x>0).length};
  });
}

const researchNames=['Oracle','Shadow accounts','Edge decay','Trade autopsy','Market DNA','Profitability map','Invisible risk','No-trade engine','Behaviour','Evolution lab','Trade quality','Blind academy','Profit dependency','Contradictions','Scientist','Daily loss budget','Fill cost stress','Best-day dependency','Drawdown simulator','Daily pause replay'];
export const workspaceGroups=[
  ['Risk checks',15,16,17,18,19],['Scenarios',0,'v2','v3',4,7],['Trade review',10,'v4',6,13],
  ['Journal','v0',1,3,'v1',5,8,12],['Research',2,'v5',9,14],['Practice',11]
];
const escapeText=x=>String(x).replace(/[&<>"']/g,c=>'&#'+c.charCodeAt(0)+';');
const block=t=>Math.floor(hour(t)/6);
const bandName=i=>['00–06','06–12','12–18','18–24'][i];
const eventNear=(events,time,span=3600)=>events.some(t=>Math.abs(time-t)<span);
const expectancy=(rows,c)=>stats(rows.map(t=>t.r-c));
function volatility(xs){
  if(xs.length<2)return null;
  const m=mean(xs);return Math.sqrt(sum(xs.map(x=>(x-m)**2))/(xs.length-1));
}
export function decay(xs){
  const recent=xs.slice(-20),base=xs.slice(-80,-20);
  if(recent.length<20||base.length<20)return null;
  const error=Math.hypot(volatility(recent)/Math.sqrt(recent.length),volatility(base)/Math.sqrt(base.length));
  const delta=mean(recent)-mean(base);
  return {base:stats(base),recent:stats(recent),delta,error,flag:delta< -2*error};
}
// All variants use the same reference risk. Confirmation and retracement fill only on the next open.
export function paperPath(b,i,h,side,unit,target,mode=0,be=false){
  if(!finite(unit)||!finite(target)||!Number.isInteger(i)||!(unit>0)||!(target>0)||![1,-1].includes(side)||!Number.isInteger(h)||h<1||i<0||i+h>=b.length||!continuous(b,i,i+h))return null;
  const anchor=b[i].close;
  let wait=0;
  if(mode===1||mode===2){
    for(wait=1;wait<h;wait++){
      const v=side*(b[i+wait].close-anchor)/unit;
      if(mode===1?v>=.25:v<=-.25)break;
    }
  }else if(mode===3)wait=1;
  else if(mode===4)wait=2;
  if(wait>=h)return {value:0,reason:'Skipped',hours:h};
  const price=b[i+wait+1].open;
  let stop=-1;
  for(let j=wait+1;j<=h;j++){
    const x=b[i+j],u=p=>side*(p-price)/unit;
    if(u(side>0?x.low:x.high)<=stop)return {value:Math.min(stop,u(x.open)),reason:stop?'Stop':'Flat',hours:j};
    const top=u(side>0?x.high:x.low);
    if(top>=target)return {value:target,reason:'Target',hours:j};
    if(be&&top>=1)stop=0;
  }
  return {value:side*(b[i+h].close-price)/unit,reason:'Time',hours:h};
}
const net=(p,c)=>p.reason==='Skipped'?0:p.value-c;
function contextAt(b,i){
  const w=b.slice(i-23,i),x=b[i],lo=Math.min(...w.map(v=>v.low)),hi=Math.max(...w.map(v=>v.high));
  return {range:rangeMean([...w,x]),sweep:x.low<lo&&x.close>lo?1:x.high>hi&&x.close<hi?-1:0,
    breakout:x.close>hi?1:x.close<lo?-1:0,trend:dir(x.close-b[i-6].close)};
}
export function aligned(series){
  if(!series.length||series.some(b=>!b.length))return [];
  const maps=series.map(b=>new Map(b.slice(1).flatMap((x,i)=>x.time-b[i].time===3600?[[x.time,change(b[i].close,x.close)]]:[])));
  return [...maps[0].keys()].filter(t=>maps.every(m=>m.has(t))).map(t=>({t,values:maps.map(m=>m.get(t))}));
}
function correlation(a,b){
  const av=mean(a),bv=mean(b),den=volatility(a)*volatility(b)*(a.length-1);
  return den?sum(a.map((v,i)=>(v-av)*(b[i]-bv)))/den:null;
}
const rules=Array.from({length:4},(_,i)=>({name:'Skip '+bandName(i)+' UTC',skip:t=>block(t.at)===i}));
export function hypothesis(trades,cost,now){
  const past=trades.filter(t=>t.end<now);
  const rows=rules.map((r,id)=>{
    const seen=past.filter(r.skip),gain=-expectancy(seen,cost).total;
    return {id,gain,n:seen.length};
  }).filter(x=>x.n>=5&&past.length-x.n>=10&&x.gain>0);
  const best=rows.sort((a,b)=>b.gain-a.gain)[0];
  return best?{...best,start:now,cost}:null;
}
export function evaluateRule(trades,h){
  const forward=trades.filter(t=>t.at>=h.start).slice(0,60);
  const delta=forward.map(t=>rules[h.id].skip(t)?h.cost-t.r:0);
  const n=forward.filter(rules[h.id].skip).length;
  const margin=delta.length?2*volatility(delta)*Math.sqrt(delta.length):0;
  const result=delta.length<60?'Collecting':n<10?'Inconclusive':sum(delta)>margin?'Supported':sum(delta)<-margin?'Rejected':'Inconclusive';
  return {result,n,delta:sum(delta),base:expectancy(forward,h.cost),test:stats(forward.map((t,i)=>t.r-h.cost+delta[i]))};
}
// Lock the training winner before touching the last 30%. No position spans the split.
export function tournament(b,cost,events=[]){
  const cut=Math.floor(.7*b.length),signals=[],vectors=[];
  if(b.length<400)return null;
  const ema=n=>{let x=b[0].close;return b.map(v=>x+=2/(1+n)*(v.close-x));};
  const lines=[9,20,50,90,200].map(ema);
  const names=['EMA 9/20','EMA 20/50','EMA 50/200','EMA 90/200','Breakout','Sweep','4h trend','VWAP'];
  for(let i=200;i+12<b.length;i++){
    if(gaps(b,i-23,i)>1||!continuous(b,i,i+12))continue;
    const x=b[i],ctx=contextAt(b,i),w=b.slice(i-23,i+1);
    if(!ctx.range)continue;
    const vol=w.every(z=>finite(z.volume)&&z.volume>0);
    const vwap=vol?sum(w.map(z=>(z.high+z.low+z.close)*z.volume/3))/sum(w.map(z=>z.volume)):null;
    const ds=lines.slice(1).map((l,j)=>dir(lines[j][i]-l[i]));
    const boundary=i-(hour(x.time)+1)%4;
    const slow=continuous(b,boundary-12,boundary)?dir(b[boundary].close-b[boundary-12].close):0;
    ds.push(ctx.breakout,ctx.sweep,slow,vol?dir(x.close-vwap):0);
    signals.push({i,ds,slow,h:hour(x.time+3600),near:!events.length||x.time<events[0]||x.time+7200>events.at(-1)||eventNear(events,x.time+3600),range:ctx.range});
  }
  const filters=['All','London','US','4h aligned','Avoid events','Asia'];
  function score(v,hold){
    const values=[],stress=[],dates=[];
    let next=0;
    for(const s of signals){
      const d=s.ds[v.k];
      if(!d||s.i<next||(hold?s.i<cut:s.i+12>=cut))continue;
      if([false,s.h<7||s.h>=16,s.h<13||s.h>=21,s.slow!==d,s.near,s.h>=7][v.f])continue;
      const p=paperPath(b,s.i,12,d,s.range*v.stop,v.target,0,v.be);
      values.push(net(p,cost));stress.push(net(p,2*cost+.02));dates.push(s.i);
      next=s.i+p.hours;
    }
    return {base:stats(values),stress:stats(stress),dates};
  }
  for(let k=0;k<8;k++)for(let f=0;f<6;f++){
    if(f===4&&!events.length)continue;
    for(const stop of [.75,1,1.5,2])for(let target=1;target<=8;target++)for(const be of [false,true]){
      const v={k,f,stop,target,be},s=score(v,false);
      if(s.base.n>=15)vectors.push({...v,train:s.base.total,rank:s.stress.total-s.stress.dd,n:s.base.n});
    }
  }
  const winner=vectors.sort((a,b)=>b.rank-a.rank)[0];
  if(!winner)return null;
  const check=score(winner,true);
  return {winner,check,count:vectors.length,cut,name:names[winner.k],filter:filters[winner.f],volume:signals.some(s=>s.ds[7]),attempts:8*(events.length?6:5)*64};
}

const tabs=['Parallel','DNA','Echo','Futures','Guardian','Evolution'];
const intros=['Compare one decision at a time on the same trades.','See which habits coincide with different outcomes.','Find earlier sessions with a similar price pattern.','Explore how similar sessions unfolded.','Compare a paper idea with your own record.','Compare 36 rules on earlier and later prices.'];
const legend=(a,b)=>`<div class="legend"><span>${a}</span><span>${b}</span></div>`;
export const twinMarket=key=>Object.hasOwn(assets,key)?key:null;
const marketOptions=key=>Object.entries(assets).map(([k,[name]])=>`<option value="${k}" ${k===key?'selected':''}>${name}</option>`).join('');
const controls=(values,chosen,kind,suffix)=>values.map(n=>`<button data-${kind}="${n}" aria-pressed="${n===chosen}">${n}${suffix}</button>`).join('');
export function mountTwin({styleURL,icon,fixture=null,chart=null}) {
  const host=document.createElement('dialog');
  host.id='au-twin';
  host.setAttribute('aria-label','Aureum Twin · paper research');
  const root=document.createElement('div');
  host.append(root);
  (chart||document.body).append(host);
  const launcher=chart?.querySelector('#cp-twin');
  function dock(open){
    if(!chart)return;
    chart.toggleAttribute('data-twin',open);
    launcher?.setAttribute('aria-expanded',String(open));
  }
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
  <button class="library" data-route="home">Research</button><button class="exit" aria-label="Close Twin">×</button></header>
  <nav aria-label="Twin workspace">
    ${chart||fixture?.tape?'<button data-route="now">Summary</button>':''}
    <button data-route="home">Overview</button>
    <select id="research" aria-label="All Twin tools"><option value="home">All 26 tools</option>
    ${workspaceGroups.map(([name,...ids])=>'<optgroup label="'+name+'">'+ids.map(id=>'<option value="'+id+'">'+(typeof id==='number'?researchNames[id]:tabs[+id.slice(1)])+'</option>').join('')+'</optgroup>').join('')}
    </select>
  </nav>
  <main><div class="intro"><div><h1></h1><p></p></div><div id="tools"></div></div>
  <div id="output" aria-live="polite"></div>
  <footer>${demo?'Simulated journal decisions · Historical prices from local 2026 files · No real account':'Read-only analysis · No orders or account changes'} · UTC · Past observations do not predict results.</footer></main>`;
  $('img').src=icon;
  const output=$('#output');
  const tools=$('#tools');
  let tab=0, market='xau', cost=.05, modelCost=.05, scenario=0, horizon=6, side=1, planned=false, candidate=0;
  let trades=[], total=0, journal=false, fetching=false, problem='', missing=0, selected=null;
  const hourly=new Map(), history=new Map(), requests=new Set();
  const validations=new Map();
  const cache=new Map();
  const memo=(key,make)=>{
    if(!cache.has(key))cache.set(key,make());
    return cache.get(key);
  };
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
  function cancelRead(){
    epoch++;
    for(const r of requests)r.abort();
    requests.clear();
    fetching=false;
  }
  const symbolButton=chart?.querySelector('#cp-b-sym');
  let follow=!!symbolButton;
  const chartMarket=()=>twinMarket(symbolButton?.dataset.market);
  function options(){
    if(!symbolButton)return marketOptions(market);
    const key=chartMarket();
    return '<option value="follow" '+(follow?'selected':'')+'>Chart · '+(key?assets[key][0]:'Unsupported')+'</option>'+
      '<optgroup label="Compare another market">'+marketOptions(follow?null:market)+'</optgroup>';
  }
  function changeMarket(key){
    market=key;selected=null;candidate=0;planned=false;
    if(tab===8)return openLive();
    if(tab===6){if(tool===5||needBars())openResearch();return;}
    if(tab<2)return;
    if(tab===4){if(!fetching)draw();return;}
    switchTab(tab);
  }
  const observer=symbolButton && new MutationObserver(()=>{
    if(!host.open)return;
    if(follow && chartMarket()!==market)changeMarket(chartMarket());
    else if(!follow){
      const picker=$('#market')||$('#idea');
      if(picker)picker.innerHTML=options();
    }
  });
  function reset(){
    endLive();if(!saved)audit.length=0;showGhost=false;limits=null;shock=.1;
    observer?.disconnect();chartSignal('off');cross={};events=[];basket={};setup='';reason='';result=null;
    if(!saved)memory={logs:[],trials:[],drills:[]};
    cancelRead();
    history.clear();hourly.clear();validations.clear();cache.clear();trades=[];total=0;
    selected=null;journal=false;fetching=false;problem='';missing=0;
    output.replaceChildren();tools.replaceChildren();
  }
  async function run(fn){
    if(fetching)return;
    const id=epoch;
    problem='';fetching=true;draw();
    try {await fn(id);}
    catch {if(id===epoch)problem='Could not read the requested data. Check your session and connection, then retry.'+(![0,1,4].includes(tab)&&hourly.has(market)?' The previous market snapshot is still shown.':'');}
    finally {if(id===epoch){fetching=false;draw();}}
  }
  const readJournal=()=>run(async id=>{
    cache.clear();trades=[];journal=false;history.clear();total=0;missing=0;
    const data=demo?fixture:await get('/api/trade-journal');
    if(id!==epoch)return;
    if(!Array.isArray(data.entries))throw Error();
    trades=normalise(data.entries);
    total=data.entries.length;journal=true;scenario=demo?0:4;
    if(saved)freeze();
  });
  const readHistory=()=>run(async id=>{
    const batch=new Map();
    const queue=trades.filter(t=>t.at%60===0).slice(-12).reverse();
    if(tab===6&&tool===3){
      const focus=trades.at(-1-pick);
      if(focus?.at%60===0&&!queue.includes(focus)){queue.pop();queue.unshift(focus);}
    }
    if(tab===6&&tool===2){
      const subset=trades.filter(t=>!setup||t.setup===setup);
      queue.splice(0,queue.length,...subset.slice(-20).filter(t=>t.at%60===0).slice(-6),...subset.slice(-80,-20).filter(t=>t.at%60===0).slice(-6));
    }
    const count=queue.length;
    let done=0;
    const progress=()=>{if(id===epoch && $('#read-status'))$('#read-status').textContent='Checking minute history · '+done+' of '+count;};
    progress();
    let failed=0;
    async function worker(){
      while(queue.length && id===epoch){
        const t=queue.shift();
        const end=Math.min(t.at+255*60,Math.floor(Date.now()/1000));
        try {
          const raw=demo?fixture.minutes[t.at]:(await get('/md/bars?sym='+t.key+'&tf=1m&from='+t.at+'&to='+end)).bars;
          if(id!==epoch)return;
          const bars=candles(raw,60);
          if(!bars.length)throw Error();
          batch.set(t,bars);
        } catch {if(id===epoch)failed++;}
        if(id===epoch){done++;progress();}
      }
    }
    await Promise.all([worker(),worker()]);
    if(id!==epoch)return;
    if(!batch.size && history.size){
      problem='Refresh failed. The previous minute replays are still shown.';
      return;
    }
    cache.delete('paired');
    history.clear();
    for(const [t,bars] of batch)history.set(t,bars);
    missing=failed;
    if(history.size)scenario=0;
  });
  const loadMarket=()=>run(async id=>{
    const k=market;
    const data=demo?fixture.hourly[k]:(await get('/md/bars?sym='+k+'&tf=1h&n=1800')).bars;
    if(id!==epoch)return;
    const b=candles(data,3600);
    if(b.length<80){problem='Fewer than 80 complete hourly bars are available. Select another market or retry.';hourly.delete(k);return;}
    delete cross[k];hourly.set(k,b);validations.clear();cache.clear();candidate=0;selected=null;
  });
  function parallelView(){
    const list=memo('paired',()=>parallel(trades,history,cost));
    const item=list[scenario], {recorded:a,alt:b,rows}=item;
    const changed=rows.filter(r=>Math.abs(r.value-r.base)>1e-8);
    const improved=changed.filter(r=>r.value>r.base).length;
    const difference=b.dd-a.dd;
    const headline=!changed.length?'No change on matched trades':item.delta>0&&difference>0?'Higher return, deeper drawdown':item.delta<0&&difference<0?'Lower return, smaller drawdown':item.delta>0?'Higher return on this sample':item.delta<0?'Lower return on this sample':'Same total, different path';
    const losses=lossReview(trades,history,cost);
    const replayable=trades.filter(t=>t.at%60===0).length;
    return `<div class="split"><article><div class="row"><h2>${item.name}</h2><small>${a.n} matched</small></div>
      ${!a.n?'<p>There are no eligible comparisons for this rule. Load minute candles for time-aligned trades or choose a filter below.</p>':`
      <div class="metrics">${card('Recorded',signed(a.total),'DD '+fmt(a.dd)+'R')}${card('Alternative',signed(b.total),'DD '+fmt(b.dd)+'R')}${card('Difference',signed(item.delta),'Matched sample',tone(item.delta))}</div>
      ${insight(headline,improved+' improved · '+(changed.length-improved)+' worsened · '+(rows.length-changed.length)+' unchanged. '+(Math.abs(difference)<.005?'Drawdown was unchanged.':'Drawdown changed by '+signed(difference)+'.'),difference>0?'caution':'')}
      ${legend('Recorded','Alternative')}${graph([{values:a.path},{values:b.path}])}
      <div class="ends"><span>Start</span><span>Trade sequence · ${a.n}</span></div>`}
      <button class="primary" data-action="history" ${replayable?'':'disabled'}>${history.size?'Refresh minute replays':'Load minute replays'}</button>
      ${note(replayable?'Minute replays cover the latest '+Math.min(12,replayable)+' of '+replayable+' minute-aligned entries. '+history.size+' histories loaded · '+missing+' unavailable.':'No trades opened on a full minute. Replay is unavailable because the entry candle may include prices before the trade. Journal filters still work.')}
    </article><article><h2>Alternate decisions</h2>${list.map((x,i)=>`<button class="choice" data-choice="${i}" aria-pressed="${i===scenario}"><span>${x.name}<small>${x.rows.length} matched</small></span><b class="${tone(x.delta)}">${x.rows.length?signed(x.delta):'—'}</b></button>`).join('')}</article></div>
    <details><summary>Trade autopsy · ${losses.length} matched losses</summary>
    ${losses.length?table(['UTC','Market','Actual','3R','Wait 15m','Breakeven'],losses.map(x=>[utc(x.at),assets[x.market]?.[0]||'Other',signed(x.actual),...x.tests.map(v=>signed(v))])):note('Load minute replays to compare recorded losses.')}
    ${note('Fixed size. Alternatives target 3R with the original stop. Breakeven moves after 1R. Missing paths show —. Losses alone cannot establish an edge.')}</details>
    ${rows.length?`<details><summary>Inspect matched trades · ${rows.length>100?'latest 100 of ':''}${rows.length}</summary>${table(['Entry UTC','Market','Recorded','Alternative','Exit rule','Change'],rows.slice(-100).reverse().map(r=>[utc(r.t.at),assets[r.t.key][0],signed(r.base),signed(r.value),r.reason,signed(r.value-r.base)]))}</details>`:''}
    ${note('R is the recorded entry-to-stop distance. Identical cost per taken trade. Price-only results exclude broker cash flows. Skipped trades score zero. Drawdown uses cumulative R in recorded close order, not intraday equity. Replays require continuous one-minute bars until exit or a four-hour cutoff. Stop first on ties, adverse opening gaps at open. Delayed entries retain the recorded stop and original position size. Breakeven applies from the next bar. Plan and revenge filters rely on journal labels and can reflect hindsight.')}`;
  }
  function dnaView(){
    const profile=memo('dna',()=>dna(trades,cost)), statsAll=stats(trades.map(t=>t.r-cost));
    const differences=profile.filter(x=>x.enough).sort((x,y)=>Math.abs(y.a.avg-y.b.avg)-Math.abs(x.a.avg-x.b.avg));
    const widest=differences[0],split=personalSplit(trades,cost);
    const minutes=trades.map(t=>(t.end-t.at)/60);
    return `<article><div class="metrics">${card('Avg. outcome',signed(statsAll.avg),'Per recorded trade')}${card('Win rate',fmt(statsAll.win,1)+'%',statsAll.n+' observations')}${card('Median duration',fmt(quant(minutes,.5),0)+' min','Entry to close')}</div>
    ${widest?insight('Largest observed split · '+widest.name,signed(widest.a.avg-widest.b.avg)+' per trade across '+widest.a.n+' matches versus '+widest.b.n+' others. Exploring many splits can exaggerate differences.'):insight('More observations needed','No condition has 10 trades on both sides. Raw group means are shown below.')}
    <h2>Personal edge · later check</h2>
    ${split?insight(split.winner.name,'Earlier difference '+signed(split.winner.a.avg-split.winner.b.avg)+' per trade. '+(split.later?.enough?'Later difference '+signed(split.later.a.avg-split.later.b.avg)+' across '+split.later.a.n+' matches and '+split.later.b.n+' others.':'Too few later matches.')):note('Need 60 dated trades and a positive earlier split with 10 examples on each side.')}
    ${note('Largest positive split selected on the first 65% and checked on the rest. Multiple comparisons and overlapping trades can distort results.')}
    <h2>Behaviour fingerprint</h2>${table(['Condition','Matches','Mean','Other trades','Mean','Difference'],profile.map(x=>[x.name,x.a.n,signed(x.a.avg),x.b.n,signed(x.b.avg),x.enough?signed(x.a.avg-x.b.avg):'Thin sample']))}
    ${note('Difference requires 10 observations on each side. This is descriptive, not a causal estimate. London uses 08:00–17:00 local time. Streaks count only exits before the next entry. Untagged plan records are excluded from the plan split.')}</article>`;
  }
  function guardianView(){
    const now=demo?trades.at(-1).end+3600:Date.now()/1000;
    const r=review(trades,cost,market,side,now,planned);
    const historyStats=memo('dna',()=>dna(trades,cost))[1];
    const age=Math.floor((now-trades.at(-1).end)/86400);
    return `<div class="split"><article><h2>Paper decision</h2><p>${utc(now)} UTC · ${isLondon(now)?'London hours':'Outside London hours'}</p>
      <label>Market <select id="idea">${options()}</select></label>
      <div class="switch"><button data-side="1" aria-pressed="${side===1}">Long</button><button data-side="-1" aria-pressed="${side===-1}">Short</button></div>
      <label><input type="checkbox" id="plan" ${planned?'checked':''}> I have a written plan for this idea</label>
      ${note('No order is created. Your answers stay in this window.')}</article>
      <article><h2>Decision review</h2>
      ${age>=1?insight('Journal may be stale','Last recorded exit was '+age+' day'+(age===1?'':'s')+' ago. Review any missing trades before using this summary.','caution'):''}${r.notes.map(n=>'<p class="warn">'+n+'</p>').join('')||'<p>No flagged conditions. This is not a trade recommendation.</p>'}
      <p>${r.cohort.n} earlier trades match market, direction and London session status.</p>
      ${r.cohort.n>=10?card('Matched vs all',signed(r.cohort.avg)+' / '+signed(r.past.avg),'Mean outcome'):'<small>Fewer than 10 matches. No estimate shown.</small>'}
      ${r.streak&&historyStats.enough?note('After two losses your historical mean was '+signed(historyStats.a.avg)+' versus '+signed(historyStats.b.avg)+' otherwise.'):''}</article></div>`;
  }

  function marketView(b){
    const stamp=utc(b.at(-1).time+3600);
    const info=note(assets[market][0]+' · '+b.length+' closed hourly bars · '+utc(b[0].time)+' through '+stamp+' UTC. '+(Date.now()/1000-b.at(-1).time>10800?'Historical or delayed data.':''));
    if(tab===5) {
      const ranked=memo('models-'+market,()=>evolution(b,modelCost));
      if(!ranked.length)return info+note('Insufficient history to compare models.');
      const item=ranked[candidate]||ranked[0];
      const cut=utc(b[Math.floor(b.length*.7)].time);
      const testNote=!item.test.n?'No later trades':item.test.n<20?'Limited later sample':item.train.avg>0&&item.test.avg<=0?'Training gain did not hold':item.test.avg>0&&item.stress.avg<=0?'Higher costs erased the test gain':item.test.avg>0?'Positive under both cost settings':'Negative or flat later result';
      const label=r=>r.family+' · '+r.look+' / '+r.hold;
      return info+`<div class="split"><article><h2>${label(item)}</h2><p>Parent rule · lookback / hold in hourly bars</p>
        <div class="metrics">${card('Training',signed(item.train.avg,'u'),item.train.n+' entries')}${card('Later test',signed(item.test.avg,'u'),item.test.n+' entries')}${card('Double costs',signed(item.stress.avg,'u'),'Later test')}</div>
        ${insight(testNote,'Means are per trade in prior range units. '+ranked.length+' of 36 candidates met the training minimum.',item.test.avg<=0?'caution':'')}
        ${item.test.n?legend('Test','Double costs')+graph([{values:item.test.path},{values:item.stress.path}],'u'):note('No test trades.')}
        ${note('Later test from '+cut+' UTC · '+fmt(item.test.dd)+'u close-to-close drawdown.')}
        ${table(['Prior move','Test trades','Mean'],[['Over 2 ranges',item.trend.n,signed(item.trend.avg,'u')],['Within 2 ranges',item.quiet.n,signed(item.quiet.avg,'u')]])}
        ${item.test.n>=20?note('Mean by test half: '+signed(item.early.avg,'u')+' then '+signed(item.late.avg,'u')+'. '+(item.late.avg<item.early.avg?'Later performance weakened.':'No decline in this split.')):note('Too few later trades to assess deterioration.')}</article>
        <article class="shortlist"><h2>Training rank</h2>${ranked.map((r,i)=>`<button data-model="${i}" aria-pressed="${item===r}" class="choice"><span>${label(r)}<small>${r.train.n} training trades</small></span><b>${signed(r.train.avg,'u')}</b></button>`).join('')}</article></div>
        ${note('36 candidates across four families. Minimum 15 training trades. Ranked by mean after costs on the first 70% only. The remaining 30% is reused when you explore candidates. One unit (u) is the mean prior candle range. Entry at next open, fixed holding period, no overlapping positions within a strategy. One missing hour is allowed in the lookback. Entry and holding windows require uninterrupted prices. This research is selection-biased and requires independent validation.')}`;
    }
    const missingHours=gaps(b,b.length-24,b.length-1);
    if(missingHours>1)return info+note('More than one hour is missing between the latest 24 bars. Select another market or wait for more closes.');
    const matches=memo('matches-'+market+'-'+horizon,()=>echoes(b,horizon));
    if(matches.length<3)return info+note('Fewer than three non-overlapping examples. Try another market.');
    const outcomes=matches.map(x=>x.outcome);
    const central=quant(outcomes,.5);
    const head=`<div class="metrics">${card('Matches',matches.length,'Non-overlapping')}${card('Median move',signed(central,'%'),horizon+' hours later',tone(central))}${card('Positive',outcomes.filter(x=>x>0).length+' / '+matches.length,'Historical count')}</div>`;
    const methods=note((missingHours?'Each 24-bar pattern spans one missing hour. ':'All patterns have continuous hourly coverage. ')+'Nearest available patterns by 6- and 23-bar movement, location in the range, volatility and UTC hour. Each match uses 24 observed bars and a continuous forward window. All matches finish before the present pattern begins. A nearest match can still be distant. Historical frequencies are not forecast probabilities.');
    if(tab===2) {
      const ref=selected===null?matches[0]:matches.find(x=>x.i===selected)||matches[0];
      const trace=i=>b.slice(i-23,i+1).map(x=>change(b[i-23].close,x.close));
      return info+`<div class="split"><article><h2>Pattern overlay</h2>${head}${legend('Latest 24 bars','Historical match')}${graph([{values:trace(b.length-1)},{values:trace(ref.i)}],'%')}
        ${insight(utc(ref.time)+' UTC · '+signed(ref.outcome,'%')+' after '+horizon+' hours','Before the comparison point, the latest 24 bars moved '+signed(trace(b.length-1).at(-1),'%')+' versus '+signed(trace(ref.i).at(-1),'%')+' in the selected pattern.')}
        ${note('The lines start at zero. A smaller distance indicates a closer pattern, not a higher chance of repeating.') }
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
      ${insight('Middle 80% at '+horizon+' hours',signed(bands.at(-1)[0],'%')+' to '+signed(bands.at(-1)[4],'%')+' · '+coverage)}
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
  let blindTime=null,tool=0, target=2, stopSize=1, basket={}, events=[], cross={}, pick=0, answer='', reason='', setup='', result=null;
  let memory={logs:[],trials:[],drills:[]},key='',saved=false,storeError=false,overlay=false;
  const personalTools=[1,2,3,5,8,11,12,14,17,18,19];
  const needBars=()=>tool!==15&&(!personalTools.includes(tool)||tool===11);
  const chartSignal=(kind,data)=>chart?.dispatchEvent(new CustomEvent('twin-view',{detail:{kind,data,market}}));
  const action=(k,label)=>'<button data-lab="'+k+'">'+label+'</button>';
  const select=(id,options,current)=>'<select id="'+id+'" aria-label="'+id+'">'+options.map(([v,label])=>'<option value="'+escapeText(v)+'" '+(String(v)===String(current)?'selected':'')+'>'+escapeText(label)+'</option>').join('')+'</select>';
  const panel=(name,body)=>'<article><h2>'+name+'</h2>'+body+'</article>';
  const metrics=(...cards)=>'<div class="metrics">'+cards.join('')+'</div>';
  const memoryInfo=()=>note(storeError?'Local storage unavailable. Session only.':saved?'Saved in this browser for this account. Clear on shared devices.':'Session only. Enable local history to track results across visits.')+
    (saved?action('clear','Erase local history'):key?action('save','Enable local history'):'');
  function persist(){
    if(!saved||!key)return;
    try{memory.forecasts=audit;localStorage.setItem(key,JSON.stringify(memory));}
    catch{saved=false;storeError=true;}
  }
  if(chart)Promise.resolve(window.CP_EARLY?.me).then(data=>{
    if(!data?.account?.u)return;
    key='twin.paper.v1:'+data.account.u;
    try{
      const m=JSON.parse(localStorage.getItem(key));
      if(m&&['logs','trials','drills'].every(k=>Array.isArray(m[k])&&m[k].length<=150&&m[k].every(x=>x&&typeof x==='object'))&&m.trials.every(h=>Number.isInteger(h.id)&&rules[h.id]&&finite(h.cost)&&finite(h.start))&&m.drills.every(x=>finite(x.value))){
        memory=m;saved=true;audit.splice(0,audit.length,...usableLog(m.forecasts));
      }
    }catch{storeError=true;}
  });
  function freeze(){
    const now=Math.floor(Date.now()/1000);
    if(!journal||memory.trials.some(x=>x.start>=now-604800))return;
    const h=hypothesis(trades,cost,now);
    if(h){memory.trials=[h,...memory.trials].slice(0,52);persist();}
  }
  const loadContext=()=>run(async id=>{
    const loaded={},queue=Object.keys(assets);
    let calendar=[];
    async function more(){
      while(queue.length&&id===epoch){
        const k=queue.shift();
        try{
          const b=candles(demo?fixture.hourly[k]:(await get('/md/bars?sym='+k+'&tf=1h&n=1800')).bars,3600);
          if(b.length>=80)loaded[k]=b;
        }catch{}
      }
    }
    await Promise.all([more(),more(),(async()=>{
      try{const cal=demo?[]:(await get('/cdata/macro/cache.json')).cal;
        calendar=cal.filter(x=>finite(x?.at)&&/^high$/i.test(x.impact)).map(x=>x.at).sort((a,b)=>a-b);
      }catch{}
    })()]);
    if(id!==epoch)return;
    cross=loaded;events=calendar;cache.clear();validations.clear();result=null;
    for(const [k,b] of Object.entries(loaded))hourly.set(k,b);
    if(!loaded[market]&&(tab===7||needBars()))problem='The selected market could not refresh. Any previous snapshot is labelled below.';
  });
  function openResearch(){
    if(fetching)cancelRead();
    tab=6;pick=0;blindTime=null;answer='';reason='';result=null;overlay=false;problem='';host.scrollTop=0;
    if(tool===14&&saved)freeze();
    if(needBars()&&market&&!hourly.has(market))return loadMarket();
    draw();
  }
  const nearContext=()=>note(Object.keys(cross).length+' of 8 markets · '+(events.length?events.length+' high-impact releases, '+utc(events[0])+' to '+utc(events.at(-1))+' UTC. Calendar coverage may be partial.':'No release calendar loaded. Event effects unknown.')+' FX moves are macro proxies, not economic releases.');
  const riskOptions=()=>select('direction',[[1,'Buy'],[-1,'Sell']],side)+select('target',Array.from({length:8},(_,i)=>[i+1,(i+1)+'R target']),target)+select('stopSize',[.75,1,1.5,2].map(x=>[x,x+'× range stop']),stopSize);
  function researchView(){
    const b=hourly.get(market),personal=personalTools.includes(tool);
    $('h1').textContent=researchNames[tool];
    $('.intro p').textContent=['Compare target and stop touches across similar sessions.','Replay alternative rules on the same decisions.','Compare recent results with your earlier baseline.','Review the evidence behind one trade.','Find prior sessions with similar structure and context.','Explore your historical results by entry time.','Stress a hypothetical basket against shared price history.','Compare taking, delaying and skipping an idea.','Review observable habits and their costs.','Select one training winner and challenge it on later bars.','Check evidence for a paper idea.','Make a decision before revealing the next bars.','Measure how much of your result came from a few trades.','Look for markets moving against each other.','Freeze one rule and measure only later journal decisions.','Compare a paper position with the risk you have left.','Find the cost that would erase the historical mean.','Measure how much your result relies on exceptional days.','Resample whole trading days to test losing sequences.','Replay your journal with a daily loss threshold.'][tool];
    tools.innerHTML=(needBars()?'<select id="market" aria-label="Market">'+options()+'</select>'+action('refresh','Refresh'):'')+
      ([0,7,10,11,16].includes(tool)?riskOptions():tool===3?select('target',Array.from({length:8},(_,i)=>[i+1,(i+1)+'R target']),target):'')+
      ([15,16].includes(tool)?shockSelect():'')+
      (personal||tool===10?action('journal',journal?'Refresh journal':'Read journal'):'')+
      (![4,6,13].includes(tool)?select('cost',[0,.025,.05,.1,.2].map(x=>[x,x+'R cost']),cost):'')+
      ([0,3,4,6,7,9,10,13].includes(tool)?action('context','Load markets + events'):'');
    if(fetching){
      for(const el of tools.children)el.disabled=true;
      output.innerHTML='<article><span id="read-status">Reading available history…</span> '+action('cancel','Cancel')+'</article>';return;
    }
    let html=problem?note(problem):'';
    if(needBars()&&!market){output.innerHTML=html+note('Unsupported chart. Select a market above.');return;}
    if(needBars()&&!b){output.innerHTML=html+note('Refresh to read closed hourly bars.');return;}
    if(b&&needBars())html+=note(assets[market][0]+' · '+b.length+' closed hourly bars through '+utc(b.at(-1).time+3600)+' UTC'+(Date.now()/1000-b.at(-1).time>10800?' · Historical or delayed':'')+'.');
    if(personal||tool===10)html+=note(journal?trades.length+' eligible of '+total+' recorded · Equal risk per trade · '+cost+'R assumed round-trip cost.':'Journal access is optional and read-only.');
    if(personal&&!trades.length&&tool!==11){output.innerHTML=html+note('Read a journal with completed trades, timestamps, entry, stop and exit to begin.');return;}
    if([0,3,4,6,7,9,10,13].includes(tool))html+=nearContext();
    output.innerHTML=html+(tool===15?dailyBudget():tool===16?fills(b):tool>=17?resilience():tool===11?academy(b):personal?journalView():marketResearch(b));
  }
  function researchAction(a){
    if(a==='forget'){limits=null;draw();return;}
    if(a==='cancel'){cancelRead();draw();return;}
    if(fetching)return;
    if(a==='context')return loadContext();
    if(a==='journal')return readJournal();
    if(a==='history')return readHistory();
    if(a==='refresh'){result=null;cross={};events=[];answer='';return loadMarket();}
    if(a==='save'){saved=true;storeError=false;persist();if(tool===14)freeze();}
    if(a==='clear'){
      if(!confirm('Delete Twin research history from this browser?'))return;
      try{localStorage.removeItem(key);}catch{storeError=true;}
      saved=false;audit.length=0;memory={trials:[],logs:[],drills:[]};
    }
    if(a==='freeze')freeze();
    if(a==='overlay')overlay=!overlay;
    if(a==='scan'){
      const id=epoch;
      fetching=true;draw();$('#read-status').textContent='Testing training rules…';
      setTimeout(()=>{
        if(id!==epoch)return;
        try{result=tournament(hourly.get(market),cost,events)||false;}
        finally{fetching=false;draw();}
      },60);
      return;
    }
    if(a==='log'||a==='skip'){
      const b=hourly.get(market),at=b.at(-1).time+3600;
      if(!memory.logs.some(l=>l.market===market&&l.at===at)&&Date.now()/1000-at<3600){
        const paths=echoes(b,7).map(m=>paperPath(b,m.i+1,6,side,contextAt(b,m.i).range*stopSize,target)).filter(Boolean);
        if(paths.length)memory.logs=[{market,at,side,target,stopSize,cost,unit:contextAt(b,b.length-1).range*stopSize,skip:a==='skip',chance:paths.filter(x=>x.reason==='Target').length/paths.length},...memory.logs].slice(0,150);
        else problem='No comparable delayed windows. Decision not logged.';
        persist();
      }
    }
    if(a==='next'){pick=0;answer='';reason='';}
    if(['enter','wait','pass'].includes(a)&&!answer){
      reason=$('#why').value.trim().slice(0,140);
      if(!reason){$('#why').focus();$('#why').placeholder='Add your reasoning first';return;}
      answer=a;
    }
    draw();
  }

  function journalView(){
    const base=expectancy(trades,cost);
    const overview=metrics(card('Trades',base.n),card('Net',signed(base.total)),card('Closed DD',fmt(base.dd)+'R'));
    const summary=rows=>table(['Group','Trades','Mean R','Net R'],rows.map(([name,set])=>{
      const r=expectancy(set,cost);
      return [name,r.n,signed(r.avg),r.n?signed(r.total):'—'];
    }));
    if(tool===1){
      const scenarios=parallel(trades,history,cost);
      const best=trades.filter(t=>t.aPlus);
      if(best.length)scenarios.push({name:'A+ tagged only',recorded:base,alt:stats(trades.map(t=>t.aPlus?t.r-cost:0))});
      return overview+panel('Alternative accounts',action('history','Load minute replays')+table(['Rule','Matched','Original','Paper','Paper DD'],scenarios.map(s=>[s.name,s.recorded.n,s.recorded.n?signed(s.recorded.total):'—',s.alt.n?signed(s.alt.total):'—',s.alt.n?fmt(s.alt.dd)+'R':'—']))+
        note('First four rules need minute history, up to 12 recent eligible entries. Missing paths excluded. Plan and revenge labels may reflect hindsight. A+ needs an explicit tag. Closed drawdown uses journal order.'));
    }
    if(tool===2){
      const choices=[...new Set(trades.map(t=>t.setup).filter(Boolean))];
      if(!choices.includes(setup))setup='';
      const subset=trades.filter(t=>!setup||t.setup===setup),xs=subset.map(t=>t.r-cost),r=decay(xs);
      const menu=select('setup',[['','All strategies'],...choices.map(v=>[v,v])],setup);
      if(!r)return menu+note(subset.length+' trades available. At least 40 needed for two windows.');
      const rolling=xs.slice(19).map((_,i)=>mean(xs.slice(i,i+20)));
      const prior=subset.slice(-80,-20),recent=subset.slice(-20);
      const adverse=set=>mean(set.map(t=>{
        const m=history.get(t)?.filter(x=>x.time>=t.at&&x.time+60<=t.end);
        return m?.length?Math.max(0,...m.map(x=>t.side*(t.entry-(t.side>0?x.low:x.high))/t.risk)):null;
      }).filter(finite));
      return menu+panel('20-trade rolling expectancy',graph([{values:rolling}])+insight(r.flag?'Deterioration warning':r.delta>0?'Recent improvement':'No clear deterioration',signed(r.delta)+' per trade · approximate two standard errors ±'+fmt(2*r.error)+'R.')+
        table(['Window','Mean','Win','London','Adverse¹'],[[prior,r.base],[recent,r.recent]].map(([set,s])=>[s.n,signed(s.avg),fmt(s.win,0)+'%',fmt(100*set.filter(t=>isLondon(t.at)).length/s.n,0)+'%',fmt(adverse(set))]))+
        note('Independent-trade approximation. Repeated checks, changing conditions and correlated trades can mislead. ¹ Mean adverse R over available minutes for up to six aligned trades per window.')+action('history','Inspect recent minutes'));
    }
    if(tool===3){
      const rows=trades.slice().reverse(),t=rows[pick]||rows[0],bars=history.get(t)||[];
      const attempts=[0,15].map(delay=>replay(t,bars,{target,delay,cost}));
      const variants=[.75,1,1.5].map(factor=>{
        const test={...t,stop:t.entry-t.side*factor*t.risk,risk:t.risk*factor};
        const run=replay(test,bars,{target,cost});
        return [factor+'× initial stop',run?run.reason:'—',run?signed(run.value):'—'];
      });
      const held=bars.filter(x=>x.time>=t.at&&x.time+60<=t.end);
      const prior=cross[t.key]?.filter(x=>x.time+3600<=t.at).slice(-24)||[];
      const regime=prior.length===24&&t.at-prior.at(-1).time<=7200?contextAt(prior,23):null;
      const pre=bars.find(x=>x.time===t.at),last=held.at(-1);
      return select('trade',rows.map((v,i)=>[i,utc(v.at)+' · '+assets[v.key][0]+' · '+signed(v.r-cost)]),pick)+
        panel('Decision evidence',table(['Check','Observation'],[
          ['Plan',t.plan||'Unrecorded'],['Outcome',signed(t.r-cost)],['Direction',pre&&last?(t.side*(last.close-pre.open)>0?'Favourable during sample':'Adverse or flat'):'No minute sample'],
          ['Market at entry',regime?(regime.trend===t.side?'6h trend aligned':'Countertrend or flat'):'Unknown'],
          ['Stop distance',fmt(t.risk,5)],['Overlapping trades',trades.filter(x=>x.at<t.at&&x.end>t.at).length],
          ['Event within 1h',!events.length||t.at<events[0]||t.at>events.at(-1)?'Unknown':eventNear(events,t.at)?'Yes':'None listed'],
          ['Original stop · '+target+'R',attempts[0]?signed(attempts[0].value):'Unavailable'],['15m delay',attempts[1]?signed(attempts[1].value):'Unavailable']
        ])+table(['Equal risk test','Exit','Net'],variants)+action('history','Read recent minutes')+note('Up to 12 minute-aligned entries including the selected trade where available. Delayed results in original risk units. A loss alone cannot establish a mistake or prove a news effect.'));
    }
    if(tool===5){
      const map=Array.from({length:24},(_,h)=>expectancy(trades.filter(t=>t.key===market&&hour(t.at)===h),cost));
      const shades=map.map(r=>r.n<5?'#97a1af':r.n<15||Math.abs(r.avg)<.1?'#e9be78':r.avg>0?'#61d6b3':'#fa847b');
      if(chart&&follow&&market)chartSignal('map',shades);
      return '<select aria-label="Market" id="market">'+options()+'</select>'+panel('Entry hour · UTC','<div class="heat">'+map.map((r,h)=>'<div style="border-color:'+shades[h]+'">'+h+'h · '+r.n+'<br>'+signed(r.avg)+'</div>').join('')+'</div>'+
        note('Grey under 5 trades. Amber under 15 or within ±0.10R. Green positive, red negative. Historical mean after cost. Chart shading follows the active market on intraday charts.'));
    }
    if(tool===8){
      const ctx=context(trades,cost),rows=[['Tagged revenge',t=>t.revenge],['Plan broken',t=>t.plan==='no'],['After two losses',t=>ctx.get(t).losses>=2],['6th+ trade today',t=>ctx.get(t).count>=6],['Moved stop tag',t=>t.moved],['Early exit tag',t=>t.early]];
      const past=new Map();let i=0,prev=null;
      for(const t of [...trades].sort((a,b)=>a.at-b.at)){
        while(i<trades.length&&trades[i].end<t.at)prev=trades[i++];
        if(prev)past.set(t,prev);
      }
      const sized=(t,p)=>p?.key===t.key&&p.lots&&t.lots&&t.risk*t.lots>p.risk*p.lots;
      rows.push(['Re-entry < 5m',t=>past.has(t)&&t.at-past.get(t).end<300],['Size up after loss',t=>sized(t,past.get(t))&&past.get(t).r<cost],['Size up after win',t=>sized(t,past.get(t))&&past.get(t).r>cost]);
      const wins=new Map(),sessions=new Map();
      let streak=0,j=0,opened=0,lastOpen=0;
      for(const t of [...trades].sort((a,b)=>a.at-b.at)){
        while(j<trades.length&&trades[j].end<t.at)streak=trades[j++].r>cost?streak+1:0;
        if(!opened||t.at-lastOpen>7200)opened=t.at;
        lastOpen=t.at;wins.set(t,streak);sessions.set(t,t.at-opened);
      }
      rows.push(['Size up after 3 wins',t=>wins.get(t)>=3&&sized(t,past.get(t))],['4h+ active session',t=>sessions.get(t)>=14400]);
      return overview+summary(rows.map(([n,f])=>[n,trades.filter(f)]))+note('Overlapping groups. Sessions restart after a two-hour gap between entries. Size proxy uses lots × stop distance on the same instrument. Unrecorded behaviour cannot be inferred. No psychological diagnosis.');
    }
    if(tool===12){
      const sorted=trades.map(t=>t.r-cost).filter(x=>x>0).sort((a,b)=>b-a);
      return overview+panel('Remove the largest winners',table(['Removed','Remaining net','Change'],[1,3,5,10].filter(n=>n<=sorted.length).map(n=>{
        const v=sum(sorted.slice(0,n));return [n,signed(base.total-v),signed(-v)];
      })))+summary(['Sun','Mon','Tue','Wed','Thu','Fri','Sat'].map((n,i)=>[n,trades.filter(t=>new Date(t.at*1000).getUTCDay()===i)]));
    }
    const idea=hypothesis(trades,cost,Date.now()/1000);
    return panel('One frozen experiment per week',note('Compare four UTC exclusion windows. Require 5 trades inside and 10 outside. A saved study checks for a new candidate on journal refresh, at most once per 7 days. No background service.')+
      (idea?insight(rules[idea.id].name,'Discovery only · '+signed(idea.gain)+' across '+idea.n+' exclusions.'):note('No eligible negative window.'))+
      (idea&&!memory.trials.some(x=>x.start>Date.now()/1000-604800)?action('freeze','Freeze for next 60 trades'):'')+memoryInfo())+
      memory.trials.filter(h=>h&&Number.isInteger(h.id)&&rules[h.id]&&finite(h.cost)&&finite(h.start)&&h.start>0&&h.start<Date.now()/1000+1).map(h=>{
        const v=evaluateRule(trades,h);
        return panel(rules[h.id].name+' · '+v.result,note('Frozen '+utc(h.start)+' UTC · '+fmt(h.cost)+'R cost · '+v.base.n+'/60 future closes · '+v.n+' excluded')+metrics(card('Actual',signed(v.base.total)),card('Rule',signed(v.test.total)),card('Difference',signed(v.delta)))+graph([v.base,v.test].map(s=>({values:s.path}))));
      }).join('')+note('At 60 trades, at least 10 exclusions and a difference beyond two approximate standard errors are required. Overlapping studies and edited journals can bias results.');
  }
  function academy(b){
    const losses=trades.filter(t=>t.key===market&&t.r<cost);
    const options=[];
    for(let i=24;i+6<b.length;i+=7)if(continuous(b,i,i+6)&&gaps(b,i-23,i)<=1&&contextAt(b,i).range>0)options.push(i);
    if(!options.length)return note('No complete exercise windows.');
    const priority=options.filter(i=>losses.some(t=>block(t.at)===block(b[i].time+3600)));
    const attempted=new Set(memory.drills.map(x=>x.ref));
    const cases=[...new Set([...priority,...options])].sort((a,c)=>Number(attempted.has(market+'-'+b[a].time))-Number(attempted.has(market+'-'+b[c].time)));
    const i=(answer&&blindTime?cases.find(x=>b[x].time===blindTime):null)??cases[pick%cases.length],window=b.slice(i-23,i+1),unit=rangeMean(window)*stopSize;
    const drills=memory.drills.filter(x=>x&&finite(x.value)),level=Math.min(3,1+Math.floor(drills.length/5));
    blindTime=b[i].time;
    const shown=window.slice(-[0,24,16,10][level]);
    let html=panel('Blind case '+(options.indexOf(i)+1)+' · Level '+level,note((priority.includes(i)?'Matches a prior losing time block. ':'Historical exercise. ')+'Next 6 hours hidden · '+(side===1?'Long':'Short')+' · '+target+'R target.')+
      graph([{values:shown.map(x=>change(shown[0].close,x.close))}],'%'));
    if(!answer)return html+'<input id="why" maxlength="140" placeholder="What do you see?" aria-label="Reason for decision">'+action('enter','Enter')+action('wait','Wait 1h')+action('pass','Skip')+memoryInfo();
    const values=[0,3].map(m=>net(paperPath(b,i,6,side,unit,target,m),cost)).concat(0);
    const value=values[['enter','wait','pass'].indexOf(answer)];
    const ref=market+'-'+b[i].time;
    if(!drills.some(x=>x.ref===ref)){memory.drills=[{ref,value,answer,reason},...drills].slice(0,100);persist();}
    return html+panel('Outcome · '+utc(b[i].time+3600),note(escapeText(answer)+' · '+escapeText(reason))+graph([{values:b.slice(i,i+7).map(x=>change(b[i].close,x.close))}],'%')+
      metrics(...values.map((v,j)=>card(['Enter','Wait','Skip'][j],signed(v))))+action('next','Next exercise')+
      note('First attempt per case · '+memory.drills.length+' completed · latest 5 mean '+signed(mean(memory.drills.slice(0,5).map(x=>x.value)))+' · previous 5 '+signed(mean(memory.drills.slice(5,10).map(x=>x.value))))+memoryInfo());
  }

  function pathsFor(b,ms,mode=0){
    return ms.map(m=>paperPath(b,m.i,6,side,contextAt(b,m.i).range*stopSize,target,mode)).filter(Boolean);
  }
  function ledger(b){
    const entries=memory.logs.filter(l=>l&&l.market===market&&finite(l.at)&&finite(l.stopSize)&&finite(l.cost)&&finite(l.target)&&finite(l.chance));
    const scored=[];
    for(const l of entries){
      const record=settleDecision(b,l);
      if(record)scored.push(record);
    }
    const last=b.at(-1).time+3600,ready=Date.now()/1000-last<3600;
    const skips=scored.filter(x=>x.skip);
    return panel('Forward record',note('Freeze one scenario per hour per market. Skip the open hour, then score six full hours. Forward forecasts also skip the first hour of each match. Refresh this market later to settle. Missing history stays unscored.')+
      (entries.some(x=>x.at===last)?note('Already logged this hour.'):ready?action('log','Log paper entry')+action('skip','Log skip'):note('A fresh closed bar is required to log a scenario.'))+
      metrics(card('Scored',scored.length+'/'+entries.length),card('Brier error',fmt(mean(scored.map(x=>(x.prob-Number(x.hit))**2))),'Lower is better'),card('Skip impact',skips.length?signed(-sum(skips.map(x=>x.v))):'—',skips.length+' skips'))+memoryInfo());
  }
  function multiView(){
    const keys=Object.keys(cross);
    if(keys.length<2)return note('Load markets + events to compare closed hours across instruments.');
    if(tool===6){
      const legs=keys.filter(k=>basket[k]);
      const inputs='<div class="legs">'+keys.map(k=>'<label>'+assets[k][0]+select('leg-'+k,[-2,-1,-.5,0,.5,1,2].map(v=>[v,v===0?'Flat':(v<0?'Short ':'Long ')+Math.abs(v)+'×']),basket[k]||0)+'</label>').join('')+'</div>';
      const series=aligned(legs.map(k=>cross[k]));
      if(!legs.length||series.length<24)return inputs+note('Choose signed exposure as multiples of hypothetical equity. At least 24 shared hourly returns required.');
      const weighted=series.map(s=>sum(s.values.map((v,i)=>v*basket[legs[i]])));
      const pairs=[];
      legs.forEach((k,i)=>legs.slice(i+1).forEach((l,j)=>pairs.push([assets[k][0],assets[l][0],fmt(correlation(series.map(s=>s.values[i]*basket[k]),series.map(s=>s.values[i+j+1]*basket[l])))])));
      const usd=sum(legs.map(k=>basket[k]*(k==='usdjpy'?1:['nas100','spx500'].includes(k)?0:-1)));
      const upcoming=events.filter(t=>t>Date.now()/1000&&t<=Date.now()/1000+86400);
      const eventRows=weighted.filter((_,i)=>eventNear(events,series[i].t));
      return inputs+panel('Shared exposure',metrics(card('Gross',fmt(sum(legs.map(k=>Math.abs(basket[k]))))+'×'),card('USD proxy',fmt(usd)+'×'),card('Hourly σ',fmt(volatility(weighted))+'%'))+
        note(series.length+' common hours through '+utc(series.at(-1).t+3600)+' UTC · USD proxy excludes indices. Constant notional scenario only.')+
        note('Next 24h · '+(upcoming.length?upcoming.slice(0,4).map(utc).join(', ')+' UTC · high-impact releases across currencies':'No upcoming releases in available data.'))+table(['Stress','Equity change'],[['Worst shared hour',signed(Math.min(...weighted),'%')],['Worst near event',eventRows.length?signed(Math.min(...eventRows),'%'):'Unknown'],['All legs adverse 1%',signed(-sum(legs.map(k=>Math.abs(basket[k]))),'%')]])+
        table(['Leg','Leg','Signed correlation'],pairs));
    }
    const ref=cross[market];
    if(!ref)return note('Load this market first.');
    const rows=[];
    for(const k of keys.filter(k=>k!==market)){
      const s=aligned([ref,cross[k]]);
      if(s.length<65||s.at(-1).t!==ref.at(-1).time)continue;
      const corr=correlation(s.slice(-61,-1).map(x=>x.values[0]),s.slice(-61,-1).map(x=>x.values[1]));
      if(!finite(corr))continue;
      const conflict=(v,r)=>Math.abs(r)>=.25&&v[0]*v[1]*r<0;
      const prior=[];
      for(let i=60;i+6<s.length-1;i++){
        const w=s.slice(i-60,i),r=correlation(w.map(x=>x.values[0]),w.map(x=>x.values[1]));
        if(conflict(s[i].values,r)&&s[i+6].t-s[i].t===21600){
          prior.push(100*(s.slice(i+1,i+7).reduce((p,x)=>p*(1+x.values[0]/100),1)-1));i+=6;
        }
      }
      rows.push([assets[k][0],fmt(corr),signed(s.at(-1).values[1],'%'),conflict(s.at(-1).values,corr)?'Diverged':Math.abs(corr)<.25?'Weak link':'Aligned',prior.length?signed(mean(prior),'%')+' · '+prior.length:'—']);
    }
    return panel('Other markets',note('Compare the latest shared hour with each preceding 60-return correlation. A divergence reverses the usual sign when |r| ≥ 0.25. Last column shows mean subsequent 6h return of '+assets[market][0]+' after past divergences and sample count.')+
      table(['Peer','r','Peer move','Signal','Next 6h'],rows)+note('Missing or asynchronous peers excluded. Correlation is descriptive and may change.'));
  }
  function marketResearch(b){
    if(tool===6||tool===13)return multiView();
    if(tool===9){
      const intro=action('scan','Run strategy tournament')+note('70% discovery, 30% later check. EMA direction pairs including 90/200, breakouts, sweeps, completed 4h trend and 24-bar VWAP where volume exists. Sessions, event avoidance where covered, four stops, 1–8R targets and optional breakeven. One position at a time. Up to 12h. Stress = 2× cost + 0.02R.');
      if(!result)return intro+(result===false?note('No qualifying candidates. Need 400 bars and 15 training trades per candidate.'):'');
      const {winner:v,check:r}=result;
      return intro+panel(result.name+' · '+result.filter,note(v.stop+'× range stop · '+v.target+'R · '+(v.be?'Breakeven after 1R':'Fixed stop')+' · '+result.count+' eligible of '+result.attempts+' configurations · '+(result.volume?'Volume present':'VWAP unavailable'))+
        table(['Period','Trades','Net','DD'],[['Training',v.n,signed(v.train),'—'],['Later',r.base.n,signed(r.base.total),fmt(r.base.dd)],['Later stress',r.stress.n,signed(r.stress.total),fmt(r.stress.dd)]])+
        graph([r.base,r.stress].map(s=>({values:s.path})))+
        insight(r.base.n<20?'Insufficient later trades':r.stress.avg<=0?'Failed stress check':'Positive under stress','No automated orders. Confirm on fresh observations before using any rule.')+note('Later data from '+utc(b[result.cut].time)+' UTC. Ranked on stressed training net minus closed drawdown. Repeated scans reuse the holdout. No automatic promotion. Small late samples are inconclusive.'));
    }
    const ctx=contextAt(b,b.length-1),at=b.at(-1).time+3600;
    if(!(ctx.range>0)||gaps(b,b.length-24,b.length-1)>1)return note('Need 24 recent bars with no more than one missing hour.');
    const matches=memo('oracle-'+market,()=>echoes(b,6).filter(m=>contextAt(b,m.i).range>0));
    if(!matches.length)return note('No comparable windows with complete outcomes.');
    const paths=pathsFor(b,matches),hits=paths.filter(p=>p.reason==='Target'),loss=paths.filter(p=>p.reason==='Stop');
    const assumptions=note('Entry at the next hourly open. Risk = '+stopSize+'× mean 24-bar range. Stop wins ambiguous candles. Costs in R. Similar windows can be sparse and do not guarantee outcomes.');
    if(tool===0){
      const series=fan(matches),levels=[4,2,0].map(k=>({values:series.map(row=>row[k])}));
      const anchor=b.at(-1).close;
      const n=paths.length,rate=hits.length/n,z=1.96,den=1+z*z/n;
      const mid=(rate+z*z/(2*n))/den,width=z*Math.sqrt(rate*(1-rate)/n+z*z/(4*n*n))/den;
      if(overlay&&follow)chartSignal('oracle',{at,anchor,levels});
      return panel('Six-hour outcomes',metrics(card('Target first',fmt(100*hits.length/paths.length,0)+'%',hits.length+' of '+paths.length),card('Stop first',loss.length),card('Timed out',paths.length-hits.length-loss.length))+
        graph(levels,'%')+note('90th · median · 10th percentile, 6h. Approximate 95% target interval '+fmt((mid-width)*100,0)+'–'+fmt((mid+width)*100,0)+'%. Selected matches may be dependent.')+
        (chart&&follow?action('overlay',overlay?'Hide chart paths':'Show paths on chart'):'')+
        note('Average time to target '+fmt(mean(hits.map(x=>x.hours)),1)+'h · stop '+fmt(mean(loss.map(x=>x.hours)),1)+'h. Directional scenario ends on stop, target or timeout. Recheck after each hourly close.')+
        note('Reference prices at last close · stop '+fmt(anchor-side*ctx.range*stopSize,5)+' · target '+fmt(anchor+side*ctx.range*stopSize*target,5)+'.')+assumptions)+ledger(b);
    }
    if(tool===4){
      const peer=market==='eurusd'?'usdjpy':'eurusd';
      const together=cross[peer]?aligned([b,cross[peer]]):[];
      const byTime=new Map(together.map((x,i)=>[x.t,i]));
      function features(i){
        const c=contextAt(b,i),j=byTime.get(b[i].time),s=j>=24?together.slice(j-23,j+1):[];
        const time=b[i].time+3600;
        return [c.sweep,c.breakout,c.trend,s.length?correlation(s.map(x=>x.values[0]),s.map(x=>x.values[1])):null,s.length?dir(sum(s.map(x=>x.values[1]))):null,time>=events[0]&&time<=events.at(-1)?Number(eventNear(events,time)):null];
      }
      const ref=features(b.length-1);
      const ranked=matches.map(m=>({...m,score:m.distance+sum(features(m.i).map((v,j)=>finite(v)&&finite(ref[j])?Math.abs(v-ref[j])*.4:0))})).sort((a,b)=>a.score-b.score);
      const best=ranked[0];
      const shape=i=>b.slice(i-23,i+1).map(x=>change(b[i-23].close,x.close));
      return panel('Closest shape · '+utc(best.time),graph([{values:shape(b.length-1)},{values:shape(best.i)}],'%')+legend('Current','Closest prior')+
        note('Ranks Echo matches by sweep, breakout, momentum, volatility, time, '+assets[peer][0]+' trend and correlation, and event proximity when covered. Missing factors omitted. Lower distance is closer.')+
        table(['Prior close','Distance','Next 6h'],ranked.slice(0,8).map(m=>[utc(m.time),fmt(m.score),signed(m.outcome,'%')])));
    }
    if(tool===7){
      const rows=['Enter','Confirm +0.25R','Retrace −0.25R','Wait one hour'].map((name,j)=>{
        const ps=pathsFor(b,matches,j),s=stats(ps.map(x=>net(x,cost)));
        return [name,ps.filter(p=>p.reason!=='Skipped').length,signed(s.avg),signed(Math.min(...ps.map(p=>net(p,cost))))];
      });
      const news=matches.filter(m=>m.time>=events[0]&&m.time+3600<=events.at(-1)&&events.some(t=>t>=m.time&&t<m.time+3600));
      const newsRows=news.length?table(['Release in next hour','Decisions','Mean R'],[0,4].map(mode=>{
        const ps=pathsFor(b,news,mode);
        return [mode?'After release · wait 2h':'Enter before release',ps.length,signed(mean(ps.map(p=>net(p,cost))))];
      })):note('No matched windows with a known high-impact release in the next hour. Post-news comparison unavailable.');
      return newsRows+panel('Same '+paths.length+' decisions',table(['Rule','Filled','Mean','Worst'],[...rows,['Skip',0,'0R','0R']])+note('Wait uses the second open. Confirmation and retracement use the next open after a qualifying close. Unfilled ideas count as zero.')+assumptions)+ledger(b);
    }
    const cohort=trades.filter(t=>t.key===market&&t.side===side&&block(t.at)===block(at));
    const peer=market==='eurusd'?'gbpusd':'eurusd';
    const fx=cross[peer]?.filter(x=>x.time+3600<=at).slice(-7)||[];
    const proxy=fx.length===7&&fx.at(-1).time+3600===at&&continuous(fx,0,6)?dir(fx[6].close-fx[0].close)*(market==='usdjpy'?-1:1)===side:null;
    const rows=[['FX proxy · '+assets[peer][0],proxy],['Structure',ctx.trend===side],['Entry location',side*(b.at(-1).close-mean(b.slice(-24).map(x=>x.close)))<=ctx.range],['Positive sample mean',paths.length>=10?mean(paths.map(x=>net(x,cost)))>0:null],['Sweep confirmation',ctx.sweep===side],['Event clear ±1h',at>events[0]&&at<events.at(-1)?!eventNear(events,at):null],['Gross basket ≤ 1×',Object.values(basket).some(Boolean)?sum(Object.values(basket).map(Math.abs))<=1:null],['Personal mean positive',cohort.length>=10?expectancy(cohort,cost).avg>0:null]];
    const available=rows.filter(r=>r[1]!=null),score=Math.round(100*available.filter(r=>r[1]).length/available.length);
    return panel('Evidence checklist · '+score+'/100',note(available.length+' of '+rows.length+' inputs. Equal weights on observed checks. This score is not a win probability.')+table(['Check','Result'],rows.map(([k,v])=>[k,v==null?'Unknown':v?'Pass':'Miss']))+assumptions);
  }

  let limits=null,shock=.1,ddLimit=5,brake=2;
  const budget=()=>limits&&paperBudget({...limits,shock,friction:cost});
  const usd=x=>x.toLocaleString('en-US',{style:'currency',currency:'USD'});
  const riskJump=(n,text)=>'<button class="jump" data-route="'+n+'">'+text+' ↗</button>';
  const shockSelect=()=>select('shock',[0,.025,.05,.1,.15,.25,.5,1].map(x=>[x,'Extra friction '+x+'R']),shock);
  function dailyBudget(){
    const r=budget();
    const fields=[['limit','Daily loss limit'],['loss','Loss used today'],['reserved','Open risk reserved'],['cap','Per-trade cap'],['unit','Loss per unit at stop'],['step','Size increment']];
    return panel('Your paper limits · USD',note('Enter losses as positive amounts. Reserve existing risk including costs. Enter the cash loss for one unit or lot at your stop, before fees. No broker data is read.')+
      '<form id="budget"><div class="budgetFields">'+fields.map(([id,label])=>'<label>'+label+'<input required type="number" inputmode="decimal" name="'+id+'" min="'+(['reserved','loss'].includes(id)?0:id==='step'?.000001:.01)+'" max="1000000000" step="'+(id==='step'?.000001:.01)+'" placeholder="'+(id==='step'?'e.g. 0.01':'USD')+'" value="'+(limits?.[id]??'')+'"></label>').join('')+'</div><button type="submit" class="primary">Check budget</button></form>'+
      (limits?action('forget','Clear inputs'):'')+note('Session only. Inputs stay fixed across market changes. Recalculate loss per unit when your market or stop changes.'))+
      (r?panel(r.steps?'Within entered limits':'No room for one size increment',metrics(card('Remaining',usd(r.remaining)),card('Paper size',fmt(r.size,6).replace(/\.?0+$/,'')),card('At risk',usd(r.charged)))+
      note('After this scenario '+usd(r.free)+' remains. Uses '+fmt(cost+shock,3)+'R in costs and stress, rounding loss per increment up to cents. Gaps can exceed this estimate.')+riskJump(16,'Test fill costs')):limits?note('Check the input values. The size increment must have a positive cash risk.'):'');
  }
  function fills(b){
    const ms=memo('oracle-'+market,()=>echoes(b,6).filter(m=>contextAt(b,m.i).range>0));
    const paths=pathsFor(b,[...ms].sort((a,b)=>a.time-b.time)),r=executionStress(paths,cost,shock);
    if(!r||gaps(b,b.length-24,b.length-1)>1)return note('No comparable six-hour windows. Try another market.');
    const unit=contextAt(b,b.length-1).range*stopSize;
    const extra=[...new Set([0,.05,.1,.2,.3,.5,shock])].sort((a,b)=>a-b);
    return panel('What worse fills would cost',metrics(card('Base mean',signed(r.base.avg)),card('Stressed',signed(r.stress.avg)),card('Wins lost',r.flipped+' / '+paths.length))+
      insight(r.base.avg<=0?'No positive sample mean':r.stress.avg<=0?'Added costs erase the sample edge':'Sample mean remains positive',
        'Additional cost to reach zero mean · '+fmt(Math.max(0,r.base.avg),3)+'R. Your extra '+shock+'R equals '+fmt(unit*shock,5)+' in price at the current range stop.')+
      table(['Extra cost','Mean R','Positive','Closed DD'],extra.map(d=>{
        const x=executionStress(paths,cost,d).stress;
        return [d+'R',signed(x.avg),fmt(x.win,0)+'%',fmt(x.dd)+'R'];
      }))+note('Same historical outcomes at each cost. Models an extra round-trip debit, without changing which orders fill. Drawdown follows historical close order. Sample selection can bias results.')+riskJump(15,'Check loss budget'));
  }
  function resilience(){
    const days=dayGroups(trades,cost),base=expectancy(trades,cost);
    if(tool===17){
      const ranked=days.filter(d=>d.total>0).sort((a,b)=>b.total-a.total);
      let removed=0,needed=0;
      while(needed<ranked.length&&base.total-removed>1e-9)removed+=ranked[needed++].total;
      return panel('Remove the strongest days',metrics(card('Trading days',days.length),card('Journal',signed(base.total)),card('Excluding best',ranked.length?signed(base.total-ranked[0].total):'—'))+
        insight(base.total>0?needed+' winning '+(needed===1?'day':'days')+' carry the net gain':'No net gain in this sample','Days are grouped by UTC close. Multiple trades on the same day are removed together.')+
        table(['Best day','Net','Trades','Without day'],ranked.slice(0,8).map(d=>[utc(d.day*86400).slice(0,10),signed(d.total),d.values.length,signed(base.total-d.total)]))+
        note('Removing winners is a sensitivity test. A concentrated result can also be normal for trend strategies.')+riskJump(18,'Stress the sequence'));
    }
    if(tool===18){
      const s=memo('risk-paths-'+ddLimit+'-'+cost,()=>sessionStress(days,ddLimit));
      const picker=select('ddLimit',[2,3,5,8,10,15,20].map(x=>[x,x+'R drawdown threshold']),ddLimit);
      if(!s)return picker+note('At least five different close dates required. Currently '+days.length+'.');
      return picker+panel('1,000 simulated paths',metrics(card('Hit '+ddLimit+'R DD',fmt(s.breaches/10,1)+'%'),card('Ended down',fmt(s.negative/10,1)+'%'),card('90th pct DD',fmt(s.dd)+'R'))+
        graph(s.paths)+note('90th, median and 10th percentile cumulative R across 20 simulated trading days. The percentile lines are not individual paths.')+
        note('Resamples '+days.length+' UTC days with replacement. Preserves within-day trades but loses trends across days. Equal risk, closed drawdown only. Historical stress frequencies are not forecasts.')+
        (days.length<30?note('Fewer than 30 days. Treat these figures as exploratory.'):'')+riskJump(19,'Test a daily pause'));
    }
    const v=brakeReplay(trades,cost,brake);
    const skipped=new Set(v.skipped);
    const lost=v.skipped.filter(t=>t.r>cost),avoided=v.skipped.filter(t=>t.r<cost);
    return select('brake',[.5,1,1.5,2,2.5,3,4,5].map(x=>[x,'Pause at −'+x+'R']),brake)+
      panel('Stop entering after a loss limit',metrics(card('Skipped',v.skipped.length),card('Net change',signed(v.all.diff)),card('DD change',signed(v.all.alt.dd-v.all.base.dd)))+
      graph([{values:base.path},{values:stats(trades.map(t=>skipped.has(t)?0:t.r-cost)).path}])+legend('Original','Pause rule')+
      table(['Window','Original','Rule','Change'],[['All',v.all],['Earlier',v.early],['Later',v.late]].map(([n,x])=>[n,x.base.n?signed(x.base.total):'—',x.base.n?signed(x.alt.total):'—',x.base.n?signed(x.diff):'—']))+
      note('Avoided '+fmt(-expectancy(avoided,cost).total)+'R of losses and missed '+fmt(expectancy(lost,cost).total)+'R of wins. Later entries from '+utc(v.cut).slice(0,10)+'. Trades crossing that split only count in All.')+
      note('Pauses new entries after closed net reaches the threshold. Existing trades remain open. Resets at UTC midnight. Repeated tuning reuses history. No actual trades are blocked.'));
  }

  frame.onsubmit=e=>{
    e.preventDefault();
    if(e.target.id!=='budget'||tab!==6||tool!==15)return;
    limits=Object.fromEntries([...new FormData(e.target)].map(([k,v])=>[k,Number(v)]));
    draw();$('#output article:last-of-type')?.scrollIntoView({block:'nearest'});
  };
  const audit=[];
  let showGhost=false,paintKey='';
  function clearGhost(){
    if(paintKey)chartSignal('off');
    paintKey='';
  }
  let liveTimer,liveData=null,liveRun=0,liveControllers=[],liveH=15,liveCalc=null;
  const related={xau:'xag',xag:'xau',nas100:'spx500',spx500:'nas100',eurusd:'gbpusd',gbpusd:'eurusd',audusd:'eurusd',usdjpy:'eurusd'};
  function endLive(){
    clearGhost();
    clearInterval(liveTimer);liveRun++;
    for(const c of liveControllers)c.abort();
    liveControllers=[];liveData=null;liveCalc=null;
    liveTimer=null;
  }
  const liteIcon=path=>'<svg class="mark" aria-hidden="true" viewBox="0 0 24 24"><path d="'+path+'"/></svg>';
  const foldIcon={
    paperPlan:liteIcon('M4 19V5m0 14h16M8 14l4-5 3 3 5-7m-5 0h5v5'),
    evidence:liteIcon('M3 12h4l3-8 4 16 3-8h4'),
    scorebook:liteIcon('M3 11a9 9 0 1 1 2 7M3 5v6h6m3-4v5l3 2'),
    sources:liteIcon('M7 3h13v15a3 3 0 0 1-3 3H6a3 3 0 0 1-3-3V8h4v10m4-10h5m-5 4h5m-5 4h3')
  };
  function openLive(){
    if(fetching)cancelRead();
    endLive();follow=!!chart;market=demo?'xau':chartMarket();tab=8;
    chartSignal('off');host.scrollTop=0;
    $('#research').value='home';
    shadow.querySelectorAll('nav button').forEach(btn=>btn.setAttribute('aria-pressed',String(btn.dataset.route==='now')));
    frame.classList.remove('overview');frame.classList.add('unified');
    output.setAttribute('aria-live','off');
    $('h1').textContent=market?assets[market][0]:'Select a market';
    $('.intro p').textContent=demo?'Historical replay':'Checking quote…';
    tools.innerHTML=market?select('liveH',[5,15,30,60].map(v=>[v,'Next '+v+' min']),liveH):'';
    if(!market){output.innerHTML=note('Choose a supported chart market to see the summary.');return;}
    $('#liveH').setAttribute('aria-label','Outlook horizon');
    output.innerHTML=`
      <section id="brief"></section>
      <details class="fold" id="paperPlan"><summary>Test a trade</summary>
        <div class="planOptions"><label>Direction ${select('liveSide',[[1,'Buy'],[-1,'Sell']],side)}</label>
        <label>Cost per trade ${select('liveCost',[0,.025,.05,.1,.2].map(x=>[x,x+'R']),cost)}</label></div>
        <div class="budgetFields"><label>Stop price<input type="number" step="any" min="0" id="liveStop" placeholder="Stop"></label><label>Target price<input type="number" step="any" min="0" id="liveTarget" placeholder="Target"></label></div>
        <p class="note">Your stop limits the loss you plan for. Your target is where you hope to take profit. 1R means the amount you risk.</p><div id="planVerdict"></div><div id="livePlan"></div><div id="decision"></div><details id="matrixFold"><summary>Try other prices</summary><div id="gridStudy"></div></details>
      </details>
      <details class="fold" id="evidence"><summary>Why Twin thinks this</summary>
        <div id="routePath"></div><div id="outlook"></div><div id="lens"></div><div id="activity"></div><div id="study"></div>
      </details>
      <details class="fold" id="scorebook"><summary>Past forecasts <span id="scoreBadge"></span></summary>
        <div id="tracking"></div>
      </details>
      <details class="fold" id="sources"><summary>Prices, news and your trades</summary>
        <div id="tape"></div>${demo?'':'<button data-now="reload">Refresh data</button>'}<div id="contextNow"></div>
      </details>`;
    for(const fold of output.querySelectorAll('details.fold,#matrixFold')){
      if(foldIcon[fold.id])fold.firstElementChild.insertAdjacentHTML('afterbegin',foldIcon[fold.id]);
      fold.addEventListener('toggle',()=>{
        if(!fold.isConnected||!liveData||!host.open||tab!==8)return;
        if(!fold.open)for(const node of fold.querySelectorAll('div[id]')){
          if(node._last!==undefined){node.replaceChildren();delete node._last;}
        }
        renderLive();
      });
    }
    $('#liveSide').setAttribute('aria-label','Paper trade direction');
    $('#liveCost').setAttribute('aria-label','Extra cost per trade');
    liveData={market,peer:related[market],rows:[],peerRows:[],next:0,calNext:0,cal:null,src:'',busy:false};
    if(demo){
      const tape=fixture.tape;
      const rows=tape.xau.bars,mid=rows.at(-1).close,t=rows.at(-1).time+60;
      Object.assign(liveData,{rows,peerRows:tape.xag.bars,src:'OANDA historical',cal:false,
        replayQuote:{k:'xau',t,b:mid-.12,a:mid+.12,ok:true,connected:true,dec:3}});
      $('#liveStop').value=fmt(mid-2,3);$('#liveTarget').value=fmt(mid+3,3);
      renderLive();return;
    }
    liveTimer=setInterval(pulse,1000);
    pulse();
  }
  async function requestNow(url){
    const c=new AbortController();liveControllers.push(c);
    const timer=setTimeout(()=>c.abort(),9000);
    try{
      const r=await fetch(url,{credentials:'same-origin',cache:'no-store',signal:c.signal});
      return r.ok?await r.json():null;
    }catch{return null;}
    finally{clearTimeout(timer);liveControllers=liveControllers.filter(x=>x!==c);}
  }
  async function extendHistory(){
    const d=liveData,run=liveRun;
    if(!d||d.extending||d.busy||!d.rows.length||demo)return;
    d.extending=true;
    let t=d.rows[0].time;
    const chunks=[],relatedChunks=[];
    for(let i=0;i<4&&run===liveRun;i++){
      const start=t-3*86400;
      const read=k=>requestNow('/md/bars?sym='+k+'&tf=1m&from='+start+'&to='+(t-1));
      const [x,y]=await Promise.all([read(d.market),read(d.peer)]);
      if(run!==liveRun)return;
      if(Array.isArray(x?.bars))chunks.push(...x.bars);
      if(Array.isArray(y?.bars))relatedChunks.push(...y.bars);
      t=start;
    }
    if(run!==liveRun)return;
    const n=d.rows.length;
    d.rows=candles(chunks.concat(d.rows),60).slice(-23000);
    d.peerRows=candles(relatedChunks.concat(d.peerRows),60).slice(-23000);
    d.extending=false;d.expanded=d.rows.length>n;d.noMore=!d.expanded;
    liveCalc=null;renderLive();
  }
  function pulse(){
    if(tab!==8||!liveData||document.hidden||!host.open)return;
    const d=liveData,run=liveRun,now=Date.now()/1000;
    const q=chart.readTwinQuote?.();
    if(!q?.replay&&!d.busy&&now>=d.next){
      d.busy=true;
      const count=!d.rows.length||now-d.rows.at(-1).time>3600?5000:90;
      const bars=k=>requestNow('/md/bars?sym='+k+'&tf=1m&n='+count);
      Promise.all([bars(d.market),bars(d.peer)]).then(([x,y])=>{
        if(run!==liveRun)return;
        d.busy=false;
        const t=Date.now()/1000;
        d.next=x?.bars?Math.floor(t/60)*60+63:t+20;
        d.failed=!Array.isArray(x?.bars);
        if(!d.failed){
          d.rows=candles(d.rows.concat(x.bars),60).slice(-23000);
          d.src=typeof x.src==='string'?x.src.slice(0,36):'Chart feed';
          if(t-(d.rows.at(-1)?.time||0)>125)d.next=t+45;
        }
        d.peerRows=Array.isArray(y?.bars)?candles(d.peerRows.concat(y.bars),60).slice(-23000):[];
        liveCalc=null;renderLive();
      });
    }
    // Owner preview. One request per eligible close, even when both studies coincide.
    const stamp=Math.floor(now/300)*300-60;
    const utcTime=new Date(stamp*1000);
    const scheduled=timedStudies[d.market]?.[0]===(stamp%86400)/60+1;
    const nasdaq=d.market==='nas100'&&liveH===60&&(!d.lastObserved||stamp-d.lastObserved>=3600);
    if(q?.ownerStudy&&q.connected&&!q.replay&&d.market===q.k&&(scheduled||nasdaq)&&
       now-stamp>=63&&now-stamp<120&&utcTime.getUTCHours()<20&&![0,6].includes(utcTime.getUTCDay())&&
       d.pressureAt!==stamp){
      d.pressureAt=stamp;
      requestNow(scheduled?'/api/twin-pressure?study=clock':'/api/twin-pressure').then(result=>{
        if(run!==liveRun||result?.time!==stamp||d.pressureAt!==stamp)return;
        d.pressure=result;renderLive();
      });
    }
    const venueAt=Math.floor(now/60)*60-60;
    if(q?.ownerStudy&&q.connected&&!q.replay&&q.k===d.market&&['xau','xag','nas100'].includes(d.market)&&
       d.venueAt!==venueAt&&now>=venueAt+63){
      d.venueAt=venueAt;
      requestNow('/api/twin-pressure?study=venue&market='+d.market).then(data=>{
        if(run!==liveRun||venueAt!==d.venueAt)return;
        d.venue=data?.time===venueAt&&data.ratios?.length===3&&data.ratios.every(finite)&&
          data.path?.length===16&&data.path.every(finite)?data:null;
        renderLive();
      });
    }
    if(!q?.replay&&!d.crossBusy&&now>=(d.crossNext||0)){
      d.crossBusy=true;
      const keys=['xau','xag','spx500','eurusd'].filter(k=>k!==d.market&&k!==d.peer);
      Promise.all(keys.map(k=>requestNow('/md/bars?sym='+k+'&tf=1m&n=90'))).then(data=>{
        if(run!==liveRun)return;
        d.crossBusy=false;d.crossNext=Math.floor(Date.now()/60000)*60+65;
        d.crossRows=keys.map((k,i)=>[k,candles(data[i]?.bars||[],60)]);
        renderLive();
      });
    }
    if(!q?.replay&&now>=d.calNext){
      d.calNext=now+300;
      requestNow('/cdata/macro/cache.json').then(x=>{
        if(run!==liveRun)return;
        d.cal=Array.isArray(x?.cal)?x.cal.filter(e=>finite(e?.at)&&/^high$/i.test(e.impact)&&typeof e.title==='string').sort((a,b)=>a.at-b.at):false;
        renderLive();
      });
    }
    renderLive();
  }
  function renderLive(){
    const d=liveData;
    if(tab!==8||!d||!host.open)return;
    const q=demo?d.replayQuote:chart.readTwinQuote?.(),now=demo?q.t:Date.now()/1000,s=quoteState(q,now);
    const tape=$('#tape'),out=$('#outlook'),plan=$('#livePlan'),ctx=$('#contextNow');
    const set=(node,text)=>{
      if(node._last===text)return;
      const opened=node.querySelector('details[open]');
      node.innerHTML=text;node._last=text;
      if(opened&&node.querySelector('details'))node.querySelector('details').open=true;
    };
    d.gridInputs=null;
    const evidenceOpen=$('#evidence').open,planOpen=$('#paperPlan').open;
    const matrixOpen=planOpen&&$('#matrixFold').open;
    const sourceOpen=$('#sources').open;
    const brief=$('#brief');
    const book=()=>forecastStats(audit,market,liveH);
    function displayRecord(stats){
      const assessed=stats.bins.filter(x=>x.n);
      const title=x=>['Up','Sideways','Down'][x]||'—';
      const badge=$('#scoreBadge');
      badge.textContent=demo?'Replay':stats.n+' checked · '+stats.pending+' waiting';
      if(!$('#scorebook').open)return;
      set($('#tracking'),demo?note('Demo forecasts are not recorded.'):
        note('Twin saves a forecast every five minutes while this view is open and prices are up to date. Missing prices don’t count.')+
        metrics(card('Twin score',fmt(stats.score,3)),card('Usual pattern',fmt(stats.base,3)),card('Gaps',stats.gaps))+
        note('Lower scores are better. Separate periods checked: '+stats.independent+'. After 20, Twin says to wait if its forecasts don’t beat the usual pattern.')+
        (assessed.length?table(['Average estimate','Correct','Forecasts'],assessed.map(b=>[pct(b.confidence,1),pct(b.hits,b.n),b.n]))+
         note('Compare the chance Twin gave its top pick with how often it was right. Ties don’t count.'):'')+
        (stats.rows.length?stats.rows.map(x=>'<div class="record"><b>'+utc(x.at).slice(5,16)+' UTC · '+escapeText(x.verdict||'Forecast')+'</b><span>'+
          outcomeShares(x.p.map(v=>Math.round(v*1000))).map((p,i)=>title(i)+' '+p).join(' · ')+'</span><span>'+escapeText(x.reason||'')+'</span><strong>'+
          (x.status==='scored'?title(x.actual)+' · '+px(x.close)+' · error '+fmt(x.score,3):x.status==='gap'?'Missing prices':'Due '+utc(x.until).slice(11,16)+' UTC')+'</strong></div>').join(''):
          note('Your first forecast will appear at the next five-minute mark.'))+
        note((saved?'Stored for this account in this browser. ':storeError?'Storage unavailable. Session only. ':'Session only. ')+
          'Last 400 forecasts across markets. Scoring resumes when this chart has the closing prices.')+
        (key&&!saved?'<button data-now="saveAudit">Keep Twin history on this device</button>':'')+
        (audit.length?'<button data-now="eraseAudit">Clear forecasts</button>':''));
    }
    const paused=(title,reason)=>{
      $('#scorebook').hidden=demo||!q||q.k!==d.market||q.replay;
      if(!$('#scorebook').hidden)displayRecord(book());
      set(brief,'<div class="summaryBody quiet"><h2>'+title+'</h2><p>'+reason+'</p></div>');
      $('#paperPlan').hidden=true;
      $('#evidence').hidden=!out.textContent&&!evidenceOpen;
    };
    const hideStudies=()=>{set($('#routePath'),'');set($('#activity'),'');set($('#lens'),'');set($('#gridStudy'),'');clearGhost();};
    if(!q||q.k!==d.market||q.replay){
      hideStudies();
      set(tape,note(q?.replay?'Replay active. Live data and outlook suspended.':'Waiting for active chart.'));
      [out,plan,ctx,$('#decision'),$('#study')].forEach(el=>set(el,''));
      $('.intro p').textContent=q?.replay?'Replay':'Waiting for data';
      paused('Outlook paused',q?.replay?'Exit replay to resume live checks.':'Waiting for a quote for this chart.');return;
    }
    const digits=Math.min(8,Math.max(2,q.dec||3));
    const px=x=>fmt(x,digits),pct=(v,n)=>fmt(100*v/n,0)+'%';
    const last=d.rows.at(-1);
    $('#scorebook').hidden=demo;
    if(!demo&&last&&audit.some(x=>x.status==='pending'&&x.market===market&&x.until<=last.time+60&&x.until<=now)){
      auditWindows(audit,market,null,s.mid,now,d.rows);
      if(saved)persist();
    }
    const fresh=s.status==='Live'&&q.connected;
    const state=demo?'Historical replay':fresh?'Live':s.status==='Live'?'Stream disconnected':s.status;
    $('.intro p').textContent=state+(fresh?' · '+px(s.mid):'');
    const observed=demo?utc(q.t)+' UTC · assumed 0.24 spread':finite(s.age)?utc(q.t)+' UTC · '+(s.age<60?Math.max(0,Math.floor(s.age))+'s':Math.floor(s.age/60)+'m')+' ago':'Waiting for a timestamp';
    if(sourceOpen)set(tape,'<article class="nowQuote"><div class="row"><b class="'+(fresh?'up':'down')+'">'+state+'</b><small>'+observed+'</small></div>'+
      (fresh?metrics(card('Bid',px(q.b)),card('Ask',px(q.a)),card('Spread',px(s.spread))):note('Live price and odds paused. A recent, available two-sided quote is required.'))+
      note((d.src?escapeText(d.src)+' · ':'')+(last?d.rows.length+' minutes · '+utc(d.rows[0].time)+' to '+utc(last.time+60)+' UTC.':d.busy?'Reading minute bars…':'Minute history unavailable.'))+
      (!demo&&last&&!d.expanded?'<button data-now="history" '+(d.extending||d.busy?'disabled':'')+'>'+(d.extending?'Reading earlier bars…':d.noMore?'No older data · retry':'Study 12 earlier days')+'</button>':'')+'</article>');
    const releases=d.cal?d.cal.filter(e=>e.at>=now-900&&e.at<=now+86400):[];

    const near=releases.some(e=>e.at<=now+liveH*60);
    const news=sourceOpen&&(d.cal===null?'Checking release calendar…':!d.cal?'Calendar unavailable. Sign-in or a data refresh may be needed.':
      !releases.length?'No high-impact releases listed in this window. Coverage may be incomplete.':
      releases.slice(0,4).map(e=>utc(e.at).slice(11)+' UTC · '+escapeText(String(e.country||'').slice(0,12))+' '+escapeText(e.title.slice(0,96))+' · '+(e.at>=now?'in '+Math.ceil((e.at-now)/60)+'m':'released '+Math.floor((now-e.at)/60)+'m ago')).join('<br>'));
    const cohort=sourceOpen&&trades.filter(t=>t.key===market&&t.side===side);
    const room=budget();
    const personalKey=[side,cost,block(now),trades.length].join('/');
    if(journal&&(d.personalKey!==personalKey||d.personalTrades!==trades)){
      d.personalKey=personalKey;d.personalTrades=trades;
      d.personal=journalPattern(trades,market,side,now,cost);
    }
    const personal=journal?d.personal:null;
    const journalText=personal?personal.n+' '+(side===1?'long':'short')+' trades in this market during '+bandName(block(now))+' UTC. '+
      (personal.n>=10?'Mean '+signed(personal.avg)+' · removing best three '+signed(personal.trim)+'.':'Need 10 for a comparison.')+
      (personal.count>=5?' Most frequent setup: '+escapeText(personal.setup)+' · '+personal.count+' trades · '+signed(personal.setupMean)+'.':''):
      'Compare with your past trades in this direction and at this time of day. Your trades don’t change the forecast.';
    if(sourceOpen)set(ctx,panel('Your past trades',note(journalText)+(demo?'':'<button data-now="journal">'+(d.reading?'Loading…':journal?'Refresh journal':'Use my journal')+'</button>')+(d.readError?note('Could not load your journal. Try again.'):''))
      +panel('High-impact calendar · all currencies',note(news))+
      panel('Your risk context',note((room?'Manual budget remaining '+usd(room.remaining)+'. ':'No manual budget entered. ')+(journal?cohort.length+' same-side journal trades · mean '+signed(expectancy(cohort,cost).avg)+'.':'Journal not loaded.'))+
        '<button data-route="15">Budget</button> <button data-route="home">Journal &amp; overview</button>')+
      note('Journal outcomes, simulated paths, personal limits and trading behaviour do not vote on market direction.'));
    const pause=message=>{hideStudies();set($('#decision'),'');set($('#study'),'');set(out,'');set(plan,'');paused('Outlook paused',message);};
    if(!fresh)return pause('Waiting for a fresh price.');
    if(!last||d.failed||now-last.time>125||q.t<last.time+60-2)return pause('Waiting for the live price and chart to catch up.');
    if(!liveCalc||liveCalc.h!==liveH)liveCalc={h:liveH,data:priceOutlook(d.rows,liveH,[d.peerRows])};
    const a=liveCalc.data;
    if(!a)return pause('Twin needs an hour of prices with no gaps.');
    const n=a.matches.length;
    if(!liveCalc.study)liveCalc.study=regimeStudy(d.rows,a);
    const v=liveCalc.study;
    if(!liveCalc.checks){
      const current=liveCalc,work=outlookChecks(d.rows,a.h,[d.peerRows],24);
      current.checks=[];current.checking=true;
      const step=()=>{
        if(current!==liveCalc||tab!==8||!host.open)return;
        if(document.hidden){setTimeout(step,1000);return;}
        const item=work.next();
        if(item.done){current.checking=false;renderLive();return;}
        current.checks.push(item.value);
        setTimeout(step,16);
      };
      setTimeout(step,16);
    }
    const checks=liveCalc.checks;
    const unique=checks.filter(x=>!x.tie),loss=mean(checks.map(x=>x.score)),refLoss=mean(checks.map(x=>x.ref));
    const confidence=liveCalc.checking?'Checking prior windows':checks.length<12?'Too few earlier checks':loss>=refLoss?'No better than the usual pattern':'Better than the usual pattern in this check';
    const study=evidenceOpen&&panel('How far price moved',metrics(card('15m range',px(v.atr),'Average per minute'),card('Percentile',finite(v.pct)?fmt(v.pct,0)+'%':'—',v.n+' blocks'),card('Pace',finite(v.ratio)?fmt(v.ratio)+'×':'—','vs prior 45m'))+
      note('These are the highest and lowest prices reached over the next '+liveH+' minutes in similar periods, adjusted for how much price moves today.')+
      table(['From midpoint','Median','90th percentile'],[['High reached',px(s.mid+v.upper[0]),px(s.mid+v.upper[1])],['Low reached',px(s.mid-v.lower[0]),px(s.mid-v.lower[1])]]));
    const validation=evidenceOpen&&panel('Past forecast results',insight(confidence,checks.length+' prior tests · each uses only data available at its start.')+
      (checks.length?note('Top outcome correct '+unique.filter(t=>t.correct).length+'/'+unique.length+' excluding ties. Middle 80% range contained '+checks.filter(t=>t.inside).length+'/'+checks.length+' closes. Forecast error '+fmt(loss,3)+' vs '+fmt(refLoss,3)+' for the usual market pattern. Lower is better. These examples have been used before.'):''));

    const peer=a.peerMoves[0],base=assets[d.peer][0];
    const facts=evidenceOpen&&panel('Recent prices',metrics(...[5,15,60].map(m=>card(m+'m move',signed(change(d.rows.at(-1-m).close,s.mid),'%'))))+
      note('Past hour '+px(a.lo)+' – '+px(a.hi)+' · '+(a.vwap?'volume-weighted close '+px(a.vwap):'volume unavailable')+'<br>'+base+' 15m '+(finite(peer)?signed(peer,'%'):'unavailable')+' · '+(a.sweep===1?'Low swept':a.sweep===-1?'High swept':'No sweep on last minute')));
    const lock=near?'Major news just came out or is due soon.':n<20?'Only '+n+' separate windows. At least 20 required.':
      Math.abs(s.mid-last.close)>a.unit?'Quote moved more than one average minute range. Waiting for a new close.':
      s.spread>a.unit?'Spread exceeds the average minute range.':'';
    if(lock){hideStudies();set($('#decision'),'');set($('#study'),'');set(out,evidenceOpen?facts+(n>=20?study:''):'');set(plan,'');paused('Outlook paused',lock);return;}
    const band=a.band*a.unit,levels=a.levels.map(v=>s.mid+v*a.unit);
    const names=['Up','Sideways','Down'],shares=outcomeShares(a.counts);
    const order=a.counts.map((v,i)=>({v,i})).sort((u,v)=>v.v-u.v);
    const lead=order[0].v===order[1].v?'No single leading outcome':names[order[0].i]+' most frequent';
    const lens=liveCalc.lens??=marketLens(d.rows,a);
    const record=book();
    const route=routeStudy(a,lens,s.mid);
    if(liveCalc.peerKey!==d.crossRows||!liveCalc.peers){
      liveCalc.peerKey=d.crossRows;
      liveCalc.peers=[[d.peer,d.peerRows],...(d.crossRows||[])].map(([k,bars])=>[k,peerCheck(d.rows,bars)]);
    }
    const peers=liveCalc.peers;
    const votes=peers.map(([,p])=>p?.aligned).filter(Boolean);
    const crossStudy=evidenceOpen&&panel('Other markets',table(['Market','15 min','Correlation'],peers.map(([k,p])=>[assets[k][0],p?signed(p.move,'%'):'—',p?fmt(p.rho):'—']))+
      note('A number near 1 means prices moved together over the past hour. Near −1 means they moved in opposite directions. We use EUR/USD for the dollar. We don’t have matching bond prices.'));
    const liquidity=evidenceOpen&&panel('Which price did it reach first?',route?table(['Outcome','Past moves'],[
      ['High '+px(route.high),pct(route.counts[0],n)],['Low '+px(route.low),pct(route.counts[1],n)],
      ['Both in one minute',pct(route.counts[2],n)],['Neither',pct(route.counts[3],n)]])+
      note('Compared the '+route.highType+' and '+route.lowType+' on '+n+' matched paths. A touch is not evidence of resting orders.'):note('Price is outside the observed levels. Wait for a new range.'));
    const stamp=[market,a.at,a.h,s.mid,n].join('/');
    if(!showGhost)clearGhost();
    else if(paintKey!==stamp){
      chartSignal('ghost',{at:a.at,mid:s.mid,unit:a.unit,paths:lens.paths,levels:lens.levels});
      paintKey=stamp;
    }
    if(evidenceOpen){
    const map=lens.levels.map(z=>[z.above?'High':'Low',px(z.price),z.count]);
    const profile=panel('Market DNA · '+lens.regime,
      metrics(card('Efficiency',fmt(lens.efficiency*100,0)+'%','15m net / path'),card('Last range',finite(lens.shock)?fmt(lens.shock,1)+'×':'—','vs prior 59m'),card('Volatility',finite(v.pct)?fmt(v.pct,0)+'%':'—','15m percentile'))+
      (lens.shock>=3?insight('Range shock','Last completed minute spanned at least three times the preceding average.'):'')+
      '<h3>Prices tested more than once</h3>'+(map.length?table(['Pivot','Price','Touches'],map):note('No price held twice in the past hour.'))+
      note('Local highs and lows at least four minutes apart within 0.2 average ranges. These are price patterns. Twin can’t see actual orders at those prices.'));
    const ghost=panel('Three past examples · '+liveH+'m',
      graph([1,0,2].map(i=>({ink:['#19a695','#dfb465','#93a2bb'][i],values:[0,...lens.paths[i].map(b=>b.close)]})),'×')+
      note('These lines show three past examples. Gold finished in the middle, green higher and grey lower.')+
      (chart&&!demo?'<button data-now="ghost" aria-pressed="'+showGhost+'">'+(showGhost?'Hide chart overlay':'Show on chart')+'</button>'+note('Use 1m candles and leave space to the right. Gold outlines replay the middle example. Dashed paths may extend beyond the visible chart.'):''));
    set(out,panel('Next '+liveH+' minutes · '+lead,
      '<div class="odds">'+a.counts.map((v,i)=>'<meter aria-label="'+names[i]+'" min="0" max="'+n+'" value="'+v+'"></meter>').join('')+'</div>'+
      metrics(...a.counts.map((v,i)=>card(names[i],shares[i],v+' of '+n+' · base '+pct(a.baseline[i],1),i===0?'up':i===2?'down':'')))+
      note('8 in 10 moves ended between '+px(levels[0])+' and '+px(levels[2])+'. Sideways means ending between '+px(s.mid-band)+' and '+px(s.mid+band)+'.')+
      table(['10th percentile','Median','90th percentile'],[levels.map(px)])+
      note(confidence+'. Historical frequencies from '+n+' non-overlapping matches. '+(!d.cal?.length?'Calendar unverified. ':'')+'Rounded estimates, not calibrated forecasts.')+
      '<details><summary>How Twin compares prices</summary>'+note('Twin looks for similar price moves, trading activity, time of day and related markets. It compares where each move ended, even if price took a different path along the way. These percentages describe history. They can’t guarantee the next move.')+'</details>') );
    set($('#study'),liquidity+crossStudy+facts+study+validation);
    set($('#lens'),ghost+profile);
    }
    const test=firstTouch(a,s.mid,s.spread,side,$('#liveStop').valueAsNumber,$('#liveTarget').valueAsNumber);
    const recent=d.rows.slice(-15),hi=Math.max(...recent.map(x=>x.high)),lo=Math.min(...recent.map(x=>x.low));
    const edge=side===1?hi:lo,clearance=(edge-s.mid)*side;
    const tapeData=(q.samples||[]).filter(x=>x.t>=now-60&&x.t<=now+2);
    const typical=quant(tapeData.map(x=>x.spread),.5);
    const activity=quoteActivity(tapeData);
    const signs=a.momentum.map(v=>side*v>0?'With':side*v<0?'Against':'Flat');
    const warnings=[];
    if(liveCalc.checking||checks.length<12||loss>=refLoss)warnings.push(confidence+'.');
    if(v.pct>=90)warnings.push('Price is moving faster than in 9 out of 10 past periods.');
    if(test&&test.risk<(side===1?v.lower[0]:v.upper[0]))warnings.push('The stop is inside the usual price swing.');
    if(signs.filter(x=>x==='Against').length>=2)warnings.push('At least two time periods point the other way.');
    if(tapeData.length>=10&&typical>0&&s.spread>typical*1.5)warnings.push('Spread exceeds 1.5× its 60-second median.');
    if(a.sweep===-side)warnings.push('Last minute swept liquidity against this idea.');
    if(!d.cal||!d.cal.length)warnings.push('News calendar unavailable.');
    if(test&&clearance>0&&clearance<test.reward)warnings.push('Your target is outside the last 15 minutes’ range.');
    if(test&&s.spread/test.risk>.1)warnings.push('The buy/sell gap takes up more than 10% of the distance to your stop.');
    const rows=test?compareDecisions(a,s.mid,s.spread,side,$('#liveStop').valueAsNumber,$('#liveTarget').valueAsNumber,cost):null;
    const stopReview=test?stopStudy(a,s.mid,s.spread,side,$('#liveStop').valueAsNumber,$('#liveTarget').valueAsNumber):null;
    if(rows)rows.push(pullbackEntry(a,s.mid,s.spread,side,$('#liveStop').valueAsNumber,$('#liveTarget').valueAsNumber,cost));
    const assessment='When to enter · practice';
    const sample=rows&&rows[0].mean>0&&rows[0].withoutBest<=0?'Immediate entry loses its positive mean without its best outcome.':'';
    if(sample)warnings.push(sample);
    const gridKey=[s.mid,s.spread,side,cost].join('/');
    if(matrixOpen&&liveCalc.gridKey!==gridKey){
      liveCalc.gridKey=gridKey;liveCalc.grid=entryGrid(a,s.mid,s.spread,side,cost);
    }
    const grid=matrixOpen?liveCalc.grid:null;
    if(grid)d.gridInputs={grid,digits};
    const optimize=matrixOpen&&panel('Try different stops and targets',
      grid?(grid.best.avg<=0?insight('No positive average','None of these immediate entries beat skipping on the earlier matches.'):grid.check[0].mean<=0?insight('Earlier lead faded','The leading immediate entry did not beat skipping on later matches.'):'')+note('Earlier '+grid.cut+' matches · immediate entry mean R. Rows use stop distance in average minute ranges. Columns use target in R.')+
        '<div class="twin-matrix"><b>Stop</b><b>1R</b><b>1.5R</b><b>2R</b>'+[1,1.5,2].map(w=>'<b>'+w+'×</b>'+[1,1.5,2].map(r=>{
          const cell=grid.candidates.find(x=>x.width===w&&x.multiple===r);
          return cell?'<button data-now="grid" data-width="'+w+'" data-reward="'+r+'" class="'+(cell.avg>0?'pos':'neg')+(grid.best===cell&&grid.best.avg>0?' pick':'')+'" aria-label="Test stop '+w+' ranges and target '+r+'R">'+signed(cell.avg,'')+'</button>':'<span>—</span>';
        }).join('')).join('')+'</div>'+
        note('Tap a cell to fill the paper levels. Highest earlier mean · '+grid.best.width+'× stop / '+grid.best.multiple+'R target. Later '+grid.n+' matches at those levels')+
        table(['Enter now','Confirm','Skip'],[[signed(grid.check[0].mean),signed(grid.check[1].mean),'0R']])+
        note('Both sets were matched to current conditions. This exploratory split is subject to selection bias. Includes spread and chosen extra cost.'):
      note('Requires 30 separate matches and valid levels after spread.'));
    const decision=planOpen&&test&&panel(assessment,
      (rows?table(['Entry','Trades','Average','Worst'],[...rows.map((r,i)=>[['Now','After a move','Better price'][i],r.n+'/'+n,signed(r.mean),signed(r.worst)]),['Skip','0','0R','0R']])+
        note('A better price means a minute ends '+(side===1?'below ':'above ')+px(s.mid-side*.5*a.unit)+'. '+stopReview.recovery+' of '+stopReview.clearStops+' trades that hit your stop went on to reach your target. This excludes trades that hit both in the same minute.')+
        note('Twin waits for a minute to end '+(side===1?'above ':'below ')+px(s.mid+side*.5*a.unit)+' before either level is touched. It then uses that price. Trade size, stop, target and the buy/sell gap stay fixed, with '+cost+'R in costs. Open trades end when time runs out. A missed entry counts as zero.'):
        note('Enter both prices to compare entering now, waiting for confirmation or skipping.'))+
      (warnings.length?'<ul class="watch">'+warnings.map(x=>'<li>'+x+'</li>').join('')+'</ul>':note('No flags in the available checks. This does not establish safety.'))+
      table(['5m','15m','60m'],[signs])+
      note('15m high '+px(hi)+' · low '+px(lo)+' · Spread median '+(tapeData.length>=10?px(typical):'collecting')+' across '+tapeData.length+' recent quotes. '+(room?'Paper risk remaining '+usd(room.remaining)+'.':'')));
    const pressure=evidenceOpen&&[5,15,60].map(m=>{
      const r=minutePressure(d.rows,m,now);
      return r?[m+'m',fmt(r.up,0),fmt(r.down,0),fmt(r.pressure,1)+'%']:[m+'m','—','—','—'];
    });
    const trend=activityTrend(d.rows,now);
    const response=levelResponse(d.rows,now);
    const review=reclaimReview(market,liveH,response,last.time);
    let read='';
    if(evidenceOpen&&response){
      const {side:dir,level,trigger,ratio,activity,state}=response;
      const lost=dir*((dir===1?q.b:q.a)-level)<=0;
      const status=state==='failed'?'Next close lost the level.':
        lost?'Live quote back through the level.':
        state==='waiting'?'Watch for a 1m close '+(dir===1?'above ':'below ')+px(trigger)+'.':
        state==='follow-through'?'Next close cleared '+px(trigger)+'.':'No follow-through on the next close.';
      read=note('<b>20m '+(dir===1?'low':'high')+' reclaimed at '+px(level)+'</b> · '+
        (dir===side?'with':'against')+' selected side. '+status+' '+fmt(ratio,2)+'× median activity ('+activity+
        '). A close back '+(dir===1?'below ':'above ')+px(level)+' invalidates the reclaim. No iceberg or absorption evidence from this feed.');
    }
    if(review)read+=note('Historical '+liveH+'m paper check · '+review.pair+
      '. Mean after modeled costs in basis points: October '+fmt(review.check,2)+', November '+
      fmt(review.final,2)+' ('+review.n+' observations). November unfiltered '+fmt(review.baseline,2)+
      '. Proxy study only. No live venue confirmation or change to odds.');
    const direction=a.counts[0]>n/2?1:a.counts[2]>n/2?-1:0;
    const clockRead=!demo&&q.ownerStudy?timedRead(d.rows,d.pressure,market,now):null;
    if(clockRead)read+=note(timedNote(clockRead,direction,liveH)+' Paper rule · one minute to allow for data delivery. '+
      (market==='xau'?'Time exit only after 120 minutes.':market==='xag'?'Stop and target each four times the mean 1m range over 30 minutes. Exit after 30 minutes.':'Stop and target each twelve times the mean 1m range over 30 minutes. Exit after 180 minutes.')+
      ' Selected on reused 2026 data. Proxy flow does not change the odds.');
    const venue=q.ownerStudy&&!demo&&d.venue?.time===last.time&&now-last.time<120?d.venue:null;
    const flowLabel={xau:'XAU',xag:'XAG',nas100:'QQQ'}[market];
    const venueStudy=!evidenceOpen||!q.ownerStudy||demo||!flowLabel?'':panel(flowLabel+' perpetual · order flow',
      venue?metrics(...[1,5,15].map((m,i)=>card(m+'m delta',signed(venue.ratios[i]*100,'%'))))+
      graph([{values:venue.path}],' units')+
      note('This line adds up buys minus sells over 15 minutes. '+(venue.stalled?'Heavy trading barely moved price. Other traders may be absorbing those orders. ':'')+
        (finite(venue.imbalance)?'Top 10 depth imbalance at sampling '+signed(100*venue.imbalance,'%')+
          (finite(venue.shift)?' · change '+signed(100*venue.shift,' pp'):'')+'.':'Waiting for open orders.')+
        ' Binance proxy at '+utc(venue.time+60).slice(11,16)+' UTC. No order identities or verified icebergs.'):
      note('No matching trades from this other market yet.'));
    const flow=evidenceOpen&&venueStudy+panel('Order flow · estimate',read+
      (trend?graph([{values:trend.path}],'%')+note('15m cumulative signed activity as a share of total activity. '+(trend.opposed?'Price and signed activity moved in opposite directions.':'Flat or aligned with price.')):'')+
      table(['Window','Up','Down','Net'],pressure)+
      note((/oanda/i.test(d.src)?'OANDA price updates':'Feed volume')+' grouped by completed 1m candle direction. Net = (up − down) / total, including flat bars. Gaps or missing activity show —. This cannot identify executed buys, sells or order book depth. Excluded from odds.'));
    $('#paperPlan').hidden=false;
    $('#evidence').hidden=false;

    const paper=!demo&&q.ownerStudy&&market==='nas100'&&liveH===60?
      pressureObservation(d.rows,d.pressure,now):0;
    if(paper)d.lastObserved=d.pressure.time;
    const observedNote=clockRead?.hold===liveH?timedNote(clockRead,direction,liveH):paperNote(paper,direction);
    const chosen=direction?(test?side:direction):0;
    const ref=chosen===1?(route?.low??lo):(route?.high??hi);
    const againstFlow=clockRead?.hold===liveH&&clockRead.side===-direction;
    const [verdictTitle,reason]=decisionCheck({
      weak:record.weak,trap:stopReview?.clearStops>=8&&stopReview.recovery>=stopReview.clearStops/2,
      dnaRisk:test&&personal?.n>=15&&personal.avg<0&&personal.trim<0,
      peerConflict:votes.filter(x=>x===-direction).length>=2&&votes.filter(x=>x===direction).length===0,
      flowConflict:againstFlow||paper===-direction&&!!paper||!!(venue&&direction&&liveH<=15&&
        venue.ratios[1]*direction<-.2&&venue.ratios[2]*direction<-.1&&finite(venue.imbalance)&&venue.imbalance*direction<-.2&&!venue.stalled),
      regimeConflict:direction===1&&lens.regime==='Downtrend'||direction===-1&&lens.regime==='Uptrend',
      routeConflict:route&&route.counts[direction===1?1:0]>n/2,
      pull:(side===1?'below ':'above ')+px(s.mid-side*.5*a.unit),
      risk:room?.remaining,shock:lens.shock,volatility:v.pct,calendar:!!d.cal?.length,
      wide:(tapeData.length>=10&&typical>0&&s.spread>1.5*typical)||!!(test&&s.spread>test.risk*.1),
      checking:liveCalc.checking,tested:checks.length,better:loss<refLoss,direction,side,rows,review,
      invalid:!test&&!!($('#liveStop').value||$('#liveTarget').value),
      tight:!!(test&&test.risk<(side===1?v.lower[0]:v.upper[0])),
      against:a.momentum.filter(m=>m*direction<0).length,
      conflict:response?.state==='follow-through'&&response.side===-direction&&direction*((direction===1?q.a:q.b)-response.level)<0,
      trigger:(side===1?'above ':'below ')+px(s.mid+side*.5*a.unit)
    });
    const common=({
      'No clear lean':'Wait','No reliable lean':'Too early to tell',
      'No robust entry':'No clear time to enter','Mixed evidence':'Signals disagree',
      'Review stop':'Check your stop price','Review your plan':'Check your plan',
      'Reclaim unconfirmed':'Wait for the price to hold','Upward lean':'Price may rise',
      'Downward lean':'Price may fall','Timing unclear':'No clear time to enter',
      'Immediate entry led':'Entering sooner did better','Wait for confirmation':'Wait for the next close',
      'Wait for a pullback':'Wait for a better price','Skip this setup':'Skip this trade'
    })[verdictTitle]||verdictTitle;
    const invalidate=chosen?(chosen===1?'Below ':'Above ')+px(ref):'Range break';
    const watch=chosen?(verdictTitle==='Wait for a pullback'?(chosen===1?'Below ':'Above ')+px(s.mid-chosen*.5*a.unit):
      (chosen===1?'Above ':'Below ')+px(s.mid+chosen*.5*a.unit)):px(hi);
    const why=verdictTitle==='No clear lean'?'No clear direction yet. Watch where the next minute ends.':reason;
    if(!demo&&a.at!==d.clearedAt&&!document.hidden&&!liveCalc.checking&&a.at%300===0&&now>=a.at&&now<a.at+60&&
       !audit.some(x=>x.market===market&&x.at===a.at&&x.h===a.h)){
      auditWindows(audit,market,a,s.mid,now,d.rows,{verdict:common,reason:why,regime:lens.regime,
        volatility:v.pct,spread:s.spread,peerVotes:votes,activity:trend?.net??null,proxy:clockRead?.side||paper||0,
        venue:venue?.ratios||null,depth:venue?.imbalance??null,flowStalled:venue?.stalled??null,route:route?.counts||null,
        entryMeans:rows?.map(r=>r.mean)||null,planSide:test?side:null,
        level:chosen?ref:null,matched:n,adverse:chosen===1?v.lower[0]:chosen===-1?v.upper[0]:null});
      persist();
    }
    if(!demo)displayRecord(book());
    const trail=evidenceOpen&&(liveCalc.ribbon??=pathRibbon(a,a.price,px));
    const symbol=common==='Price may rise'?'M5 17L17 5M6 5h11v11':common==='Price may fall'?'M5 5l12 12M6 17h11V6':
      common==='Skip this trade'||common==='Pause'?'M5 5l14 14M5 19L19 5':'M9 6v12M15 6v12';
    const regime=({Range:'Sideways',Mixed:'Mixed',Uptrend:'Rising',Downtrend:'Falling'})[lens.regime];
    const trace=recent.map((bar,i)=> (3+i*96/Math.max(1,recent.length-1)).toFixed(1)+','+(32-28*(bar.close-lo)/(hi-lo||1)).toFixed(1));
    const minuteTrace='<svg class="pulseLine" viewBox="0 0 104 38" role="img" aria-label="Last 15 minutes of closed prices"><defs><linearGradient id="twinFill" x2="0" y2="1"><stop stop-color="currentColor" stop-opacity=".27"/><stop offset="1" stop-color="currentColor" stop-opacity="0"/></linearGradient></defs>'+
      '<path d="M3 36 L'+trace.join(' ')+' L99 36Z" fill="url(#twinFill)"/><polyline points="'+trace.join(' ')+'" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linejoin="round"/><circle cx="99" cy="'+trace.at(-1).split(',')[1]+'" r="2.6" fill="currentColor"/></svg>';
    const drawingNote=!demo&&globalThis.CPSmart?.summary(market,chosen);
    set(brief,'<div class="summaryBody insight">'+
      '<div class="leadRow"><div class="signalIcon">'+liteIcon(symbol)+'</div><div><h2>'+common+'</h2><span>'+regime+' · Last 15 min</span></div>'+minuteTrace+'</div>'+
      '<p class="caution">'+why+'</p>'+
      (drawingNote?'<p class="contextLine">'+escapeText(drawingNote)+'</p>':'')+
      (observedNote?'<p class="contextLine">'+observedNote+'</p>':'')+
      '<div class="pair"><div><small>'+(chosen?'Watch for':'Above')+'</small><b>'+watch+'</b></div><div><small>'+(chosen?'Idea fails':'Below')+'</small><b>'+(chosen?invalidate:px(lo))+'</b></div></div>'+
      '<div class="sample">What happened next <span>'+n+' similar moves</span></div>'+
      '<div class="share">'+a.counts.map((x,i)=>'<div><small>'+names[i]+'</small><b>'+shares[i]+'</b><span><i style="width:'+100*x/n+'%"></i></span></div>').join('')+'</div></div>');
    if(evidenceOpen)set($('#routePath'),panel('How price could move · '+liveH+' minutes',trail+note('The gold line shows the middle result at each step. The blue area covers 8 in 10 past moves, starting at the last minute’s price.')+
      note('If a minute ends beyond the level shown for the opposite direction, the idea no longer holds. Your stop is a separate price.')));

    const verdict=$('#planVerdict');
    set(verdict,'');
    if(planOpen)set($('#decision'),test?decision:'');
    if(evidenceOpen)set($('#activity'),flow+panel('Quote activity · 60s',
      metrics(card('Upticks',activity.up),card('Downticks',activity.down),card('Up share',finite(activity.share)?fmt(activity.share,0)+'%':'—'))+
      note((demo?'No tick history in replay. ':activity.share==null?'Waiting for ten midpoint changes. ':'')+'Observed quote changes only. The feed contains no executed volume or book depth. Excluded from direction estimates.')));

    if(matrixOpen)set($('#gridStudy'),optimize);
    if(planOpen)set(plan,test?metrics(card('Target first',pct(test.wins,n)),card('Stop first',pct(test.losses,n)),card('Neither',pct(test.neither,n)))+
      note('Entry '+px(test.entry)+' · reward/risk '+fmt(test.reward/test.risk)+' · '+test.both+' ties counted as losses. The buy/sell gap stays fixed. Fees and sudden price jumps may change the result.'):
      note(side===1?'For a buy, set the stop below the sell price and the target above the buy price.':'For a sell, set the stop above the buy price and the target below the sell price.'));
  }

  function overview(){
    const b=hourly.get(market),last=b?.at(-1),now=Date.now()/1000;
    const link=(id,name)=>'<button class="jump" data-route="'+id+'">'+name+' <span aria-hidden="true">↗</span></button>';
    const section=(label,body,links)=>'<article class="brief"><h2>'+label+'</h2>'+body+'<div class="links">'+links+'</div></article>';
    $('h1').textContent=market?assets[market][0]:'Choose a market';
    $('.intro p').textContent=last?'1h closes · '+utc(last.time+3600)+' UTC'+(now-last.time>10800?' · Historical or delayed':''):'Closed hourly prices · Paper research';
    tools.innerHTML='<select id="market" aria-label="Market">'+options()+'</select>'+action('context','Refresh all markets')+
      '<div class="assumptions">'+riskOptions()+select('cost',[0,.025,.05,.1,.2].map(x=>[x,x+'R cost']),cost)+'</div>';
    if(fetching){
      for(const el of tools.querySelectorAll('select,button'))el.disabled=true;
      output.innerHTML='<article><span id="read-status" role="status">Reading available data…</span> '+action('cancel','Cancel')+'</article>';
      return;
    }
    let html=problem?note(problem):'';
    if(!market)html+=note('Unsupported chart. Choose a market above to compare.');
    else if(!last)html+=note('Refresh to load the latest available closed bars.')+action('refresh','Retry this market');
    else {
      const matches=memo('oracle-'+market,()=>echoes(b,6).filter(m=>contextAt(b,m.i).range>0));
      const paths=pathsFor(b,matches),hits=paths.filter(p=>p.reason==='Target').length;
      const outcomes=paths.map(p=>net(p,cost)),wait=pathsFor(b,matches,3).map(p=>net(p,cost));
      const lines=fan(matches),series=[4,2,0].map(k=>({values:lines.map(v=>v[k])}));
      const ready=paths.length&&contextAt(b,b.length-1).range>0;
      if(overlay&&ready&&follow)chartSignal('oracle',{at:last.time+3600,anchor:last.close,levels:series});
      html+=section('Six-hour scenarios',ready?
        metrics(card('Target first',hits+' / '+paths.length,'Similar windows'),card('Enter now',signed(mean(outcomes)),'Mean after cost'),card('Wait 1h',signed(mean(wait)),'Mean after cost'))+
        graph(series,'%')+note('90th, median and 10th percentile price changes · skipping scores 0R. Stop first on ambiguous bars. Small samples can mislead.')+
        (chart&&follow?action('overlay',overlay?'Hide chart paths':'Show on chart'):''):
        note('No comparable windows with complete data.'),
        link(0,'Oracle')+link(7,'No-trade')+link(10,'Quality'));
    }
    const keys=Object.keys(cross),next=events.find(t=>t>=now);
    const legs=keys.filter(k=>basket[k]);
    const exposure=legs.length?fmt(sum(legs.map(k=>Math.abs(basket[k]))))+'× gross':'No basket';
    let peers='Load markets to check for divergences and upcoming releases.';
    if(last&&cross[market]){
      const comparisons=keys.filter(k=>k!==market).map(k=>{
        const s=aligned([b,cross[k]]);
        if(s.length<65||s.at(-1).t!==last.time)return null;
        const w=s.slice(-61,-1),r=correlation(w.map(t=>t.values[0]),w.map(t=>t.values[1]));
        return finite(r)?Math.abs(r)>=.25&&s.at(-1).values[0]*s.at(-1).values[1]*r<0:null;
      }).filter(v=>v!==null);
      peers=(comparisons.length?comparisons.filter(Boolean).length+' of '+comparisons.length+' peers diverged in the latest shared hour.':'No comparable peers.')+
        (next?' Next listed high-impact release '+utc(next)+' UTC.':' No upcoming release in available data.');
    }
    const room=budget();
    html+=section('Risk checks',note(room?'Your manual USD budget has '+usd(room.remaining)+' remaining before new risk. Verify inputs after changing markets.':'Test a paper size, extra fill costs and the effect of a losing streak.'),
      link(15,'Budget')+link(16,'Fill costs')+link(18,'Drawdown')+link(19,'Daily pause')+link(17,'Best days'));
    html+=section('Market risk · '+exposure,note(peers),link(6,'Basket')+link(13,'Contradictions')+link(4,'Market DNA'));
    const cohort=trades.filter(t=>t.key===market&&t.side===side);
    const r=expectancy(cohort,cost),drift=decay(cohort.map(t=>t.r-cost));
    html+=section('Your journal',journal?
      metrics(card('Same side',r.n,'This market'),card('Mean',signed(r.avg),'Per trade'),card('Closed DD',r.n?fmt(r.dd)+'R':'—','Equal risk'))+
      note((drift?drift.flag?'Recent deterioration warning.':'No clear deterioration across the last two windows.':'Need 40 matching trades to assess deterioration.')+' '+trades.length+' of '+total+' entries eligible across the journal.'):
      note('Read your journal to compare this setup with your own history. No account changes.'),
      action('journal',journal?'Refresh journal':'Read journal')+link(1,'Shadow')+link(3,'Autopsy')+link(5,'Map'));
    html+=section('Experiments',note(memory.trials.length+' frozen studies · '+memory.drills.length+' blind cases · '+memory.logs.length+' forward decisions. '+(saved?'Saved in this browser.':'Session only.')),
      link(14,'Scientist')+link(9,'Evolution lab')+link(11,'Blind academy'));
    output.innerHTML=html;
  }
  function navigate(id){
    overlay=false;
    $('#research').focus({preventScroll:true});
    if(id==='now')return openLive();
    frame.classList.remove('unified');
    if(tab===8)endLive();
    if(id==='home')return switchTab(7);
    if(id.startsWith('v'))return switchTab(+id.slice(1));
    tool=+id;return openResearch();
  }

  function draw() {
    chartSignal('off');
    $('#research').value=tab===7?'home':tab===6?String(tool):'v'+tab;
    shadow.querySelectorAll('nav button').forEach(btn=>btn.setAttribute('aria-pressed',String(tab===7&&btn.dataset.route==='home')));
    output.setAttribute('aria-live','polite');
    frame.classList.remove('unified');frame.classList.toggle('overview',tab===7);
    if(tab===7)return overview();

    const personal=[0,1,4].includes(tab);

    if(tab===6)return researchView();
    $('h1').textContent=tabs[tab];
    $('.intro p').textContent=intros[tab];
    tools.innerHTML=(personal||tab===5?`<label>Cost <select id="cost">${[0,.025,.05,.1,.2].map(x=>`<option value="${x}" ${x===(personal?cost:modelCost)?'selected':''}>${x}${personal?'R':'u'}</option>`).join('')}</select></label>`:'')+
      (personal?`<button data-action="journal">${journal?'Refresh journal':'Read journal'}</button>`:
      `<select aria-label="Market" id="market">${options()}</select>${tab===5?'':'<div class="switch">'+controls([3,6,12],horizon,'horizon','h')+'</div>'}<button data-action="market">Refresh</button>`);
    if(!market && (!personal || tab===4) && !fetching){
      tools.innerHTML='<select aria-label="Market" id="market">'+options()+'</select>';
      output.innerHTML=note('Twin does not cover the active chart. Choose a supported market to compare or switch chart panes.');
      return;
    }
    if(fetching){
      for(const el of tools.querySelectorAll('select,button'))el.disabled=true;
      output.innerHTML='<article class="row"><span id="read-status" role="status">Reading data for this window…</span><button data-action="cancel">Cancel</button></article>';
      return;
    }
    const error=problem?'<p class="warn">'+problem+'</p>':'';
    if(personal){
      const coverage=journal?note(trades.length+' of '+total+' journal records eligible · '+(total-trades.length)+' excluded for missing or invalid prices, stops, times or unsupported markets. '+(trades.length?utc(trades[0].end)+' to '+utc(trades.at(-1).end)+' UTC.':'')+' Cost is an assumed round trip, not a broker charge.'):'';
      output.innerHTML=error+coverage+(trades.length?(tab===0?parallelView():tab===1?dnaView():guardianView()):
        '<article><h2>'+ (journal?'No eligible records':'Start with your saved journal')+'</h2><p>Analysis needs opening and closing times, side, market, entry, exit and original stop. No broker connection is used.</p><button class="primary" data-action="journal">Read journal</button></article>');
    }else output.innerHTML=error+(hourly.has(market)?marketView(hourly.get(market)):note('Select Refresh to read closed hourly bars.'));
  }
  function switchTab(n) {
    if(fetching)cancelRead();
    tab=n;
    problem='';
    host.scrollTop=0;
    if(market&&![0,1,4].includes(tab)&&!hourly.has(market))loadMarket();
    else draw();
  }
  frame.onclick=e=>{
    const btn=e.target.closest('button');
    if(!btn||btn.form)return;
    if(btn.classList.contains('exit')){reset();host.close();return;}
    const d=btn.dataset;
    if(d.now&&liveData){
      if(d.now==='saveAudit'&&key){saved=true;storeError=false;persist();renderLive();return;}
      if(d.now==='eraseAudit'){
        if(confirm('Clear all Twin forecasts in this browser for this account?')){audit.length=0;liveData.clearedAt=liveCalc?.data?.at;persist();renderLive();}
        return;
      }
      if(d.now==='journal'&&!demo&&!liveData.reading){
        const state=liveData;state.reading=true;state.readError=false;renderLive();
        requestNow('/api/trade-journal').then(data=>{
          if(state!==liveData)return;
          state.reading=false;state.readError=!Array.isArray(data?.entries);
          if(!state.readError){trades=normalise(data.entries);total=data.entries.length;journal=true;}
          renderLive();
        });
        return;
      }
      if(d.now==='ghost'){showGhost=!showGhost;renderLive();return;}
      if(d.now==='grid'){
        const current=liveData.gridInputs;
        const cell=current?.grid.candidates.find(x=>x.width===+d.width&&x.multiple===+d.reward);
        if(cell){
          $('#liveStop').value=cell.stop.toFixed(current.digits);
          $('#liveTarget').value=cell.target.toFixed(current.digits);
          renderLive();
        }
        return;
      }
      if(d.now==='history')return extendHistory();
      if(d.now==='reload'){liveData.next=0;liveData.calNext=0;pulse();}
      return;
    }
    if(d.lab)return researchAction(d.lab);
    if(d.route!==undefined)return navigate(d.route);
    if(d.action==='cancel'){cancelRead();draw();$('nav [aria-pressed=true]')?.focus();return;}
    if(fetching)return;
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
    if((d.choice!==undefined||d.match!==undefined||d.model!==undefined)&&host.clientWidth<=820)host.scrollTop=0;
    if(attr)shadow.querySelector('['+attr+'="'+btn.getAttribute(attr)+'"]')?.focus({preventScroll:true});
  };
  frame.oninput=e=>{if(tab===8&&e.target.matches('#liveStop,#liveTarget'))renderLive();};
  frame.onchange=e=>{
    const el=e.target;
    if(tab===8&&el.id!=='research'){
      if(el.id==='liveH')liveH=+el.value;
      if(el.id==='liveSide'){side=+el.value;$('#liveStop').value='';$('#liveTarget').value='';}
      if(el.id==='liveCost')cost=+el.value;
      renderLive();return;
    }
    if(el.closest('#budget'))return;
    if(el.id==='shock')shock=+el.value;
    if(el.id==='ddLimit')ddLimit=+el.value;
    if(el.id==='brake')brake=+el.value;
    if(el.id==='research'){
      return navigate(el.value);
    }
    if(tab===6||tab===7){
      if(el.id==='why')return;
      if(el.id==='trade')pick=+el.value;
      if(el.id==='setup')setup=el.value;
      if(el.id==='direction')side=+el.value;
      if(el.id==='target')target=+el.value;
      if(el.id==='stopSize')stopSize=+el.value;
      if(el.id==='cost')result=null;
      if(el.id.startsWith('leg-'))basket[el.id.slice(4)]=+el.value;
      if(tool===11&&answer){answer='';reason='';pick=0;}
    }
    if(fetching)return;
    if(el.id==='cost'){
      if(tab===5) modelCost=+el.value; else cost=+el.value;
      cache.clear();
    }
    if(el.id==='plan')planned=el.checked;
    if(el.id==='idea'||el.id==='market'){
      follow=el.value==='follow';
      changeMarket(follow?chartMarket():twinMarket(el.value));
      $('#'+el.id)?.focus({preventScroll:true});
      return;
    }
    draw();$('#'+el.id)?.focus({preventScroll:true});
  };
  host.onkeydown=e=>{
    e.stopPropagation();
    if(chart && e.key==='Escape'){e.preventDefault();host.close();}
  };
  host.addEventListener('cancel',reset);
  let opener;
  host.onclose=()=>{
    if(host.open)return;
    dock(false);reset();
    if(chart && document.visibilityState==='visible' && [host,root,document.body].includes(document.activeElement)) {
      const trigger=[opener,launcher,chart.querySelector('#cp-tabs [data-tab=twin]')].find(x=>x && x!==document.body && x.getClientRects().length);
      trigger?.focus({preventScroll:true});
    }
    opener=null;
  };
  addEventListener('pagehide',()=>{if(host.open)host.close();reset();});
  return async ()=>{
    if(host.open)return;
    opener=document.activeElement;
    if(chart){
      if(symbolButton){
        follow=true;market=chartMarket();candidate=0;
        observer.observe(symbolButton,{attributes:true,attributeFilter:['data-market']});
      }
      dock(true);
      host.show();
    }else host.showModal();
    host.scrollTop=0;
    shadow.querySelector(chart||fixture?.tape?'.exit':'nav button').focus({preventScroll:true});
    tab=7;planned=false;overlay=false;
    if(demo){await readJournal();if(host.open && journal)await readHistory();}
    if(host.open){if(chart||fixture?.tape)openLive();else switchTab(7);}
  };
}

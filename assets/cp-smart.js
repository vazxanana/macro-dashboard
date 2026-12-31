/* Smart drawings. All inputs are UTC bars, oldest first, with the forming bar removed. */
(function(){
'use strict';
const supported=d=>Object.hasOwn(tracedNames,d.type)||['h','hr','r','lp','sp','t','f','c'].includes(d.type);
const plan=d=>d.type==='lp'||d.type==='sp';
function atr(b,i){
  if(i<14)return 0;
  let sum=0;
  for(let j=i-13;j<=i;j++)sum+=Math.max(b[j].high,b[j-1].close)-Math.min(b[j].low,b[j-1].close);
  return sum/14;
}
const engine=typeof window==='undefined'?require('./backtest-engine.js'):window.BT;
const zoneNames={ob:'Order block',fvg:'Fair value gap'};
const pct=r=>Number((r*100).toFixed(3))+'%';
function pattern(kind,b,i){
  const c=b[i],prev=b[i-1],first=b[i-2];
  if(!c||!prev||!first)return null;
  if(kind==='fvg'){
    if(c.low>first.high)return {side:1,lo:first.high,hi:c.low};
    if(c.high<first.low)return {side:-1,lo:c.high,hi:first.low};
  }
  if(kind==='ob'){
    const a=atr(b,i-1);
    if(!a||Math.abs(c.close-c.open)<a||prev.high<=prev.low)return null;
    const side=prev.close<prev.open&&c.close>c.open&&c.close>prev.high?1:prev.close>prev.open&&c.close<c.open&&c.close<prev.low?-1:0;
    if(side)return {side,lo:prev.low,hi:prev.high};
  }
  return null;
}
function makeZone(kind,b,time,tf,sec){
  const i=b.findIndex(c=>c.time===time);
  // Accept the confirming candle, or the source candle when the formation has closed.
  for(const end of [i,i+(kind==='ob'?1:2)]){
    if(i<0)break;
    const z=pattern(kind,b,end);
    if(!z)continue;
    return {type:'r',t1:b[end-(kind==='ob'?1:2)].time,t2:b[end].time+sec*4,
      p1:z.lo,p2:z.hi,cc:z.side===1?'#149883':'#cd5362',
      zone:{kind,side:z.side,formed:b[end].time,tf},smart:{tf,local:tf,since:b[end].time,alert:''}};
  }
  return null;
}
const studyNames={liq:'Equal highs & lows',session:'Session range',breaker:'Breaker block',prev:'Previous high / low',opening:'Opening range',sd:'Supply & demand'};
const tracedNames={w:'Anchored VWAP',avp:'Anchored volume profile',frvp:'Fixed volume profile',reg:'Regression channel',fe:'Fibonacci extension'};
const sessionSpecs=[['Tokyo','Asia/Tokyo',540,900],['London','Europe/London',480,990],['New York','America/New_York',570,960]];
const localClocks=new Map();
function localParts(t,zone){
  let clock=localClocks.get(zone);
  if(!clock){
    clock=new Intl.DateTimeFormat('sv-SE',{timeZone:zone,year:'numeric',month:'2-digit',day:'2-digit',hour:'2-digit',minute:'2-digit',hourCycle:'h23'});
    localClocks.set(zone,clock);
  }
  const stamp=clock.format(t*1000);
  return [stamp.slice(0,10),+stamp.slice(11,13)*60+Number(stamp.slice(14,16))];
}
const memo=new WeakMap();
function formations(b,sec,kind){
  let cache=memo.get(b);
  if(!cache){cache=new Map();if(Object.isFrozen(b))memo.set(b,cache);}
  const id=kind+sec;
  if(cache.has(id))return cache.get(id);
  const out=[];
  const add=(i,start,side,lo,hi,title,key=kind)=>out.push({i,start,side,lo,hi,title,key,kind});
  function range(a,i,title,key){
    const sample=b.slice(a,i+1),hi=Math.max(...sample.map(v=>v.high)),lo=Math.min(...sample.map(v=>v.low));
    add(i,a,-1,hi,hi,title+' high',key);
    add(i,a,1,lo,lo,title+' low',key);
  }
  if(kind==='session'||kind==='opening'){
    if(sec<=3600&&sec>0)for(const [name,zone,start,finish] of sessionSpecs){
      const end=kind==='opening'?start+60:finish;
      let a=-1,day='';
      for(let i=0;i<b.length;i++){
        const [date,min]=localParts(b[i].time,zone);
        if(min===start){a=i;day=date;}
        if(a<0||date!==day)continue;
        if(i>a&&b[i].time-b[i-1].time!==sec)a=-1;
        if(a>=0&&min*60+sec===end*60){
          range(a,i,name+(kind==='opening'?' 1h open':''),name);a=-1;
        }
      }
    }
  }else if(kind==='prev'){
    for(const period of ['Day','Week','Month']){
      if(sec>86400||sec===86400&&period==='Day')continue;
      let first=0,prior;
      for(let i=0;i<b.length;i++){
        const t=b[i].time;
        const key=period==='Day'?Math.floor(t/86400):period==='Week'?Math.floor((t+259200)/604800):new Date(t*1000).toISOString().slice(0,7);
        if(i&&key!==prior){
          if(first>0)range(first,i-1,'Prev '+period.toLowerCase(),period);
          first=i;
        }
        prior=key;
      }
    }
  }else for(let i=16;i<b.length;i++){
    const c=b[i],a=atr(b,i-1);
    if(!a)continue;
    if(kind==='liq'){
      const k=i-2;
      for(const side of [1,-1]){
        if(!pivot(b,k,side))continue;
        const edge=j=>side>0?b[j].low:b[j].high;
        for(let j=k-3;j>=Math.max(2,k-60);j--){
          if(side*(edge(j)-edge(k))<-.15*a)break;
          if(!pivot(b,j,side)||Math.abs(edge(j)-edge(k))>.15*a)continue;
          add(i,j,side,Math.min(edge(j),edge(k)),Math.max(edge(j),edge(k)),side>0?'Equal lows':'Equal highs');break;
        }
      }
    }else if(kind==='breaker'){
      for(let j=i-1;j>=Math.max(15,i-32);j--){
        const z=pattern('ob',b,j);
        if(!z)continue;
        const failed=q=>z.side>0?q.close<z.lo:q.close>z.hi;
        if(!failed(c)||b.slice(j+1,i).some(failed))continue;
        add(i,j-1,-z.side,z.lo,z.hi,z.side>0?'Bearish breaker':'Bullish breaker');break;
      }
    }else if(kind==='sd'){
      const base=b.slice(i-3,i),lo=Math.min(...base.map(v=>v.low)),hi=Math.max(...base.map(v=>v.high));
      if(hi-lo>1.5*a||Math.abs(c.close-c.open)<1.2*a)continue;
      const side=c.close>hi&&c.close>c.open?1:c.close<lo&&c.close<c.open?-1:0;
      if(side) add(i,i-3,side,lo,hi,side>0?'Demand':'Supply');
    }
  }
  cache.set(id,out);
  return out;
}
function asDrawing(z,b,sec,tf){
  const t=b[z.i].time,ray=z.lo===z.hi;
  return {type:ray?'hr':'r',t1:b[z.start].time,p1:z.lo,...(ray?{}:{t2:t+sec,p2:z.hi}),
    cc:z.side>0?'#149883':'#cd5362',smart:{tf,local:tf,since:t,alert:''},
    zone:{kind:z.kind,side:z.side,formed:t,tf,key:z.key,title:z.title}};
}
function pickStudy(cx,kind,time,price,accept,notify){
  const b=read(cx),sec=cx.sec(),tf=cx.interval(),market=cx.market();
  const found=formations(b,sec,kind).filter(z=>b[z.i].time<=time);
  const ranges=['prev','session','opening'].includes(kind);
  const rows=[];
  for(const z of found.sort((a,c)=>c.i-a.i||Math.abs(a.lo-price)-Math.abs(c.lo-price))){
    if(ranges&&rows.some(r=>r.key===z.key&&r.side===z.side))continue;
    rows.push(z);
    if(rows.length===6)break;
  }
  if(!rows.length){notify(ranges?'No complete range here. Try 15m candles with more history.':'No confirmed pattern before this candle. Try a later candle.');return;}
  const panel=document.createElement('dialog');
  panel.className='cp-smart cp-patterns';
  panel.innerHTML='<form method="dialog"><header><b></b><button value="cancel" aria-label="Close">×</button></header><p></p><section></section></form>';
  panel.querySelector('b').textContent=studyNames[kind];
  panel.querySelector('p').textContent='Confirmed by the selected candle · UTC';
  rows.forEach((z,i)=>{
    const button=document.createElement('button');button.value=String(i);
    const text=document.createElement('span'),when=document.createElement('small');
    text.textContent=z.title+'  ·  '+cx.fmt(z.lo)+(z.hi!==z.lo?' – '+cx.fmt(z.hi):'');
    when.textContent=new Date((b[z.i].time+sec)*1000).toISOString().slice(0,16).replace('T',' ');
    button.append(text,when);panel.querySelector('section').append(button);
  });
  panel.onkeydown=e=>e.stopPropagation();
  panel.onclose=()=>{
    panel.remove();
    const z=rows[panel.returnValue];
    if(z&&market===cx.market()&&tf===cx.interval()&&read(cx).at(-1)?.time>=b[z.i].time)accept(asDrawing(z,b,sec,tf));
  };
  (document.fullscreenElement||document.body).append(panel);panel.showModal();
}
function extraLevels(d){
  if(d.type==='fe')return engine.fibRows(d).filter(v=>v.on&&v.r>0).map(v=>({id:v.r,name:pct(v.r),price:engine.fibPrice(d,v.r)}));
  if(d.type==='reg')return [{id:0,name:'Centre'},{id:1,name:'Upper band'},{id:-1,name:'Lower band'}].filter(v=>!(v.id===1&&d.regHideUp||v.id===-1&&d.regHideDn));
  if(['frvp','avp'].includes(d.type))return ['POC','Value area high','Value area low','Low-volume node'].map((name,id)=>({id,name}));
  return [];
}
function profileLevel(b,i,j,settings,id){
  const p=engine.fixedRangeProfile(b,j+1,b[i].time,b[j].time,settings);
  if(p.reason)return null;
  if(id===3){
    const valleys=p.buckets.filter((v,k,t)=>v.sum>0&&v.sum<t[k-1]?.sum&&v.sum<t[k+1]?.sum);
    const v=valleys.sort((a,c)=>a.sum-c.sum)[0];
    return v?(v.low+v.high)/2:null;
  }
  return [p.pocPrice,p.vah,p.val][id];
}
function trace(d,b,sec){
  const n=b.length,last=b.at(-1),kind=d.type,unit=atr(b,n-1);
  if(!unit)return null;
  const levels=extraLevels(d),choice=levels.find(x=>x.id===d.smart?.level)||levels.find(x=>x.id===1&&kind==='fe')||levels[0];
  const level=choice?.id??0;
  let start=Math.min(d.t1,d.t2??d.t1,d.t3??d.t1),end=Math.max(d.t1,d.t2??d.t1,d.t3??d.t1);
  let i=b.findIndex(v=>v.time>=start),j=b.findIndex(v=>v.time>=end);
  if(i<0||j<0||start<b[0].time)return null;
  const dynamic=kind==='w'||kind==='avp';
  if(dynamic)j=n-1;
  if(kind==='avp'&&d.smart?.since){
    j=b.findIndex(v=>v.time>=d.smart.since);
    if(j<i)return null;
  }
  let slope=0,price,values,extra='',prefix='';
  if(kind==='w'){
    const v=engine.anchoredVWAP(b,d.t1);
    if(!v.points.length||v.points.at(-1)[0]!==n-1)return null;
    values=new Map(v.points);price=values.get(n-1);prefix='VWAP';
    extra='Distance from VWAP '+((last.close-price)/unit).toFixed(2)+' ATR. The guide uses the volume reported by this feed.';
  }else if(kind==='reg'){
    const fit=engine.regressionTrend(b,i,j,d.regSource);
    if(!fit)return null;
    slope=fit.slope;price=fit.at(n-1)+level*fit.deviation*(level>0?(d.regUp??2):(d.regDn??2));
    prefix='Regression · '+choice.name;
    extra='Projected centre '+fit.at(n-1).toFixed(4)+' · Residual deviation '+fit.deviation.toFixed(4);
  }else if(kind==='fe'){
    if(!choice)return null;
    price=choice.price;prefix='Extension '+choice.name;
    extra='Projection from the third anchor. Target hits are measured over the next 20 closed bars.';
  }else{
    price=profileLevel(b,i,j,d.avpSettings,level);
    prefix=['POC','VAH','VAL','LVN'][level];
    extra='Estimated from candle volume. '+(dynamic?'The Smart guide uses the profile at activation. The original histogram continues to update.':'Touches count after the range closes.');
  }
  if(!Number.isFinite(price))return null;
  const at=k=>values?.get(k)??price+slope*(k-n+1);
  const from=kind==='w'?i:j;
  const flat=b.map((v,k)=>{
    const delta=price-at(k);
    return {...v,open:v.open+delta,close:v.close+delta,high:v.high+delta,low:v.low+delta};
  });
  const result=inspect({type:'hr',p1:price,t1:b[from].time+1,repeat:kind==='w'||kind==='reg'},flat,sec);
  if(!result)return null;
  const index=new Map(b.map((v,k)=>[v.time,k]));
  for(const t of result.touches)t.price=at(index.get(t.time));
  return {...result,kind,side:kind==='fe'?Math.sign(last.close-price):result.side||Math.sign(last.close-price),unit,level,prefix,extra,distance:Math.abs(last.close-price)/unit,
    span:j-i+1,source:d,slope,from:b[from].time,current:last.time,anchor:at(from),curve:kind==='w'};
}

function extensions(b,d){
  const targets=extraLevels(d).map(o=>({...o,hits:0,n:0,refs:[]}));
  const direction=Math.sign(d.p2-d.p1);
  let stop=-1;
  for(let i=18;i+22<b.length;i++){
    if(i<=stop||!pivot(b,i,direction))continue;
    let j=i-3;
    while(j>2&&i-j<=48&&!pivot(b,j,-direction))j--;
    let k=j-3;
    while(k>2&&j-k<=48&&!pivot(b,k,direction))k--;
    if(k<=2||j-k>48||i-j>48)continue;
    const p1=direction>0?b[k].low:b[k].high,p2=direction>0?b[j].high:b[j].low,p3=direction>0?b[i].low:b[i].high;
    if((p2-p3)*direction<=0||(p3-p1)*direction<=0)continue;
    const future=b.slice(i+3,i+23);
    for(const o of targets){
      const target=engine.fibPrice({...d,p1,p2,p3},o.id);
      if(!Number.isFinite(target))continue;
      const up=target>b[i+2].close;
      if((up?1:-1)!==direction*(d.fibReverse?-1:1))continue;
      if(b.slice(i,i+3).some(c=>up?c.high>=target:c.low<=target))continue;
      o.n++;o.refs.push({i:i+2,level:up?-target:target,side:up?-1:1,lag:1,width:0});
      if(future.some(c=>up?c.high>=target:c.low<=target))o.hits++;
    }
    stop=i+22;
  }
  return targets;
}
function studyRefs(b,s){
  if(studyNames[s.kind]){
    if(s.originalSide!==s.side)return [];
    return formations(b,s.sec,s.kind).filter(z=>z.key===s.key&&z.side===s.side).map(z=>({
      i:z.i,lag:1,level:s.side>0?z.hi:-z.lo,width:z.hi-z.lo
    }));
  }
  if(!tracedNames[s.kind])return null;
  if(s.kind==='fe')return s.target?.refs.filter(v=>v.side===s.side)||[];
  const out=[],d=s.source,span=s.span;
  if(span<2)return out;
  // Freeze each historical guide at the end of an equally long, completed window.
  for(let i=Math.max(15,span-1);i+10<b.length;i+=Math.max(4,Math.ceil(span/8))){
    const j=i-span+1;
    let price,slope=0,centre;
    if(s.kind==='reg'){
      const fit=engine.regressionTrend(b,j,i,d.regSource);
      if(!fit)continue;
      slope=fit.slope;centre=fit.at(i);
      price=centre+s.level*fit.deviation*(s.level>0?(d.regUp??2):(d.regDn??2));
    }else if(s.kind==='w'){
      const v=engine.anchoredVWAP(b.slice(j,i+1),b[j].time);
      if(v.points.at(-1)?.[0]!==span-1)continue;
      price=v.points.at(-1)[1];
    }else price=profileLevel(b,j,i,d.avpSettings,s.level);
    if(!Number.isFinite(price)||(b[i].close-price)*s.side<=0)continue;
    out.push({i,level:price*s.side,lag:1,slope:slope*s.side,width:0,centre});
  }
  return out;
}
function contacts(b,s){
  const side=s.side,out=[];
  if(!side)return out;
  const refs=studyRefs(b,s);
  function add(i,ref){
    if(!ref)return;
    const step=ref.slope||0;
    for(let j=i+ref.lag;j<=i+32&&j+10<b.length;j++){
      const level=ref.level+step*(j-i),c=b[j];
      if((side>0?c.low:-c.high)>level)continue;
      const unit=atr(b,j-1);
      if(!unit)break;
      const width=ref.width??((s.hi-s.lo)/s.unit*unit);
      out.push({i,j,unit,level,width,step,centre:ref.centre==null?null:ref.centre+side*step*(j-i)});
      break;
    }
  }
  if(refs)for(const r of refs)add(r.i,r);
  else for(let i=15;i+12<b.length;i++)add(i,reference(b,i,s));
  return out;
}
function intersect(entries,unit){
  return Math.max(...entries.map(v=>v.lo))-Math.min(...entries.map(v=>v.hi))<=unit*.15;
}
function jointSample(b,group){
  const maps=group.map(s=>{
    const rows=new Map();
    for(const q of s.cases||contacts(b,s)){
      const a=s.side*q.level,z=s.side*(q.level-q.width);
      if(!rows.has(q.j))rows.set(q.j,[]);
      rows.get(q.j).push({...q,lo:Math.min(a,z),hi:Math.max(a,z)});
    }
    return rows;
  });
  const joint=[];
  for(const [j,first] of maps[0]){
    if(maps.some(m=>!m.has(j)))continue;
    for(const base of first){
      const matches=[base];
      for(const rows of maps.slice(1)){
        const v=rows.get(j).find(q=>intersect([...matches,q],base.unit));
        if(!v)break;
        matches.push(v);
      }
      if(matches.length!==maps.length)continue;
      const level=Math.max(...matches.map(q=>q.level));
      const far=Math.min(...matches.map(q=>q.level-q.width));
      joint.push({...base,i:j,level,width:level-far,step:0,centre:null});break;
    }
  }
  return history(b,group[0],null,joint.sort((a,c)=>a.j-c.j));
}
function combine(b,all){
  const used=new Set();
  for(const s of all){
    if(used.has(s)||s.dead||s.hidden||!s.side||s.group)continue;
    const group=[s],types=new Set([s.family]);
    for(const q of all){
      if(used.has(q)||q.dead||q.hidden||q.group||q.side!==s.side||types.has(q.family)||!intersect([...group,q],s.unit))continue;
      group.push(q);types.add(q.family);
    }
    if(group.length<2)continue;
    const mix={names:group.map(q=>q.prefix||q.family),side:s.side,sample:jointSample(b,group)};
    for(const q of group){used.add(q);q.mix=mix;q.secondary=q!==s;}
  }
}
function mixText(m){
  const h=m.sample;
  return (m.side===1?'Support':'Resistance')+' · '+m.names.length+' tools · '+(h.n>=MIN_TESTS?rate(h):h.n+' joint '+(h.n===1?'test':'tests'));
}

function choices(d){
  if(tracedNames[d.type])return extraLevels(d);
  if(d.type==='f')return engine.fibRows(d).filter(v=>v.on).map(v=>({id:v.r,name:pct(v.r),price:engine.fibPrice(d,v.r)}));
  if(d.type==='c')return [{id:0,name:'Base line',price:d.p2},{id:1,name:'Parallel line',price:d.p2+d.off}];
  return [];
}
function projected(d,b,sec){
  const n=b.length,last=b.at(-1),start=Math.max(d.t1,d.t2);
  if(!last||last.time<start||Math.min(d.t1,d.t2)<b[0].time||d.t1===d.t2)return null;
  const levels=choices(d);
  const a=engine.tfLogical(b,n,sec,d.t1),z=engine.tfLogical(b,n,sec,d.t2);
  if(a===z||a==null||z==null)return null;
  const slope=d.type==='f'?0:(d.p2-d.p1)/(z-a);
  const level=levels.find(l=>l.id===d.smart?.level)||levels.find(l=>l.id===.618)||levels[0];
  if(!level&&d.type!=='t')return null;
  const at=i=>(level?.price??d.p2)+slope*(i-z);
  const price=at(n-1);
  if(!Number.isFinite(price))return null;
  const flat=b.map((v,i)=>{
    const delta=price-at(i);
    return {...v,open:v.open+delta,close:v.close+delta,high:v.high+delta,low:v.low+delta};
  });
  const result=inspect({type:'hr',p1:price,t1:start+1},flat);
  if(!result)return null;
  if(!result.side)result.side=Math.sign(last.close-price);
  const unit=atr(b,n-1);
  if(!unit)return null;
  const times=new Map(b.map((v,i)=>[v.time,i]));
  for(const t of result.touches)t.price=at(times.get(t.time));
  return {...result,unit,distance:Math.abs(last.close-price)/unit,slope,level:level?.id,
    prefix:d.type==='f'?'Fib '+level.name:d.type==='c'?level.name:'Trend',
    kind:d.type,reverse:d.fibReverse,log:d.fibLog,from:start,anchor:at(Math.max(a,z)),current:last.time};
}
function pivot(b,i,side){
  const edge=c=>side>0?c.low:-c.high;
  return [i-2,i-1,i+1,i+2].every(j=>edge(b[j])>edge(b[i]));
}
// Every reference is fixed before the first eligible contact. Never use the active drawing's future candles.
function reference(b,i,s){
  const side=s.side,kind=s.kind;
  if(kind==='ob'||kind==='fvg'){
    const z=pattern(kind,b,i);
    if(!z||z.side!==side)return null;
    return {level:side>0?z.hi:-z.lo,width:z.hi-z.lo,lag:1};
  }
  if(kind==='f'){
    if(!pivot(b,i,-side)||s.level<0||s.level>1)return null;
    let j=i-3;
    while(j>=Math.max(2,i-48)&&!pivot(b,j,side))j--;
    if(j<Math.max(2,i-48))return null;
    const p1=side>0?b[j].low:b[j].high,p2=side>0?b[i].high:b[i].low;
    if(side*(p2-p1)<=0)return null;
    const level=side*engine.fibPrice({type:'f',p1,p2,fibReverse:s.reverse,fibLog:s.log},s.level);
    if([i+1,i+2].some(k=>(side>0?b[k].low:-b[k].high)<=level))return null;
    return {level,width:0,lag:3};
  }
  if(!pivot(b,i,side))return null;
  const slope=s.slope?side*s.slope*atr(b,i)/s.unit:0;
  const level=side>0?b[i].low:-b[i].high;
  if(slope&&[1,2].some(k=>(side>0?b[i+k].low:-b[i+k].high)<=level+slope*k))return null;
  return {level,slope,lag:3};
}

function inspect(d,b,sec=3600){
  if(tracedNames[d.type])return trace(d,b,sec);
  if(['t','f','c'].includes(d.type))return projected(d,b,sec);
  if(d.zone&&b.at(-1)?.time<d.zone.formed)return null;
  const last=b.at(-1), unit=atr(b,b.length-1);
  if(!last||!unit)return null;
  const p=d.price??d.p1, q=d.type==='r'?d.p2:p, lo=Math.min(p,q),hi=Math.max(p,q);
  const start=d.zone?d.zone.formed+1:d.type==='h'?(d.smart?.since||0):Math.min(d.t1,d.t2??d.t1);
  const distance=Math.max(0,last.close-hi,lo-last.close)/unit;
  if(plan(d))return {lo,hi,unit,distance,side:d.type==='lp'?1:-1,state:'Plan'};
  const touches=[];
  let side=d.zone?.side||0,broken=false,depth=0,inside=false,state='Untested',event='',dead=false;
  for(let i=1;i<b.length;i++){
    const c=b[i],prev=b[i-1].close;
    if(c.time<start)continue;
    event='';
    if(!side)side=prev>hi?1:prev<lo?-1:0;
    if(!side)continue;
    const touch=c.low<=hi&&c.high>=lo;
    // One dot per continuous visit. Follow the deepest wick, capped at the far edge.
    if(touch){
      const price=side>0?Math.max(lo,c.low):Math.min(hi,c.high);
      if(!inside)touches.push({time:c.time,price});
      else if(side*(price-touches.at(-1).price)<0)touches[touches.length-1]={time:c.time,price};
    }
    if(touch&&hi>lo)depth=Math.max(depth,Math.min(1,(side>0?hi-c.low:c.high-lo)/(hi-lo)));
    if(side>0?c.close<lo:c.close>hi){
      event='break';
      if((broken&&!d.repeat)||d.type==='r'){state='Invalidated';dead=true;break;}
      state='Breakout';broken=true;side=-side;inside=false;continue;
    }
    if(touch){
      const through=side>0?c.low<lo:c.high>hi;
      const back=side>0?c.close>hi:c.close<lo;
      if(back&&broken){state='Retest held';event='retest';}
      else if(through){state='Sweep';event='sweep';}
      else if(back){state='Rejected';event='reject';}
      else {state=inside?'Accepted':'Testing';event=inside?'':'enter';}
    }
    inside=touch;
  }
  const kind=d.zone?.kind,prefix=d.zone?.title||(kind?(kind==='ob'?'OB':'FVG'):'');
  if(kind==='fvg'&&!dead&&depth===1)state='Filled';
  return {lo,hi,unit,distance,side,kind,prefix,originalSide:d.zone?.side,key:d.zone?.key,sec,count:touches.length,touches,dead,broken,depth,state,event};
}
// Confirm a two-sided swing first. Use only its first return, with non-overlapping outcome windows.
function history(b,s,risk,cases){
  let n=0,instant=0,reject=0,breaks=0,move=0,delay=0,ties=0;
  const hits=[0,0,0],side=s.side;
  if(!side)return {n};
  const edge=c=>side>0?c.low:-c.high;
  let skip=-1,sweeps=0,reverted=0,continued=0,reclaims=0;
  for(const q of cases||contacts(b,s)){
    const {j,unit:a,level,step}=q;
    if(q.i<=skip)continue;
    const width=q.width/a,stop=risk||1;
    if((side>0?b[j].low:-b[j].high)<level-q.width&&side*b[j].close>=level)sweeps++;
    if(['session','prev','opening','w','liq'].includes(s.kind)){
      for(let t=j;t<=j+9;t++){
        const far=level+step*(t-j)-q.width;
        if(side*b[t].close>=far)continue;
        const after=b.slice(t+1,j+11);
        for(let l=0;l<after.length;l++){
          if(side*after[l].close>=far+step*(l+1)){reclaims++;break;}
          if(edge(after[l])<=side*b[t].close-a){continued++;break;}
        }
        break;
      }
    }
    if(q.centre!=null&&s.level&&b.slice(j+1,j+11).some((c,k)=>s.level>0?c.low<=q.centre+side*step*(k+1):c.high>=q.centre+side*step*(k+1)))reverted++;
    let bestBefore=0,result=false,done=false,best=0;
    // Signals observed at contact close. Measure from that close starting with the next bar.
    const entry=side*b[j].close;
    // A close through the far edge on contact is a failed test, even though
    // there is no surviving setup for the separate post-close R study.
    if(entry<level-width*a){instant++;breaks++;n++;skip=j+10;continue;}
    for(let k=1;k<=10;k++){
      const c=b[j+k],up=((side>0?c.high:-c.low)-entry)/a,down=(entry-edge(c))/a;
      best=Math.max(best,up);
      if(!result){
        if(side*c.close<level+step*k-width*a){breaks++;result=true;}
        else if(up>=1){reject++;delay+=k;result=true;}
      }
      if(!done){
        if(down>=stop){if(up>=stop&&bestBefore<stop*3&&up>=stop*(Math.floor(bestBefore/stop)+1))ties++;done=true;}
        else bestBefore=Math.max(bestBefore,up);
      }
    }
    for(let z=1;z<=3;z++)if(bestBefore>=z*stop)hits[z-1]++;
    move+=best;n++;skip=j+10;
  }
  const held=n-instant;
  return {n,held,instant,sweeps,reverted,continued,reclaims,reject,breaks,move:held?move/held:null,delay:reject?delay/reject:null,hits,ties};
}
const MIN_TESTS=20;
function rate(h){
  if(!h?.n)return 'No history';
  if(h.n<MIN_TESTS)return 'Only '+h.n+' past '+(h.n===1?'test':'tests');
  return 'Past rejection '+Math.round(100*h.reject/h.n)+'% ('+h.reject+'/'+h.n+')';

}
function session(t,zone){
  const hour=Number(new Intl.DateTimeFormat('en-GB',{timeZone:zone,hour:'2-digit',hourCycle:'h23'}).format(t*1000));
  return hour>=8&&hour<17;
}
function trigger(mode,s,b,twin){
  if(!s.event||s.dead)return false;
  const c=b.at(-1);
  if(mode==='volume')return ['sweep','reject','retest'].includes(s.event)&&b.length>=21&&c.volume>0&&
    b.slice(-21,-1).every(v=>v.volume>0)&&c.volume>1.5*b.slice(-21,-1).reduce((a,v)=>a+v.volume,0)/20;
  if(mode==='london'||mode==='ny')return s.event==='enter'&&session(c.time,mode==='ny'?'America/New_York':'Europe/London');
  if(mode==='twin')return ['reject','sweep','retest'].includes(s.event)&&s.side===twin;
  return mode===s.event;
}
if(typeof window==='undefined'){module.exports={inspect,history,trigger,atr,rate,label,formations,asDrawing,contacts,combine,jointSample,extensions,makeZone,choices,pattern};return;}
const frames=new WeakMap(),seen=new WeakMap(),contexts=new Map(),opinions=new Map();
function read(cx){
  const rows=cx.smartBars(),last=rows.at(-1);
  if(!last)return [];
  const end=cx.replay()||last.time+cx.sec()<=Date.now()/1000?rows.length:rows.length-1;
  return Object.freeze(rows.slice(Math.max(0,end-2000),end));
}
function prepare(cx,list,notify){
  if(!cx.smartBars)return;
  if(!list.some(d=>d.smart&&!d.hid)){frames.delete(cx);contexts.delete(cx);return;}
  const rows=cx.smartBars(),end=rows.at(-1),key=[cx.market(),cx.interval(),cx.replay(),rows.length,rows[0]?.time,end?.time,rows.at(-2)?.close,cx.replay()?end?.close:end?.time+cx.sec()<=Date.now()/1000,JSON.stringify(list.filter(d=>d.smart))].join('|');
  if(frames.get(cx)?.key===key&&list.every(d=>!d.smart||d.hid||frames.get(cx).map.has(d)))return;
  const b=read(cx),map=new Map(),zones=[];
  frames.set(cx,{key,map});contexts.delete(cx);
  let nearest;
  for(const d of list){
    if(!d.smart||d.hid||!supported(d))continue;
    const confirmed=d.zone?.formed??(d.t1!=null?Math.max(d.t1,d.t2??d.t1,d.t3??d.t1):null);
    if(d.hideOnIntervals?.includes(cx.interval())||d.smart.local&&d.smart.local!==cx.interval()||
       cx.replay()&&confirmed!=null&&(!b.length||confirmed>b.at(-1).time)){
      map.set(d,{hidden:true,unavailable:true});continue;
    }
    const s=inspect(d,b,cx.sec());
    if(!s){map.set(d,null);continue;}
    map.set(d,s);
    const opt=d.smart;
    s.hidden=!!(opt.local&&opt.local!==cx.interval()||opt.fade&&s.dead||opt.near&&s.distance>5);
    if(d.type==='r'&&!d.zone&&opt.group&&!s.hidden){
      const peer=zones.find(z=>z.lo<=s.hi&&z.hi>=s.lo&&z.side===s.side&&z.dead===s.dead);
      if(peer){s.hidden=true;peer.touches.push(...s.touches);peer.group=(peer.group||1)+1;peer.lo=Math.min(peer.lo,s.lo);peer.hi=Math.max(peer.hi,s.hi);}
      else zones.push(s);
    }
    if(!plan(d)&&!s.hidden&&!s.dead){
      s.family=d.zone?.kind||({hr:'Line',h:'Line',r:'Zone',frvp:'Profile',avp:'Profile'}[d.type]||d.type);
      if(s.kind==='fe')s.target=extensions(b,d).find(v=>v.id===s.level);
      else {s.cases=contacts(b,s);s.sample=history(b,s,null,s.cases);}
    }
    if(plan(d)||s.hidden||cx.replay())continue;
    if(!s.dead&&s.side&&(!nearest||s.distance<nearest.distance))nearest=s;
    const prev=seen.get(d),time=b.at(-1).time,tf=cx.interval(),op=opinions.get(cx.market());
    if(opt.alert&&opt.tf===tf){
      if(prev?.time===b.at(-2)?.time&&prev.tf===tf&&prev.alert===opt.alert&&time+cx.sec()>=Date.now()/1000-120&&
        trigger(opt.alert,s,b,op&&Date.now()-op.at<90000?op.side:0))notify(cx.market().toUpperCase()+' · '+tf+' · '+s.state+' at '+cx.fmt(s.lo));
      seen.set(d,{time,tf,alert:opt.alert});
    }
  }
  combine(b,[...map.values()].filter(s=>s?.family));
  if(nearest)contexts.set(cx,nearest);
}
function label(s){
  if(s.mix)return mixText(s.mix);
  if(s.target)return s.prefix+' · '+(s.target.n>=MIN_TESTS?'Past hits '+Math.round(100*s.target.hits/s.target.n)+'% ('+s.target.hits+'/'+s.target.n+')':s.target.n+' past setups');
  return (s.prefix?s.prefix+' · ':'')+s.state+(s.group?' · '+s.group+' zones':s.count?' · '+s.count+(s.count===1?' test':' tests'):'')+(!s.group&&!s.dead&&s.sample?' · '+rate(s.sample):'');
}
function paint(x,g,s,W,d,cx){
  if(!s||s.unavailable||plan(d))return;
  x.save();
  const color=s.mix?'#6550b8':s.dead?'#64748b':s.state==='Sweep'?'#b45309':s.broken?'#6152bf':s.side<0?'#ab4556':'#087b70';
  const y=s.from!=null?cx.series.priceToCoordinate(s.lo):Math.min(g.y1,g.y2??g.y1);
  if(y==null){x.restore();return;}
  if(s.from!=null&&!s.curve){
    const scale=cx.chart.timeScale(),offset=cx.TZ||0;
    const x0=scale.timeToCoordinate(s.from+offset),x1=scale.timeToCoordinate(s.current+offset);
    const y0=cx.series.priceToCoordinate(s.anchor);
    if(x0!=null&&x1!=null&&y0!=null){
      x.strokeStyle=color;x.lineWidth=1.5;x.setLineDash([4,4]);
      x.beginPath();x.moveTo(x0,y0);x.lineTo(x1,y);x.stroke();
    }
  }
  if(d.type==='r'&&!s.dead){
    const from=Math.max(g.x1,g.x2);
    x.fillStyle=color+(s.count?'14':'28');
    if(from<W)x.fillRect(from,y,W-from,Math.abs(g.y2-g.y1));
    if(s.group){
      const a=cx.series.priceToCoordinate(s.hi),b=cx.series.priceToCoordinate(s.lo);
      x.fillRect(Math.min(g.x1,g.x2),a,W-Math.min(g.x1,g.x2),b-a);
    }
  }
  if(s.touches.length){
    const scale=cx.chart.timeScale(),offset=cx.TZ||0;
    x.fillStyle=color;
    x.strokeStyle='#fff';
    x.lineWidth=1.4;
    x.setLineDash([]);
    for(const point of s.touches){
      const px=scale.timeToCoordinate(point.time+offset);
      if(px==null||px<0||px>W)continue;
      const py=cx.series.priceToCoordinate(point.price);
      if(py==null)continue;
      x.beginPath();
      x.arc(px,py,4.5,0,Math.PI*2);
      x.fill();
      x.stroke();
    }
  }
  if(s.secondary){x.restore();return;}
  x.font='600 11px system-ui';x.textBaseline='middle';
  let text=label(s);
  if(x.measureText(text).width+24>W&&s.sample&&!s.group&&!s.mix)text=rate(s.sample);
  const width=x.measureText(text).width+16,left=Math.max(4,W-width-122);
  if(left+width<=W){x.fillStyle=color;x.beginPath();x.roundRect(left,y-18,width,18,6);x.fill();x.fillStyle='#fff';x.fillText(text,left+8,y-9);}
  x.restore();
}
function comparison(s){
  if(studyNames[s.kind])return s.prefix+' formations';
  if(tracedNames[s.kind])return s.prefix+' guides from '+s.span+'-bar samples, projected from the end of each sample';
  if(s.kind==='ob')return 'same-direction order blocks confirmed by an opposite candle with a body of at least 1 ATR';
  if(s.kind==='fvg')return 'same-direction three-candle gaps';
  if(s.kind==='f')return 'the same Fib ratio on confirmed swing pairs up to 48 bars apart';
  if(s.kind==='t'||s.kind==='c')return 'swing levels projected at the same slope in ATR per bar';
  return 'confirmed swing '+(s.side>0?'lows':'highs')+' with the same zone width in ATR';
}
function open(cx,d,list,metrics,save){
  const b=read(cx),opt=d.smart||{},tf=cx.interval(),pos=plan(d);
  const since=opt.since??(['h','avp'].includes(d.type)?b.at(-1)?.time:0);
  const options=choices(d);
  let level=(options.find(o=>o.id===opt.level)||options.find(o=>o.id===(d.type==='fe'?1:.618))||options[0])?.id;
  const panel=document.createElement('dialog');
  panel.className='cp-smart';panel.setAttribute('aria-label','Smart drawing');
  panel.innerHTML=`<form method="dialog"><header><b>Smart drawing</b><button aria-label="Close" value="cancel">×</button></header>
   <small></small><div class="smart-level" hidden></div><section></section>
   <details><summary>Similar levels in this chart</summary><article></article></details>
   <fieldset><legend>Watch for</legend><select aria-label="Alert">
   <option value="">No alert</option><option value="sweep">Wick through, close back</option><option value="retest">Breakout followed by a held retest</option>
   <option value="volume">Rejection with 1.5× average volume</option><option value="london">Zone entry · London 08–17</option><option value="ny">Zone entry · New York 08–17</option><option value="twin">Rejection in Twin’s direction</option></select>
   <p>In this open chart only, on a new closed candle. Twin must be active for confirmation. Volume uses the feed’s last 20 bars.</p></fieldset>
   <details class="filters"><summary>Visibility &amp; cleanup</summary>
   <label><input type="checkbox" name="local"> Only on this timeframe</label>
   <label><input type="checkbox" name="near"> Hide beyond 5 ATR</label>
   <label><input type="checkbox" name="fade"> Hide invalidated drawings</label>
   <label><input type="checkbox" name="group"> Group overlapping marked zones</label>
   <p>Reopen via Alt+L → Smart settings to restore. Hidden drawings stay saved.</p></details>
   <footer><button value="off">Turn off</button><button value="save"></button></footer></form>`;
  const el=q=>panel.querySelector(q);
  const line=(q,text,tag='p')=>{const p=document.createElement(tag);p.textContent=text;el(q).append(p);};
  el('small').textContent=cx.market().toUpperCase()+' · '+tf+' · '+b.length+' closed bars'+(cx.replay()?' · Replay':'');
  const names={c:'Parallel channel',f:'Fibonacci retracement',t:'Trendline',...zoneNames,...studyNames,...tracedNames};
  const name=names[d.zone?.kind||d.type];
  if(name)el('header b').textContent=name;
  if(options.length){
    const picker=el('.smart-level');
    picker.hidden=false;
    const select=document.createElement('select');
    select.setAttribute('aria-label','Tracked level');
    for(const o of options)select.add(new Option(d.type==='c'||o.price==null?o.name:o.name+' · '+cx.fmt(o.price),String(o.id),false,o.id===level));
    picker.append(d.type==='c'?'Track one channel edge':'Track a level',select);
    select.onchange=()=>{level=Number(select.value);render();};
  }
  function render(){
    el('section').replaceChildren();el('article').replaceChildren();
    const s=inspect({...d,smart:{...opt,since,level}},b,cx.sec());
    el('button[value=save]').disabled=!s&&!!name;
    if(!s)line('section',['avp','frvp','w'].includes(d.type)?'No usable volume or selected node for these anchors. Check the feed and loaded candles.':d.type==='f'&&!options.length?'Show at least one Fibonacci level first.':d.zone?'Waiting for the pattern to close and enough price history.':name?'Choose two distinct anchors within the last 2,000 closed candles.':'Waiting for 15 closed bars with price movement.');
  else{
    const h=history(b,s,metrics?.stop/s.unit);
    if(!pos)s.sample=h;
    const placed=frames.get(cx)?.map.get(d);
    if(placed?.mix&&placed.level===s.level){
      const m=placed.mix;
      line('section',mixText(m),'strong');
      line('section',m.names.join(' + '));
      line('section','Same direction, within 0.15 ATR. Joint tests require first touches on the same candle. '+(m.sample.n<MIN_TESTS?'A rate needs 20 joint tests.':m.sample.held?'Average best move '+m.sample.move.toFixed(2)+' ATR after holding.':'All tests broke immediately.'));
    }
    const targets=s.kind==='fe'?extensions(b,d):null;
    if(targets)s.target=targets.find(v=>v.id===s.level);
    line('section',pos?(s.side>0?'Long plan':'Short plan'):label(s),'strong');
    line('section',(s.lo===s.hi?cx.fmt(s.lo):cx.fmt(s.lo)+' – '+cx.fmt(s.hi))+'  ·  '+s.distance.toFixed(1)+' ATR away');
    if(s.kind==='fe')line('section',s.lo>b.at(-1).close?'Target above price':'Target below price');
    else if(!pos)line('section',(s.side>0?'Support':s.side<0?'Resistance':'Waiting for direction')+' · '+(tracedNames[d.type]?s.prefix:d.zone?'Tracking after confirmation':s.from!=null?'Tracking after the second anchor':d.type==='h'?'Tracking from activation':'Tracking from the first anchor'));
    if(s.extra)line('section',s.extra);
    if(['avp','frvp','w'].includes(d.type))line('section','Volume source · '+(cx.volumeKind?.()||'Chart feed'));
    if(s.kind==='liq')line('section','Two confirmed pivots within 0.15 ATR. Watch for a wick through both and a close back.');
    if(s.kind==='sd')line('section',(s.count?'Previously tested':'Fresh zone')+' · Three-bar base followed by a body of at least 1.2 ATR. Deepest visit '+Math.round(s.depth*100)+'%.');
    if(s.kind==='breaker')line('section','An order block failed on a close through its far edge. The next return tests the opposite side.');
    if(studyNames[s.kind]&&s.originalSide!==s.side)line('section','Role reversed. Original first-test rates are hidden.');
    if(s.kind==='session'||s.kind==='opening')line('section',s.kind==='opening'?'First 60 minutes from the local open.':'Local trading hours. Incomplete sessions are excluded.');
    if(s.kind==='prev')line('section','Previous completed UTC period in the loaded feed.');
    if(s.kind==='ob')line('section','The last opposite candle before a move with a body of at least 1 ATR that closed beyond its range.');
    if(s.kind==='fvg')line('section','The first and third candles did not overlap. The gap is '+Math.round(s.depth*100)+'% filled.');
    if(s.kind==='t'||s.kind==='c')line('section','The dashed guide follows the selected line past its anchors. '+(s.slope>0?'+':'')+s.slope.toFixed(5)+' per bar.');
    if(s.kind==='f')line('section','Only the selected ratio contributes touches and alerts.');
    if(pos&&metrics){
      const m=metrics;
      line('section','Stop '+(m.stop/s.unit).toFixed(2)+' ATR · Target '+m.rr.toFixed(2)+'R'+(m.stop<s.unit?' · Stop inside an average bar':''));
      line('section','Drawing settings · '+(m.qty??'—')+' units · Risk budget '+m.riskBudget.toFixed(2)+' '+(m.currency||''));
      const budget=window.CPSmart.budget;
      if(!cx.replay()&&budget&&Date.now()-budget.at<30000)line('section','Demo · '+budget.left.toFixed(2)+' '+budget.currency+' to daily block, before stop and pending risk.');
      const obstacles=list.filter(v=>v!==d&&!v.hid&&supported(v)&&!plan(v)).map(v=>inspect(v,b,cx.sec())).filter(v=>v&&!v.dead&&v.side===-s.side&&s.side*((s.side>0?v.lo:v.hi)-d.p1)>0&&s.side*((s.side>0?v.lo:v.hi)-d.p2)<0);
      if(obstacles.length)line('section',obstacles.length+' opposing levels before target.');
    }
    line('section','Average range (ATR 14) · '+cx.fmt(s.unit));
    el('summary').textContent=targets?'Extension targets · 20 bars':'Similar levels in this chart';
    if(targets){
      line('article','Confirmed swing patterns with a pullback. Targets already reached by confirmation are excluded. Fewer than 20 samples show counts only.');
      for(const row of targets)line('article',row.name+' · '+row.hits+'/'+row.n+(row.n>=MIN_TESTS?' reached ('+Math.round(row.hits*100/row.n)+'%)':''),row.id===s.level?'b':'p');
    }else if(!h.n)line('article','No comparable first returns to '+comparison(s)+' in these bars.');
    else{
      if(h.n<MIN_TESTS)line('article','Waiting for '+MIN_TESTS+' past tests to show a rate.');
      line('article',h.n+' first tests · '+h.reject+' rejections · '+h.breaks+' breaks · '+(h.n-h.reject-h.breaks)+' unresolved','b');
      if(s.kind==='reg'&&s.level)line('article',h.reverted+'/'+h.n+' returned to the projected centre within 10 bars.');
      if(['session','prev','opening','w','liq'].includes(s.kind))line('article',h.continued+' continued 1 ATR after a closing break and '+h.reclaims+' closed back through first, within the same 10 bars.');
      if(studyNames[s.kind]||s.kind==='w')line('article',h.sweeps+' swept through and closed back on the first test.');
      line('article','First returns within 32 bars to '+comparison(s)+' on this chart. A rejection means a move away of 1 ATR from the touch close within 10 bars. A close through the far edge wins ties. All tests count, including '+h.instant+' immediate breaks. This describes past first tests, not the odds of the next touch.');
      if(h.held){
        line('article','After '+h.held+' tests that held at the touch close, the average best move was '+h.move.toFixed(2)+' ATR'+(h.reject?' · Rejections took '+h.delay.toFixed(1)+' bars on average':''));
        line('article',h.hits.map((v,i)=>(i+1)+'R  '+v+'/'+h.held).join('     ·     '),'b');
        line('article','R uses '+(metrics?'your stop in ATR':'1 ATR')+'. Stop first on ties ('+h.ties+'). No fees or spread.');
      }
    }
  }
  }
  render();
  el('fieldset').hidden=pos;
  if(d.type!=='r')for(const v of ['ny','london'])el('option[value="'+v+'"]').remove();
  el('fieldset select').value=opt.alert||'';
  for(const field of panel.querySelectorAll('input')){
    field.checked=!!opt[field.name];
    field.parentElement.hidden=field.name==='group'&&(d.type!=='r'||!!d.zone)||field.name==='fade'&&pos;
  }
  el('button[value=off]').hidden=!d.smart;
  el('button[value=save]').textContent=d.smart?'Save changes':'Enable Smart';
  panel.onkeydown=e=>e.stopPropagation();
  panel.onclose=()=>{
    if(panel.returnValue==='save')save({since,tf,...(level!=null?{level}:{}),alert:el('fieldset select').value,...Object.fromEntries([...panel.querySelectorAll('input:checked')].map(f=>[f.name,f.name==='local'?tf:true]))});
    if(panel.returnValue==='off')save(null);
    panel.remove();
  };
  (document.fullscreenElement||document.body).append(panel);panel.showModal();
}
function summary(market,side){
  opinions.set(market,{side,at:Date.now()});
  for(const [cx,s] of contexts)if(cx.el.isConnected&&cx.visible()&&!cx.replay()&&cx.market()===market&&s.distance<=2){
    return (s.mix?mixText(s.mix)+' · ':'')+(side&&s.side!==side?'Opposing ':'Nearby ')+(s.side>0?'support ':'resistance ')+cx.fmt(s.side>0?s.hi:s.lo)+' · '+cx.interval()+' · '+s.state;
  }
  return '';
}
window.CPSmart={studyNames,pickStudy,create:(cx,kind,time)=>makeZone(kind,read(cx),time,cx.interval(),cx.sec()),supported,open,prepare,paint,summary,get:(cx,d)=>frames.get(cx)?.map.get(d)};
})();

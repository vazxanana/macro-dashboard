import fs from 'node:fs';
import assert from 'node:assert/strict';
import {combine} from './cross.mjs';
import {slice} from './periods.mjs';


function describe(b,i,side){
  if(i==null||i<100)return {};
  const f={};
  for(const n of [8,10,12,14,16]){
    let count=0;
    for(let j=i;j>i-8;j--){
      const prior=b.slice(j-n,j),bar=b[j];
      const level=side>0?Math.min(...prior.map(x=>x.low)):Math.max(...prior.map(x=>x.high));
      if(side>0?bar.low<level&&bar.close>level:bar.high>level&&bar.close<level)count++;
      const span=i-j+1;
      if([4,6,8].includes(span))f[n+'_'+span]=count;
    }
  }
  return f;
}
const fixture=Array.from({length:120},()=>({high:3,low:1,close:2}));
fixture[112].low=0;
fixture[117].low=-1;
assert.equal(describe(fixture,117,1)['12_6'],2);
assert.equal(describe(fixture,117,1)['12_4'],1);
assert.equal(describe(fixture,117,-1)['12_6'],0);

import {dollar} from './cross.mjs';
function comparator(gold){
  const read=k=>new Map(JSON.parse(fs.readFileSync('history/research/daily/'+k+'.json','utf8')).rows.map(r=>[r[0],r[4]]));
  const own=read(gold?'xau':'nas100');
  const keys=gold?['eurusd','usdjpy','gbpusd','usdcad','usdsek','usdchf']:['spx500'];
  const series=keys.map(read),pairs=[];
  for(const [t,p] of own){
    if([0,6].includes(new Date(t*1000).getUTCDay()))continue;
    const values=series.map(a=>a.get(t));
    if(!values.every(v=>v>0))continue;
    const c=gold?dollar(Object.fromEntries(keys.map((k,i)=>[k,values[i]]))):values[0];
    pairs.push({t,p,c});
  }
  pairs.sort((a,b)=>a.t-b.t);
  return (time,side)=>{
    const i=pairs.findLastIndex(x=>x.t+86400<=time);
    if(i<5||time-pairs[i].t>5*86400)return {};
    const v={};
    for(const n of [1,3,5]){
      v['own'+n]=side*Math.sign(pairs[i].p-pairs[i-n].p);
      v['other'+n]=(gold?-1:1)*side*Math.sign(pairs[i].c-pairs[i-n].c);
    }
    return v;
  };
}
const clock=zone=>new Intl.DateTimeFormat('en-GB',{timeZone:zone,hourCycle:'h23',hour:'2-digit',minute:'2-digit'});
const uk=clock('Europe/London'),us=clock('America/New_York');
function minutes(fmt,t){
  const [h,m]=fmt.format(t*1000).split(':').map(Number);
  return h*60+m;
}
function levels(bars){
  const state=[{},{}];
  return bars.map(b=>{
    const d=Math.floor(b.time/86400);
    return [d,Math.floor((d+3)/7)].map((key,i)=>{
      const s=state[i];
      if(s.key!==key){s.prev=s.cur;s.cur={hi:-Infinity,lo:Infinity};s.key=key;}
      s.cur.hi=Math.max(s.cur.hi,b.high);s.cur.lo=Math.min(s.cur.lo,b.low);
      return s.prev;
    });
  });
}
function features(b,i,prior,t){
  if(i==null||i<100)return {};
  const side=t.side,risk=Math.abs(t.entry-t.stop),f=describe(b,i,side);
  for(const [k,v] of prior[i].entries())if(v)f[k?'week':'day']=side*((side>0?v.hi:v.lo)-t.entry)/risk;
  const avg=n=>b.slice(i-n+1,i+1).reduce((a,x)=>a+x.high-x.low,0)/n;
  f.vol=avg(12)/avg(96);
  for(const n of [6,12]){
    let trend=0,last=0,flip=0,gap=0;
    for(let j=i-35;j<=i;j++){
      const window=b.slice(j-n,j),bar=b[j];
      const dir=bar.close>Math.max(...window.map(x=>x.high))?1:bar.close<Math.min(...window.map(x=>x.low))?-1:0;
      if(dir){
        if(j>i-6){last=dir;if(trend===-dir)flip=dir;}
        trend=dir;
      }
      if(j>i-n&&bar.time-b[j-2].time===600){
        if(bar.low>b[j-2].high)gap=1;
        if(bar.high<b[j-2].low)gap=-1;
      }
    }
    f['bos'+n]=side*last;f['flip'+n]=side*flip;f['gap'+n]=side*gap;
  }
  return f;
}
if(process.argv[2]){
  const compare=comparator(process.argv[2]==='gold');
  await slice(process.argv[2],Number(process.argv[3]),(rows,raw,bars)=>{
    const at=new Map(bars.map((b,i)=>[b.time+300,i])),prior=levels(bars);
    for(const x of rows){
      const t=raw.get(x.id),time=t.log[0].t;
      assert.ok(time<=x.t);
      x.direction=t.side;
      if(x.net!=null) x.record={...t,r0:Math.abs(t.entry-t.stop),id:'v3-'+t.id};
      x.f={...features(bars,at.get(time),prior,t),...compare(time,t.side),london:minutes(uk,x.t)-480,ny:minutes(us,x.t)-570};
    }
  });
  process.exit(0);
}
const years=Array.from({length:12},(_,i)=>2015+i);
const data=years.map(y=>['gold','nasdaq'].map(m=>JSON.parse(fs.readFileSync('periods-'+m+'-'+y+'.json'))));
assert.equal(new Set(data.flat().map(x=>x.vix)).size,1);

// Maintain the same underlying opportunities for every policy, even when paused.
function annotate(groups,mult){
  const closed=groups.flat().filter(x=>x.net!=null).sort((a,b)=>a.end-b.end||a.id.localeCompare(b.id));
  const history=new Map();
  let i=0;
  const keys=x=>[x.market,x.rule+'_'+x.direction,x.rule];
  return groups.map(rows=>[...rows].sort((a,b)=>a.t-b.t).map(x=>{
    while(i<closed.length&&closed[i].end<x.t){
      const y=closed[i++];
      assert.ok(y.end>=y.t);
      for(const k of keys(y)){
        const h=history.get(k)||[];
        h.push(y.net-(mult-1)*y.cost);
        if(h.length>80)h.shift();
        history.set(k,h);
      }
    }
    const sums=keys(x).map(k=>{
      const h=history.get(k)||[];
      return Object.fromEntries([10,15,20,30,40,60,80].map(n=>[n,h.length<n?null:h.slice(-n).reduce((a,b)=>a+b,0)]));
    });
    return {...x,sums};
  }));
}


function measure(g,m,a=[]){
  const v=combine(g,1,a),p=m===1?v.ordinary:v.double;
  return [v.n,p.net,p.dd];
}

const families={session:{},liquidity:{},structure:{},macro:{},volatility:{}};
const {session,liquidity,structure,macro,volatility}=families;
for(const k of ['london','ny'])for(const n of [15,30,60]){
  session[k+n]=f=>!(f[k]>=-n&&f[k]<n);
}
for(const k of ['day','week']){
  for(const n of [.5,1,2])liquidity[k+n]=f=>!(f[k]>=0&&f[k]<n);
  liquidity[k+'Broken']=f=>!(f[k]<0);
}
for(const n of [6,12]){
  for(const k of ['bos','flip','gap'])structure[k+n]=f=>!(f[k+n]<0);
  structure['joint'+n]=f=>!(f['bos'+n]<0&&f['gap'+n]<0);
}
for(const n of [1,3,5])for(const market of ['gold','nasdaq']){
  macro[market+'Conflict'+n]=(f,x)=>x.market!==market||!(f['own'+n]>0&&f['other'+n]<0);
  macro[market+'Weak'+n]=(f,x)=>x.market!==market||!(f['own'+n]<0&&f['other'+n]<0);
}
for(const n of [.5,.7,.9])volatility['quiet'+n]=f=>!(f.vol<n);
for(const n of [1.5,2,2.5])volatility['shock'+n]=f=>!(f.vol>n);
for(const sample of ['books','matched']){
  const groups=data.map(pair=>pair.flatMap((s,i)=>s[sample][i?'base':'stoch_21_90'].map(j=>s.rows[j]).filter(x=>i||x.hour!==6)));

  const runs=[1,2].map(m=>annotate(groups,m).map(xs=>xs.filter(x=>!(x.sums[0][20]<0)&&!(x.f['12_6']>=2))));
  const rows=runs[0].flat();
  console.log('COVER '+JSON.stringify([sample,rows.length,...['vol','day','week','own1','other5'].map(k=>rows.filter(x=>!Number.isFinite(x.f[k])).length)]));
  function score(id,policy){
    const results=runs.map((r,i)=>{
      const m=i+1,g=r.map(xs=>xs.filter(x=>Object.entries(policy).every(([k,v])=>families[k][v](x.f,x))));
      return {train:measure(g.slice(0,6),m),recent:measure(g.slice(6),m),full:measure(g,m),
        blocks:[[0,3],[3,6],[6,8],[8,10],[10,12]].map(([a,b])=>measure(g.slice(a,b),m)[1]),years:g.map(xs=>measure([xs],m)[1])};
    });
    const row={sample,id,policy,normal:results[0],stress:results[1]};
    console.log('CONTEXT '+JSON.stringify(row));
    return row;
  }
  const base=score('control',{});
  if(sample==='books'){
    assert.equal(base.normal.recent[1],378.75782);
    assert.equal(base.stress.recent[1],275.47503);
  }
  const choices={};
  for(const [k,v] of Object.entries(families)){
    const list=Object.keys(v).map(key=>score(k+'/'+key,{[k]:key}));
    const eligible=list.filter(x=>x.normal.train[0]>=.75*base.normal.train[0]&&x.normal.train[2]<=base.normal.train[2]);
    Object.assign(choices,[base,...eligible].sort((a,b)=>b.stress.train[1]-a.stress.train[1])[0].policy);
  }
  score('combined',choices);
  for(const k of Object.keys(choices)){
    const p={...choices};delete p[k];score('omit/'+k,p);
  }
}

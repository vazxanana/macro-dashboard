import fs from 'node:fs';
import assert from 'node:assert/strict';
import {aggregate} from './oscillators.mjs';
import {review} from './trend-volume.mjs';
import {combine} from './cross.mjs';
import {variation} from './intraday.mjs';

const round=x=>+x.toFixed(5);
export function band(bars,rows,minutes,n=20,hourPeriod=50) {
  const map=new Map(), mids=[];
  let i=-1,upper,lower,mid,higher,trend=0,atr=0,f;
  for(const x of [...rows].sort((a,b)=>a.t-b.t)){
    while(i+1<bars.length && bars[i+1][0]+minutes*60<=x.t){
      const [,c,h,l]=bars[++i],p=i?bars[i-1][1]:c;
      const ema=(old,value)=>i?old+2/(n+1)*(value-old):value;
      upper=ema(upper,h);lower=ema(lower,l);mid=ema(mid,c);
      higher=i?higher+2/(hourPeriod+1)*(c-higher):c;
      mids.push(mid);
      atr+=(Math.max(h,p)-Math.min(l,p)-atr)/Math.min(i+1,14);
      if(i<50)continue;
      const old=trend;
      if(c>upper&&mid>mids[i-3])trend=1;
      else if(c<lower&&mid<mids[i-3])trend=-1;
      else if((trend===1&&c<lower)||(trend===-1&&c>upper))trend=0;
      f={c,h,l,trend,old,upper,lower,mid,atr,higher};
    }
    if(i<50||x.t-bars[i][0]>=minutes*120)continue;
    const {c,h,l,old,upper:u,lower:b}=f,s=x.direction;
    let path=0;
    for(let j=i-n+1;j<=i;j++)path+=Math.abs(bars[j][1]-bars[j-1][1]);
    const er=path?Math.abs(c-bars[i-n][1])/path:0;
    const pull=old===trend&&trend!==0&&(trend>0?l<=u&&c>u:h>=b&&c<b);
    const closePos=h>l?s*((c-l)/(h-l)-0.5):0;
    map.set(x,{er,trend:s*trend,pull:pull?s*trend:0,htf:s*Math.sign(c-higher),
      inside:c<=u&&c>=b,stretch:atr?s*(c-mid)/atr:0,closePos,
      failed:s>0?h>u&&c<u:l<b&&c>b});
  }
  return map;
}
const rules={
  efficiency:{
    flat:f=>f.er<0.10,chop:f=>f.er<0.25,fast:f=>f.er>0.5,
    box:f=>f.er<0.25&&f.inside,
    weak:f=>f.er<0.25&&f.closePos<0,
    noise:f=>f.er<0.15&&f.trend<0
  },
  pullback:{
    against:f=>f.pull<0,confirmed:f=>f.pull<0&&f.er>=0.25,
    strong:f=>f.pull<0&&f.closePos<=-0.1,
    rejection:f=>f.failed&&f.closePos<0,
    chase:f=>f.stretch>1.5&&f.pull===0,
    late:f=>f.stretch>1.5&&f.er>0.5
  },
  hourly:{
    conflict:(f,h)=>f.trend<0&&h.htf<0,
    recovery:(f,h)=>f.pull<0&&h.htf<0,
    trap:(f,h)=>f.failed&&h.htf<0,
    exhausted:(f,h)=>f.stretch>1.5&&h.htf<0,
    sideways:(f,h)=>f.er<0.25&&h.htf<0,
    rejection:(f,h)=>f.closePos< -0.3&&h.htf<0&&f.trend<0
  }
};
function score(groups,out=[]){
  const r=combine(groups,1,out);
  return [r.n,r.ordinary.net,r.ordinary.dd,r.double.net,r.double.dd];
}
export function study(selected,data){
  const fields=new Map(selected.flat().map(x=>[x,{}]));
  for(const market of ['gold','nasdaq']){
    const {closes}=JSON.parse(fs.readFileSync('ema-'+market+'.json'));
    const rows=[...fields.keys()].filter(x=>x.market===market);
    for(const m of [5,15,60]){
      const values=band(aggregate(closes,m),rows,m);
      for(const x of rows)fields.get(x)[m]=values.get(x);
    }
  }
  const gold=selected.flat().filter(x=>x.market==='gold');
  const {closes}=JSON.parse(fs.readFileSync('ema-gold.json'));
  const m15=aggregate(closes,15),hour=aggregate(closes,60);
  const hourly=[40,50,60].map(len=>[len,band(hour,gold,60,20,len)]);
  review(selected,data,true,simulate=>{
    const base=[],control=simulate(()=>false);
    const full=score(control,base),train=score(control.slice(0,4)),recent=score(control.slice(4));
    const years=control.map(g=>score([g])[1]);
    console.log(JSON.stringify({full,train,recent,years}));
    const checks=[];
    for(const [family,tests] of Object.entries(rules)){
      const options=[];
      for(const [key,gate] of Object.entries(tests))for(const m of [5,15])for(const market of ['gold','nasdaq','both']){
        const skip=x=>{
          const f=fields.get(x);
          return (market==='both'||x.market===market)&&f[m]&&(family!=='hourly'||f[60])&&gate(f[m],f[60]);
        };
        const groups=simulate(skip),early=score(groups.slice(0,4));
        const wins=groups.slice(0,4).filter((g,i)=>score([g])[1]>years[i]).length;
        const pass=wins>=3&&early[0]>=train[0]*0.8&&early[1]>train[1]&&early[2]<=train[2]&&early[3]>train[3]&&early[4]<=train[4];
        options.push({key,m,market,groups,early,wins,pass});
      }
      const chosen=options.filter(x=>x.pass).sort((a,b)=>b.early[3]-a.early[3])[0];
      for(const x of options){
        const {groups,...meta}=x,picks=[];
        const result=score(groups,picks),before=new Set(base),after=new Set(picks);
        const blocks=Array(24).fill(0);
        for(const [sign,trades] of [[1,picks],[-1,base]])for(const t of trades){
          const d=new Date(t.t*1000);
          blocks[(d.getUTCFullYear()-2021)*4+Math.floor(d.getUTCMonth()/3)]+=sign*t.net;
        }
        const norm=Math.hypot(...blocks);
        checks.push({family,chosen:x===chosen,unit:blocks.map(b=>norm>1e-8?b/norm:0)});
        console.log(JSON.stringify({family,...meta,chosen:x===chosen,result,later:score(groups.slice(4)),
          removed:base.filter(v=>!after.has(v)).length,added:picks.filter(v=>!before.has(v)).length,
          delta:groups.map((g,i)=>round(score([g])[1]-years[i])),interval:x.pass?variation(base,picks):undefined}));
      }
    }

    // Apply the same quarter sign flips to every policy in this screen.
    let seed=2031;
    const maxima=Array.from({length:20000},()=>{
      const signs=Array.from({length:24},()=>{
        seed=(Math.imul(seed,1664525)+1013904223)>>>0;
        return seed>=2147483648?1:-1;
      });
      return Math.max(...checks.map(p=>p.unit.reduce((s,x,i)=>s+x*signs[i],0)));
    });
    for(const {family,unit,chosen} of checks)if(chosen){
      const t=unit.reduce((a,b)=>a+b,0);
      console.log(JSON.stringify({screen:family,adjusted:round((1+maxima.filter(v=>v>=t-1e-10).length)/20001)}));
    }
    for(const len of [16,18,20,22,24]){
      const local=band(m15,gold,15,len);
      for(const [h,context] of hourly){
        const groups=simulate(x=>local.has(x)&&context.has(x)&&rules.hourly.trap(local.get(x),context.get(x)));
        const picks=[],result=score(groups,picks);
        const old=new Set(base),now=new Set(picks);
        const removed=base.filter(x=>!now.has(x)),added=picks.filter(x=>!old.has(x));
        const changes=[...removed.map(x=>-x.net),...added.map(x=>x.net)].sort((a,b)=>b-a);
        const delta=groups.map((g,i)=>round(score([g])[1]-years[i]));
        console.log(JSON.stringify({len,h,result,later:score(groups.slice(4)),delta,
          removed:removed.length,added:added.length,
          lessTopThree:round(result[1]-full[1]-changes.slice(0,3).reduce((a,b)=>a+b,0)),
          lessBestYear:round(result[1]-full[1]-Math.max(...delta))}));
      }
    }
  });
}

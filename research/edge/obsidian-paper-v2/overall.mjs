import assert from 'node:assert/strict';
import fs from 'node:fs';
import {aggregate} from './oscillators.mjs';
import {band} from './band-study.mjs';
import {levels} from './range-study.mjs';
import {review} from './trend-volume.mjs';
import {combine} from './cross.mjs';
import {variation} from './intraday.mjs';

const round=x=>+x.toFixed(5);
const lengths=[12,14,16,18,20,22,24], hours=[40,50,60,70,80];
export function mask(a,b,gold){
  if(gold)return b?.z>1?4:0;
  return (a?.opposite&&a.z> -0.5?1:0)|(b?.z>0.5&&b.prior<=0.5?2:0);
}
export function features(rows,lag,windows=false){
  const table=new Map();
  for(const market of ['gold','nasdaq']){
    const {closes}=JSON.parse(fs.readFileSync('ema-'+market+'.json'));
    const original=rows.filter(x=>x.market===market);
    const probes=original.map(x=>({t:x.t-lag,direction:x.direction}));
    const gold=market==='gold';
    const m15=gold?aggregate(closes,15):[],h1=gold?aggregate(closes,60):[];
    const local=gold?lengths.map(n=>band(m15,probes,15,n)):[];
    const hourly=gold?hours.map(n=>band(h1,probes,60,20,n)):[];
    probes.forEach((x,i)=>{
      const a=levels(closes,x.t,x.direction,'NY',15),b=levels(closes,x.t,x.direction,'NY',30);
      const hits=new Set();
      local.forEach((m,j)=>hourly.forEach((h,k)=>{
        if(m.get(x)?.failed&&h.get(x)?.htf<0)hits.add(lengths[j]+'/'+hours[k]);
      }));
      const ranges={};
      if(windows)for(const window of [10,15,20,25,30,35,40])
        ranges[window]=levels(closes,x.t,x.direction,'NY',window);
      table.set(original[i],{hits,bits:mask(a,b,gold),ranges});
    });
  }
  return table;
}
export function measure(groups){
  const rows=[];
  const r=combine(groups,1,rows);
  return {n:r.n,net:r.ordinary.net,dd:r.ordinary.dd,stress:r.double.net,stressDD:r.double.dd,rows};
}
const ratio=r=>r.stress/r.stressDD;
const metrics=({rows,...s})=>s;
export function study(selected,data){
  const tables=[0,300].map(lag=>features(selected.flat(),lag,true));
  review(selected,data,true,simulate=>{
    const base=simulate(()=>false),control=measure(base);
    assert.equal(control.net,483.17254);
    const years=base.map(g=>measure([g]));
    const candidates=[];
    const variants=['off',...lengths.flatMap(n=>hours.map(h=>n+'/'+h))];
    const run=(table,pair,bits)=>simulate(x=>{
      const f=table.get(x);
      return f.hits.has(pair)||!!(f.bits&bits);
    });
    for(const pair of variants)for(let bits=0;bits<8;bits++){
      const groups=tables.map(t=>run(t,pair,bits));
      const [normal,lag]=groups.map(measure);
      const label=pair+' '+['A','B','C'].filter((_,i)=>bits&(1<<i)).join('');
      if(label==='20/50 ABC')assert.equal(normal.net,531.99083);
      const each=groups[0].map(g=>measure([g]));
      const delta=each.map((x,i)=>round(x.net-years[i].net));
      const omitted=groups.map(gs=>gs.map((_,i)=>measure(gs.filter((_,j)=>j!==i))));
      const worst=round(Math.min(...omitted.flat().map(ratio)));
      const floor=round(Math.min(...omitted[0].map((x,i)=>x.net-control.net+years[i].net)));
      const eligible=[normal,lag].every(x=>x.net>control.net&&x.dd<=control.dd&&x.stress>control.stress&&x.stressDD<=control.stressDD)&&
        delta.every(x=>x>0)&&normal.n>=0.9*control.n;
      candidates.push({label,normal:metrics(normal),lag:metrics(lag),delta,eligible,worst,floor,
        recent:metrics(measure(groups[0].slice(4))),training:metrics(measure(groups[0].slice(0,4)))});
    }
    for(const x of candidates)console.log(JSON.stringify(x));
    const best=candidates.filter(x=>x.eligible).sort((a,b)=>b.worst-a.worst||ratio(b.training)-ratio(a.training)||b.normal.net-a.normal.net)[0];
    const peak=[...candidates].sort((a,b)=>b.normal.net-a.normal.net)[0];
    const earlier=[...candidates].sort((a,b)=>ratio(b.training)-ratio(a.training))[0];
    for(const pair of ['16/60','18/60','16/70','18/70']){
      for(const a of [10,15,20])for(const b of [25,30,35])for(const c of [25,30,35]){
        const buckets=tables.map(table=>simulate(x=>{
          const {ranges,hits}=table.get(x);
          return hits.has(pair)||!!mask(ranges[a],ranges[x.market==='gold'?c:b],x.market==='gold');
        }));
        const normal=measure(buckets[0]),lag=measure(buckets[1]);
        const delta=buckets[0].map((g,i)=>round(measure([g]).net-years[i].net));
        console.log(JSON.stringify({pair,a,b,c,normal:metrics(normal),lag:metrics(lag),delta,
          later:metrics(measure(buckets[0].slice(4)))}));
      }
    }
    for(const c of new Set([best,peak,earlier].filter(Boolean))){
      const [pair,letters]=c.label.split(' ');
      const bits=['A','B','C'].reduce((n,k,i)=>n+(letters.includes(k)?1<<i:0),0);
      const result=measure(run(tables[0],pair,bits));
      const old=new Set(control.rows),now=new Set(result.rows);
      const removed=control.rows.filter(x=>!now.has(x)),added=result.rows.filter(x=>!old.has(x));
      const months=new Map();
      for(const row of result.rows){
        const m=new Date(row.end*1000).toISOString().slice(0,7);
        months.set(m,(months.get(m)||0)+row.net);
      }
      console.log(JSON.stringify({selection:c.label,best:c===best,peak:c===peak,earlier:c===earlier,
        removed:removed.length,added:added.length,worstMonth:round(Math.min(...months.values())),
        interval:variation(control.rows,result.rows)}));
    }
  });
}

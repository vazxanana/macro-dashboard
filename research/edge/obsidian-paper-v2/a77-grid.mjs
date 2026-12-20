import fs from 'node:fs';
import assert from 'node:assert/strict';
import {prep,toArrays,simulate4,atrPct} from '../auto-researcher/engine.mjs';
import {features,measure} from './overall.mjs';
import {review} from './trend-volume.mjs';
import {nights} from './cad-slot.mjs';
import {vote} from './intraday.mjs';
const round=x=>+x.toFixed(4);
export function windowOK(t,from,to){
  const h=t%86400/3600;
  return h>=from&&h<to;
}
export function study(selected,data){
  const {closes}=JSON.parse(fs.readFileSync('ema-nasdaq.json'));
  const {leads}=JSON.parse(fs.readFileSync(new URL('../auto6-leads-holdout/leads.json',import.meta.url)));
  const table=features(selected.flat(),0);
  review(selected,data,true,simulate=>{
    const skip=x=>table.get(x).bits!==0||table.get(x).hits.has('16/70');
    const base=simulate(skip),ref=measure(base);
    assert.equal(ref.net,534.41888);
    const years=base.map(g=>measure([g]).net);
    function report(key,delta,groups){
      const {rows,...m}=measure(groups);
      const annual=groups.map((g,i)=>round(measure([g]).net-years[i]));
      const {rows:_,...early}=measure(groups.slice(0,4));
      console.log(JSON.stringify({key,delta,...m,annual,early,added:rows.filter(x=>x.market==='supplement').length}));
    }
    for(const delta of [0,-.5,.5]){
      const D=prep(toArrays(closes.map(([t,c,h,l],i)=>({t,c,h,l,o:i?closes[i-1][1]+delta:c}))),'nas100');
      D.sec=300;D.tf='5m';D.costRel=.000027;
      const p=atrPct(D);
      for(const hold of [96,48,24])for(const rr of [0,2]){
        const g={...leads.find(x=>x.id==='A77').g,hold,rr},rows=base.map(()=>[]);
        simulate4({'5m':D},g,D.t.findIndex(t=>t>=Date.UTC(2021,0,1)/1000),D.n,false,x=>{
          const {fi,j,i,side,R,dist}=x,t=D.t[fi],end=D.t[j]+300;
          if(t!==D.t[i]+300||fi+g.hold>=D.n)return;
          const fin=side>0?nights(t,end)*.62/dist:0;
          rows[new Date(t*1000).getUTCFullYear()-2021].push({id:'A77',market:'supplement',t,end,side,p:p[i],net:R-fin,cost:D.costRel*D.c[i]/dist+fin});
        });
        for(const [from,to] of [[0,6],[6,12],[0,12],[8,16],[12,18],[0,24]])for(const vol of [.3,.5,.7])for(const size of [.5,.75,1]){
          const mixed=base.map((g,i)=>g.concat(rows[i].filter(x=>windowOK(x.t,from,to)&&x.p<=vol)
            .map(x=>({...x,net:x.net*size,cost:x.cost*size}))));
          report(['add',hold,rr,from,to,vol,size].join('/'),delta,mixed);
        }
        if(hold!==96||rr!==0)continue;
        for(const from of [7,8,9])for(const to of [15,16,17])for(const vol of [.2,.25,.3,.35,.4])for(const size of [.33,.4,.5,.6]){
          const mixed=base.map((g,i)=>g.concat(rows[i].filter(x=>windowOK(x.t,from,to)&&x.p<=vol)
            .map(x=>({...x,net:x.net*size,cost:x.cost*size}))));
          report(['near',from,to,vol,size].join('/'),delta,mixed);
          if(from===8&&to===16&&vol===.3&&size===.5){
            const m=measure(mixed),set=new Set(m.rows);
            const removed=ref.rows.filter(x=>!set.has(x)),added=m.rows.filter(x=>x.market==='supplement');
            const contributions=added.map(x=>x.net).concat(removed.map(x=>-x.net)).sort((a,b)=>b-a);
            const quarter=Array(24).fill(0);
            for(const x of added.concat(removed)){
              const d=new Date(x.t*1000);
              quarter[4*(d.getUTCFullYear()-2021)+Math.floor(d.getUTCMonth()/3)]+=x.market==='supplement'?x.net:-x.net;
            }
            console.log(JSON.stringify({sensitivity:delta,removed:removed.length,top3:contributions.slice(0,3),quarter:quarter.map(round)}));
          }
        }
        for(const vol of [.3,.5,.7])for(const minutes of [30,60,120,240,480]){
          const pairs=rows.flat().filter(x=>x.p<=vol).map(x=>[x.t,x.side]);
          for(const sign of [-1,1]){
            const flags=new Set(selected.flat().filter(x=>x.market==='nasdaq'&&vote(pairs,x.t,minutes*60)*x.direction===sign));
            report(['skip',vol,minutes,sign].join('/'),delta,simulate(x=>skip(x)||flags.has(x)));
          }
        }
      }
    }
  });
}

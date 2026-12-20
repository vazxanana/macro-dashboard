import fs from 'node:fs';
import {prep,toArrays,simulate4} from '../auto-researcher/engine.mjs';
import {features,measure} from './overall.mjs';
import {review} from './trend-volume.mjs';
import {nights} from './cad-slot.mjs';
const round=x=>+x.toFixed(4);
export function study(selected,data){
  const {closes}=JSON.parse(fs.readFileSync('ema-nasdaq.json'));
  const {leads}=JSON.parse(fs.readFileSync(new URL('../auto6-leads-holdout/leads.json',import.meta.url)));
  const table=features(selected.flat(),0);
  review(selected,data,true,simulate=>{
    const base=simulate(x=>table.get(x).bits!==0||table.get(x).hits.has('16/70'));
    for(const delta of [0,-.5,.5]){
      // Proxy only. No opens in frozen M5 data. Never infer the open from the current high or low.
      const D=prep(toArrays(closes.map(([t,c,h,l],i)=>({t,c,h,l,o:i?closes[i-1][1]+delta:c}))),'nas100');
      D.sec=300;D.tf='5m';D.costRel=.000027;
      for(const id of ['A68','A77']){
        const g=leads.find(x=>x.id===id).g,rows=base.map(()=>[]);
        simulate4({'5m':D},g,D.t.findIndex(t=>t>=Date.UTC(2021,0,1)/1000),D.n,false,x=>{
          const {fi,j,i,side,R,dist}=x,t=D.t[fi],end=D.t[j]+300;
          if(t!==D.t[i]+300||fi+g.hold>=D.n) return;
          const fin=side>0?nights(t,end)*.62/dist:0;
          rows[new Date(t*1000).getUTCFullYear()-2021].push({id,market:'supplement',t,end,net:R-fin,cost:D.costRel*D.c[i]/dist+fin});
        });
        for(const cutoff of [24,12])for(const size of [1,.5,.25]){
          const mixed=base.map((g,i)=>g.concat(rows[i].filter(x=>x.t%86400<cutoff*3600)
            .map(x=>({...x,net:x.net*size,cost:x.cost*size}))));
          const m=measure(mixed),ref=measure(base);
          console.log(JSON.stringify({id,delta,cutoff,size,n:m.n,net:m.net,dd:m.dd,stress:m.stress,stressDD:m.stressDD,
            added:m.rows.filter(x=>x.id===id).length,change:round(m.net-ref.net),
            annual:mixed.map((g,i)=>round(measure([g]).net-measure([base[i]]).net))}));
        }
      }
    }
  });
}

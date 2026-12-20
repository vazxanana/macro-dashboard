import fs from 'node:fs';
import assert from 'node:assert/strict';
import {features,measure} from './overall.mjs';
import {review} from './trend-volume.mjs';
const read=f=>JSON.parse(fs.readFileSync(new URL('../usdcad-auto6-exec/'+f+'.json',import.meta.url)));
const round=x=>+x.toFixed(4);
const year=t=>new Date(t*1000).getUTCFullYear();
export function proxy(o,windows,mode){
  const side=o.midR+.00007/o.D>0?'t':'s';
  const hits=windows.filter(([id,a,b])=>id.startsWith(o.id+'|'+side)&&a<o.deadEnd&&b>o.ts);
  if(o.timeExit||mode==='deadline'||!hits.length)return o.deadEnd;
  const t=mode==='first'?Math.min(...hits.map(x=>x[1]))+300:Math.max(...hits.map(x=>x[2]));
  return Math.min(o.deadEnd,Math.max(o.ts+900,Math.ceil(t/900)*900));
}
export function nights(start,end){
  let n=0;
  for(let t=Math.floor(start/86400)*86400+22*3600;t<=end;t+=86400){
    const d=new Date(t*1000).getUTCDay();
    if(t>start&&d>0&&d<6)n+=d===5?3:1;
  }
  return n;
}
export function study(selected,data){
  const orders=read('orders'),spans=[1,2].flatMap(i=>read('fills-'+i).fills.USDCAD);
  assert.equal(orders.length,974);
  assert.equal(spans.length,6827);
  const table=features(selected.flat(),0);
  review(selected,data,true,simulate=>{
    const live=simulate(()=>false),balanced=simulate(x=>table.get(x).bits!==0||table.get(x).hits.has('16/70'));
    assert.equal(measure(balanced).net,534.41888);
    for(const mode of ['first','last','deadline']){
      const cad=orders.map(o=>{
        const end=proxy(o,spans,mode),fin=nights(o.ts,end)*.00005/o.D;
        return {market:'usdcad',id:o.id,t:o.ts,end,net:o.midR-fin,cost:.00007/o.D+fin,lead:o.lead};
      });
      for(const [name,book] of Object.entries({live,balanced}))for(const lead of ['c1','c2']){
        const groups=book.slice(4),base=measure(groups);
        const fx=cad.filter(x=>x.lead===lead);
        const mixed=groups.map((g,i)=>g.concat(fx.filter(x=>year(x.t)===2025+i)));
        const m=measure(mixed),accepted=new Set(m.rows);
        const lost=base.rows.filter(x=>!accepted.has(x));
        console.log(JSON.stringify({mode,name,lead,added:m.rows.filter(x=>x.market==='usdcad').length,
          lost:lost.length,lostNet:round(lost.reduce((s,x)=>s+x.net,0)),base:base.net,baseDD:base.dd,
          net:m.net,dd:m.dd,delta:round(m.net-base.net),stressDelta:round(m.stress-base.stress),stressDD:m.stressDD,
          annual:mixed.map((g,i)=>round(measure([g]).net-measure([groups[i]]).net))}));
      }
    }
  });
}

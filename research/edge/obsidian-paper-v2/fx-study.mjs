import fs from 'node:fs';
import assert from 'node:assert/strict';
import {readDaily} from './daily-context.mjs';
import {features,measure} from './overall.mjs';
import {review} from './trend-volume.mjs';
const day=86400,round=x=>+x.toFixed(5);
const symbols='eurusd gbpusd usdcad audusd nzdusd usdchf eurjpy gbpjpy audjpy cadjpy eurgbp euraud usdjpy'.split(' ');
export function signals(b,i){
  const {close:c,high:h,low:l}=b[i],p=b[i-1],r=h-l;
  const side=Math.sign(c-p.close),ibs=r?(c-l)/r:.5;
  const streak=side&&[1,2].every(k=>Math.sign(b[i-k].close-b[i-k-1].close)===side)?side:0;
  return {ibs:ibs>.8?-1:ibs<.2?1:0,streak:-streak,
    sweep:l<p.low&&h<=p.high&&c>p.low?1:h>p.high&&l>=p.low&&c<p.high?-1:0,
    break:c>p.high?1:c<p.low?-1:0};
}
function screen(){
  const all={};
  for(const sym of symbols){
    const bars=readDaily(sym),rows=[];
    all[sym]=new Map();
    for(let i=20;i<bars.length-1;i++){
      const b=bars[i],n=bars[i+1],s=signals(bars,i);
      all[sym].set(b.time+day,s);
      if(n.time<Date.UTC(2021,0,1)/1000||n.time>Date.UTC(2026,11,18)/1000||n.time!==b.time+day)continue;
      const cost=(sym.endsWith('jpy')?.01:.0001)*2;
      for(const [rule,d] of Object.entries(s))if(d)rows.push({rule,y:new Date(n.time*1000).getUTCFullYear(),gross:1e4*d*(n.close-n.open)/n.open,cost:1e4*cost/n.open});
    }
    for(const rule of ['ibs','streak','sweep','break']){
      const a=rows.filter(x=>x.rule===rule);
      const avg=(v,k=1)=>round(v.reduce((s,x)=>s+x.gross-k*x.cost,0)/v.length);
      console.log(JSON.stringify({sym,rule,n:a.length,train:avg(a.filter(x=>x.y<2025)),late:avg(a.filter(x=>x.y>=2025)),mean:avg(a),stress:avg(a,2),annual:Array.from({length:6},(_,i)=>avg(a.filter(x=>x.y===2021+i)))}));
    }
  }
  return all;
}
export function freeAt(orders,picks){
  const year=t=>new Date(t*1000).getUTCFullYear();
  return orders.filter(o=>!picks.some(x=>x.t<=o.ts&&(x.end??Infinity)>o.ts&&year(x.t)===year(o.ts)));
}
export function study(selected,data){
  const all=screen();
  const orders=JSON.parse(fs.readFileSync(new URL('../usdcad-auto6-exec/orders.json',import.meta.url)));
  assert.equal(orders.length,974);
  const tables=[0,300,600].map(l=>features(selected.flat(),l));
  review(selected,data,true,simulate=>{
    const run=(table,extra=()=>false)=>simulate(x=>{
      const f=table.get(x);
      return f.bits!==0||f.hits.has('16/70')||extra(x);
    });
    const refs=tables.map(t=>run(t));
    assert.equal(measure(refs[0]).net,534.41888);
    for(const [label,groups] of [['alone',[]],['live',simulate(()=>false)],['candidate',refs[0]]]){
      const picks=groups.flat();
      for(const lead of ['c1','c2']){
        const a=orders.filter(x=>x.lead===lead),free=freeAt(a,picks);
        const net=(v,k)=>round(v.reduce((s,x)=>s+x.midR-(k-1)*.00007/x.D,0)/v.length);
        const quarters=Array.from({length:8},(_,i)=>free.filter(x=>{
          const d=new Date(x.ts*1000);
          return (d.getUTCFullYear()-2025)*4+Math.floor(d.getUTCMonth()/3)===i;
        }));
        assert.equal(quarters.flat().length,free.length);
        const both=new Set(orders.filter(x=>x.lead!==lead).map(x=>x.ts));
        console.log(JSON.stringify({label,lead,n:a.length,same:a.filter(x=>both.has(x.ts)).length,free:free.length,
          positive:quarters.filter(q=>net(q,1)>0).length,doublePositive:quarters.filter(q=>net(q,2)>0).length,sameFree:free.filter(x=>both.has(x.ts)).length,mean:net(free,1),stress:net(free,2),
          years:[2025,2026].map(y=>net(free.filter(x=>new Date(x.ts*1000).getUTCFullYear()===y),1))}));
      }
    }
    const stats=gs=>{const {rows,...m}=measure(gs);return m;};
    console.log(JSON.stringify({ref:refs.map(stats)}));
    const annual=refs[0].map(g=>measure([g]).net);
    for(const sym of symbols)for(const rule of ['ibs','streak','break','sweep'])for(const market of ['gold','nasdaq'])for(const sign of [-1,1]){
      const flags=new Set();
      for(const x of selected.flat()){
        if(x.market!==market)continue;
        // Use the most recent completed weekday with an hour of publication buffer.
        const key=Math.floor((x.t-3600)/day)*day;
        let f;
        for(let j=0;j<4&&!f;j++)f=all[sym].get(key-j*day);
        if(f?.[rule]*x.direction===sign)flags.add(x);
      }
      const gs=tables.map(t=>run(t,x=>flags.has(x)));
      const delta=gs[0].map((g,i)=>round(measure([g]).net-annual[i]));
      console.log(JSON.stringify({fx:sym,market,rule,sign,delta,metrics:gs.map(stats)}));
    }
  });
}

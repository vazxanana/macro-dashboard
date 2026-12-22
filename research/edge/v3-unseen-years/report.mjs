// node research/edge/v3-unseen-years/report.mjs <folder written by v3-one-slot/run.mjs for 2015-2020>: totals only.
import fs from 'node:fs';
import {stats} from '../v3-one-slot/run.mjs';
const Y=[2015,2016,2017,2018,2019,2020], data=Y.map(y=>JSON.parse(fs.readFileSync(`${process.argv[2]}/${y}.json`)));
const fix=r=>({...r,end:r.end??Infinity}), yr=r=>new Date(r.t*1000).getUTCFullYear();
const COSTS={main:r=>r.market==='gold'?0.35:2,scaled:r=>r.record.entry*(r.market==='gold'?0.35/3000:2/20000),none:()=>0};
// stats() takes the main cost off R itself: hand it an R that already carries the difference.
const priced=(rows,c)=>rows.map(r=>({...r,record:{...r.record,R:r.record.R+(COSTS.main(r)-COSTS[c](r))/Math.abs(r.record.entry-r.record.stop)}}));
const spread=(a,b,c)=>{const v=rows=>{const s=stats(priced(rows,c));return [s.mean,(s.mean/s.t)**2];},[m1,e1]=v(a),[m2,e2]=v(b);return {difference:+(m1-m2).toFixed(3),t:+((m1-m2)/Math.sqrt(e1+e2)).toFixed(2)};};
const book=k=>data.flatMap(d=>d.books[k].map(fix)), refused=data.flatMap(d=>d.refused.map(fix)), out={};
for(const c of Object.keys(COSTS)){out[c]={};
  for(const k of ['A','B']){const b=priced(book(k),c), years=Object.fromEntries(Y.map(y=>[y,stats(b.filter(r=>yr(r)===y))])), all=stats(b);
    out[c][k]={all,gold:stats(b.filter(r=>r.market==='gold')),nasdaq:stats(b.filter(r=>r.market==='nasdaq')),years,
      holds:all.mean>0&&all.t>=2&&Object.values(years).filter(x=>x.total>0).length>=4};}
  out[c].refused=stats(priced(refused,c));out[c].takenMinusRefused=spread(book('A'),refused,c);
}
for(const k of ['A','B'])out['verdict'+k]=out.main[k].holds&&out.scaled[k].holds?'holds up':out.scaled[k].holds?'unclear':'does not hold up';
console.log(JSON.stringify(out,null,1));

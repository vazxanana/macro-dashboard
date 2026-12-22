// node research/edge/v3-one-slot/report.mjs <folder written by run.mjs>: totals only, no single trade.
import fs from 'node:fs';
import {stats} from './run.mjs';
const dir=process.argv[2], Y=[2021,2022,2023,2024,2025,2026], data=Y.map(y=>JSON.parse(fs.readFileSync(`${dir}/${y}.json`)));
const fix=r=>({...r,end:r.end??Infinity}), book=k=>data.flatMap(d=>d.books[k].map(fix)), yr=r=>new Date(r.t*1000).getUTCFullYear();
const out={books:{},added:{},removed:{},refused:{}};
for(const k of 'ABCDE'){const b=book(k);out.books[k]={all:stats(b),early:stats(b.filter(r=>yr(r)<2025)),recent:stats(b.filter(r=>yr(r)>=2025)),
  years:Object.fromEntries(Y.map(y=>[y,stats(b.filter(r=>yr(r)===y)).total]))};}
for(const [k,base] of [['C','B'],['E','B'],['D','A']]){const has=new Set(book(base).map(r=>r.id)),now=new Set(book(k).map(r=>r.id));
  const add=book(k).filter(r=>!has.has(r.id));out.added[k]={all:stats(add),early:stats(add.filter(r=>yr(r)<2025)),recent:stats(add.filter(r=>yr(r)>=2025))};
  out.removed[k]=stats(book(base).filter(r=>!now.has(r.id)));
  const x=out.books[k],y=out.books[base],a=out.added[k].all;
  out.books[k].passes={totals:x.early.total>y.early.total&&x.recent.total>y.recent.total,added:a.mean>0&&a.t>=2,drawdown:x.all.ratio>=y.all.ratio};}
const refused=data.flatMap(d=>d.refused.map(fix));
for(const why of new Set(refused.map(r=>r.why))){const v=refused.filter(r=>r.why===why);out.refused[why]={all:stats(v),early:stats(v.filter(r=>yr(r)<2025)),recent:stats(v.filter(r=>yr(r)>=2025))};}
out.refusedAll=stats(refused);
console.log(JSON.stringify(out,null,1));

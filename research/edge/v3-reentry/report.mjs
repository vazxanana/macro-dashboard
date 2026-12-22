// node report.mjs <folder 2015-20> <folder 2021-26> <candles.json> [out.json]; folders are v3-one-slot/run.mjs output
import fs from 'node:fs';
import {pathToFileURL} from 'node:url';
import {load,stats} from '../v3-original-match/report.mjs';
const PRICE={scaled:r=>r.record.entry*(r.market==='gold'?0.35/3000:2/20000),fixed:r=>r.market==='gold'?0.35:2}, WAIT=new Set(['g3','m1']);
// what happens to the first trade with its stop at breakeven, and to the second one, in R before costs
export function follow(m5,i,r){const {R,entry:e,stop}=r.record,s=r.direction,d=Math.abs(e-stop),lvl=e+s*d;
  const isStop=R<=-0.999,isTarget=R>=1.99&&Math.abs(R-Math.round(R))<1e-6;let fill=null;
  for(let j=i;j<m5.length&&m5[j].time<=r.end;j++){const b=m5[j],last=b.time===r.end;
    if(fill===null){if(last&&!isTarget)return {R,first:R,second:null};if(j===i&&WAIT.has(r.rule))continue;
      if(s>0?b.high>=lvl:b.low<=lvl){fill=j>i&&s*(b.open-lvl)>0?b.open:lvl;if(!last&&s*(b.close-e)<=0)return {R,first:0,second:s*(e-fill)/d};}
      if(last)return {R,first:R,second:fill===null?null:R-s*(fill-e)/d};
      continue;}
    if(last&&!isTarget&&!isStop)return {R,first:R,second:R-s*(fill-e)/d};
    if(s>0?b.low<=e:b.high>=e){const x=s*(b.open-e)<0?b.open:e;return {R,first:s*(x-e)/d,second:s*(x-fill)/d};}
    if(last)return {R,first:R,second:R-s*(fill-e)/d};}
  return {R,first:R,second:fill===null?null:R-s*(fill-e)/d};}
const drop=(rows,x)=>{let c=0,p=0,m=0;rows.map((r,i)=>[r.end,x[i]]).sort((a,b)=>a[0]-b[0]).forEach(([,v])=>{c+=v;p=Math.max(p,c);m=Math.max(m,p-c);});return m;};
function main(){const [a,b,cf,out]=process.argv.slice(2),C=JSON.parse(fs.readFileSync(cf)),M={gold:C.xau,nasdaq:C.nas100},ix={};for(const m in M)ix[m]=new Map(M[m].map((x,i)=>[x.time,i]));
  const res={},diff=[];
  for(const [p,dir] of [['2015-20',a],['2021-26',b]]){const rows=load(dir).trades.filter(r=>ix[r.market].has(r.t)),f=rows.map(r=>follow(M[r.market],ix[r.market].get(r.t),r));res[p]={n:rows.length,reached:f.filter(x=>x.second!==null).length,
      backToEntry:f.filter(x=>x.second!==null&&x.second<=-0.999).length,backThenWon:f.filter(x=>x.second!==null&&x.second<=-0.999&&x.R>0).length};
    for(const c of ['scaled','fixed']){const k=rows.map(r=>PRICE[c](r)/Math.abs(r.record.entry-r.record.stop)),two=(x,i)=>x.second===null?0:x.second-k[i];
      const B={A:f.map((x,i)=>x.R-k[i]),B:f.map((x,i)=>x.first-k[i]),C:f.map((x,i)=>x.first-k[i]+two(x,i)),D:f.map((x,i)=>x.R-k[i]+two(x,i))};
      res[p][c]=Object.fromEntries(Object.entries(B).map(([q,x])=>{const {m,v,...o}=stats(x),w=drop(rows,x);return [q,{...o,drop:+w.toFixed(1),perDrop:+(o.total/w).toFixed(1)}];}));
      const z=stats(f.flatMap((x,i)=>x.second===null?[]:[x.second-k[i]]));res[p][c].secondAlone={n:z.n,mean:z.mean,total:z.total,t:z.t};
      const dx=B.C.map((v,i)=>v-B.A[i]),q=stats(dx);res[p][c].CminusA={mean:q.mean,total:q.total,t:q.t};if(c==='scaled')diff.push(...dx);
      if(c==='scaled')for(const m of ['gold','nasdaq'])res[p][m]=Object.fromEntries(['A','C'].map(q=>[q,stats(B[q].filter((_,i)=>rows[i].market===m)).total]));}}
  res.pairedT=stats(diff).t;res.pass=res.pairedT>=2&&['2015-20','2021-26'].every(p=>res[p].scaled.C.total>res[p].scaled.A.total&&res[p].scaled.C.perDrop>=res[p].scaled.A.perDrop);
  if(out)fs.writeFileSync(out,JSON.stringify(res,null,1));console.log(JSON.stringify(res,null,1).replace(/\n\s{3,}/g,' '));}
if(process.argv[1]&&pathToFileURL(process.argv[1]).href===import.meta.url)main();

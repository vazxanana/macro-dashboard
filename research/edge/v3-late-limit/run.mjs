// node research/edge/v3-late-limit/run.mjs <private V3 record> <folder with {xau,nas100}-{2025,2026}.json 5-minute candles>
// The record and the candles are not in the repository; only totals are written.
import fs from 'node:fs';
import {pathToFileURL} from 'node:url';
export const COST={xau:0.35,nas100:2}, BAND=0.25, STEP=300;
// One trade walked over the candles from index i. R before costs, or null while still open.
export function walk(bars,i,{side,fill,stop,target,until,first=true}){
  const risk=Math.abs(fill-stop), R=p=>side*(p-fill)/risk;
  for(let k=i;k<bars.length;k++){const b=bars[k], fresh=k>i||first;
    if(b.time>=until)return R(b.open);
    if(k>i&&side*(b.open-stop)<=0)return R(b.open);
    if(side>0?b.low<=stop:b.high>=stop)return -1;
    if(fresh&&(side>0?b.high>=target:b.low<=target))return R(target);
  }
  return null;
}
export function late(bars,i,r){
  const b=bars[i], n=bars[i+1], risk=Math.abs(r.entry-r.stop);
  if(!n||n.time>=r.until)return {skip:'no-next-candle'};
  if(r.side>0?b.low<=r.stop||b.high>=r.target:b.high>=r.stop||b.low<=r.target)return {skip:'already-decided'};
  if(Math.abs(n.open-r.entry)>BAND*risk)return {skip:'moved-too-far'};
  const d=n.open-r.entry;
  return {R:walk(bars,i+1,{side:r.side,fill:n.open,stop:r.stop+d,target:r.target+d,until:r.until})};
}
export function stats(x){const n=x.length,m=x.reduce((a,b)=>a+b,0)/n,s=Math.sqrt(x.reduce((a,b)=>a+(b-m)**2,0)/(n-1));
  return {n,mean:+m.toFixed(3),t:+(m/(s/Math.sqrt(n))).toFixed(2),total:+(m*n).toFixed(1)};}
function main(){
  const [record,folder]=process.argv.slice(2), bars={}, at={};
  for(const m of Object.keys(COST)){const by=new Map();for(const y of [2025,2026])for(const b of JSON.parse(fs.readFileSync(`${folder}/${m}-${y}.json`)))by.set(b.time,b);
    bars[m]=[...by.values()].sort((a,b)=>a.time-b.time);at[m]=new Map(bars[m].map((b,i)=>[b.time,i]));}
  const all=JSON.parse(fs.readFileSync(record)).records.filter(r=>new Date(r.t*1000).getUTCFullYear()>=2025&&r.R!==null&&r.target!==null);
  const pick=ks=>all.filter(r=>ks.includes(r.kind.slice(-2))), lim=pick(['g3','m1']), rows=[], skip={};let same=0,missing=0;
  for(const r of lim){const i=at[r.market].get(r.t), c=COST[r.market]/Math.abs(r.entry-r.stop);if(i===undefined){missing++;continue;}
    const again=walk(bars[r.market],i,{...r,fill:r.entry,first:bars[r.market][i].open===r.entry});if(again!==null&&Math.abs(again-r.R)<0.02)same++;
    const x=late(bars[r.market],i,r);if(x.R==null){skip[x.skip??'open']=(skip[x.skip??'open']||0)+1;continue;}
    rows.push({y:new Date(r.t*1000).getUTCFullYear(),k:r.kind.slice(-2),late:x.R-c,paper:r.R-c});}
  const of=(f,k='late')=>stats(rows.filter(f).map(r=>r[k]));
  const out={trades:lim.length,missing,controlAgrees:same,skipped:skip,paperAll:stats(lim.map(r=>r.R-COST[r.market]/Math.abs(r.entry-r.stop))),
    late:of(()=>true),paperSameTrades:of(()=>true,'paper'),y2025:of(r=>r.y===2025),y2026:of(r=>r.y===2026),gold:of(r=>r.k==='g3'),nasdaq:of(r=>r.k==='m1')};
  out.pass=out.late.mean>0&&out.late.t>=2&&[out.y2025,out.y2026,out.gold,out.nasdaq].every(x=>x.mean>0);
  console.log(JSON.stringify(out,null,1));
}
if(process.argv[1]&&pathToFileURL(process.argv[1]).href===import.meta.url)main();

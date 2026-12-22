// node report.mjs <folder 2015-20> <folder 2021-26> <original desk.json> [out.json]; folders are v3-one-slot/run.mjs output
import fs from 'node:fs';
import {pathToFileURL} from 'node:url';
const PRICE={scaled:r=>r.record.entry*(r.market==='gold'?0.35/3000:2/20000),fixed:r=>r.market==='gold'?0.35:2};
export const net=(r,c='scaled')=>r.record.R-PRICE[c](r)/Math.abs(r.record.entry-r.record.stop);
export function group(r,signals,hours){let same=0,other=0;for(const s of signals){if(s.market!==r.market||s.rule===r.rule||s.t>r.t||s.t<r.t-hours*3600)continue;s.direction===r.direction?same++:other++;}return other?'clash':same?'agree':'alone';}
export function stats(x){const n=x.length,m=n?x.reduce((a,b)=>a+b,0)/n:0,v=n>1?x.reduce((a,b)=>a+(b-m)**2,0)/(n-1):0;return {n,mean:+m.toFixed(3),total:+(m*n).toFixed(1),t:v?+(m/Math.sqrt(v/n)).toFixed(2):0,m,v};}
export const welch=(a,b)=>{const p=stats(a),q=stats(b);return +((p.m-q.m)/Math.sqrt(p.v/p.n+q.v/q.n)).toFixed(2);};
const show=x=>{const {m,v,...o}=stats(x);return o;};
const dd=rows=>{let c=0,p=0,d=0;for(const r of [...rows].sort((a,b)=>a.end-b.end)){c+=net(r);p=Math.max(p,c);d=Math.max(d,p-c);}return +d.toFixed(1);};
export function load(dir){const trades=[],signals=new Map();for(const f of fs.readdirSync(dir).filter(f=>/^\d{4}\.json$/.test(f)).sort()){const d=JSON.parse(fs.readFileSync(dir+'/'+f));
  trades.push(...d.books.A.filter(r=>Number.isFinite(r.record.R)&&r.end));for(const r of [...Object.values(d.books).flat(),...d.refused])signals.set(r.market+r.rule+r.t+r.direction,r);}return {trades,signals:[...signals.values()]};}
function main(){
  const [a,b,desk,out]=process.argv.slice(2),P={'2015-20':load(a),'2021-26':load(b)},res={};
  for(const h of [4,1,12]){const T=res[h+'h']={};const all={};
    for(const [p,{trades,signals}] of Object.entries(P)){const g={agree:[],clash:[],alone:[]};for(const r of trades)g[group(r,signals,h)].push(r);
      T[p]={all:{...show(trades.map(r=>net(r))),drop:dd(trades)}};
      for(const [k,v] of Object.entries(g)){T[p][k]=Object.fromEntries(['scaled','fixed'].map(c=>[c,show(v.map(r=>net(r,c)))]));for(const m of ['gold','nasdaq'])T[p][k][m]=show(v.filter(r=>r.market===m).map(r=>net(r)));(all[k]??=[]).push(...v.map(r=>net(r)));}
      T[p].withoutClash={...show([...g.agree,...g.alone].map(r=>net(r))),drop:dd([...g.agree,...g.alone])};}
    T.clashVsRest=welch(all.clash,[...all.agree,...all.alone]);T.agreeVsRest=welch(all.agree,[...all.clash,...all.alone]);}
  // 2026 beside the original desk's own record, all its rules
  const D=JSON.parse(fs.readFileSync(desk)).records.map(r=>{const id=r.id.split(':');return {id:r.id,t:r.t,direction:r.side,rule:r.kind.replace('obsidian-',''),market:r.market==='nas100'||id[0]==='nas100'?'nasdaq':r.market==='usdcad'||id[0]==='usdcad'?'usdcad':'gold',record:r};});
  const from=Math.min(...D.map(r=>r.t)),v=P['2021-26'].trades.filter(r=>r.t>=from),ids=new Set(D.map(r=>r.market+r.rule+r.t+r.direction)),k=r=>r.market+r.rule+r.t+r.direction;
  const g={agree:[],clash:[],alone:[]};for(const r of v)g[group(r,D,4)].push(net(r));const vk=new Set(v.map(k)),O=D.filter(r=>r.market!=='usdcad'&&Number.isFinite(r.record.R)),seven=new Set(['g1','g2','g3','f1','l8','l9','m1']);
  res.desk2026={v3:show(v.map(r=>net(r))),v3InOriginal:v.filter(r=>ids.has(k(r))).length,originalMatched:show(O.filter(r=>vk.has(k(r))).map(r=>net(r))),originalSevenNotInV3:show(O.filter(r=>seven.has(r.rule)&&!vk.has(k(r))).map(r=>net(r))),originalOtherRules:show(O.filter(r=>!seven.has(r.rule)).map(r=>net(r))),groups:Object.fromEntries(Object.entries(g).map(([a,x])=>[a,show(x)]))};
  if(out)fs.writeFileSync(out,JSON.stringify(res,null,1));console.log(JSON.stringify(res,null,1).replace(/\n\s{4,}/g,' '));
}
if(process.argv[1]&&pathToFileURL(process.argv[1]).href===import.meta.url)main();

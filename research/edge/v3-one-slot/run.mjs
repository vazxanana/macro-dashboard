// node research/edge/v3-one-slot/run.mjs <inputs.json> <record.json> [year ...]
// inputs: {xau,nas100: candles from December 2019, vix: [[day,close]], daily: [[t,nasdaq,spx]]}; both files stay private.
// The base, context and refusal steps are V3's own code; readContext and dailyPass mirror v3-causal-book.mjs (not exported there).
import fs from 'node:fs';
import {pathToFileURL} from 'node:url';
import {reproduceBaseRows} from '../obsidian-paper-v2/v3-causal-book.mjs';
import {combinedFacts,combinedReason} from '../obsidian-paper-v2/v3-combined-forward-policy.mjs';
import {allocate} from '../obsidian-paper-v2/allocation.mjs';
import {bigTrades} from '../../../council/edge-desks-2.mjs';
const MARKETS={gold:'xau',nasdaq:'nas100'}, COST={gold:0.35,nasdaq:2}, WAITING=new Set(['g3','m1']);
const ts=(y,m=0)=>Date.UTC(y,m,1)/1000, order=(a,b)=>a.end-b.end||a.id.localeCompare(b.id);
const london=new Intl.DateTimeFormat('en-GB',{timeZone:'Europe/London',hourCycle:'h23',hour:'2-digit',minute:'2-digit'});
function context(bars,at,side){
  let lo=0,hi=bars.length;while(lo<hi){const i=(lo+hi)>>1;if(bars[i].time+300<=at)lo=i+1;else hi=i;}
  const i=lo-1;if(i<199||bars[i].time+300!==at)return null;
  let swept=0;
  for(let j=i;j>i-6;j--){const p=bars.slice(j-12,j),b=bars[j],level=side>0?Math.min(...p.map(x=>x.low)):Math.max(...p.map(x=>x.high));
    if(side>0?b.low<level&&b.close>level:b.high>level&&b.close<level)swept++;}
  const range=n=>bars.slice(i-n+1,i+1).reduce((s,b)=>s+b.high-b.low,0)/n;
  return {swept,ratio:range(12)/range(96)};
}
function dailyPass(rows,t,side){const i=rows.findLastIndex(x=>x[0]+86400<=t);
  return i>=5&&t-rows[i][0]<=5*86400&&!(side*Math.sign(rows[i][1]-rows[i-3][1])>0&&side*Math.sign(rows[i][2]-rows[i-3][2])<0);}
// Every signal of one year that passed the base filter, with the first later step that refuses it (null: it competes for the slot).
export function yearRows(input,year){
  const vix=new Map(input.vix), rows=[], feeds={}, curr={};
  for(const [market,symbol] of Object.entries(MARKETS)){
    const all=input[symbol].filter(b=>b.time>=ts(year-2,11)&&b.time<ts(year+1)).map(b=>({...b,complete:true}));
    const prev=all.filter(b=>b.time<ts(year)), now=all.filter(b=>b.time>=ts(year-1,11)), clean=r=>market!=='gold'||r.hour!==6;
    curr[market]=now;feeds[market]=all.map(b=>[b.time,b.close,b.high,b.low,b.volume]);
    const older=reproduceBaseRows({market,bars:prev,from:ts(year-1),through:prev.at(-1).time+300,vix}).filter(r=>clean(r)&&Number.isFinite(r.net));
    const current=reproduceBaseRows({market,bars:now,from:ts(year),through:now.at(-1).time+300,vix}).filter(clean);
    const closed=[...older,...current.filter(r=>Number.isFinite(r.net))].sort(order);
    let j=0;const nets=[];
    for(const r of current){
      while(j<closed.length&&closed[j].end<r.t){nets.push(closed[j++].net);if(nets.length>20)nets.shift();}
      const at=r.record.log[0].t, uk=london.format(r.t*1000), c=context(now,at,r.direction);
      const refused=nets.length<20||!c?'not-ready':nets.reduce((s,x)=>s+x,0)<0?'market losing lately':uk>='07:30'&&uk<'08:30'?'London open hour':
        c.swept>=2?'swept twice':c.ratio>2.5?'sudden wide range':market==='nasdaq'&&!dailyPass(input.daily,at,r.direction)?'indices disagree':null;
      rows.push({...r,refused});
    }
  }
  const bigs=bigTrades({'5m':curr.nasdaq},{from:ts(year),market:'nas100'}).map(x=>[x.t,x.side]).sort((a,b)=>a[0]-b[0]);
  const facts=combinedFacts(rows,feeds,t=>bigs.filter(x=>x[0]>=t-3600&&x[0]<=t-300));
  return {rows,facts};
}
export function books({rows,facts}){
  const ok=rows.filter(r=>!r.refused), five=ok.filter(r=>!WAITING.has(r.rule)), skip=(x,s)=>!!combinedReason(x,s,facts.get(x));
  const one=v=>allocate(v,{skip}), per=v=>Object.keys(MARKETS).flatMap(m=>one(v.filter(r=>r.market===m)));
  const A=one(ok);
  return {A,B:A.filter(r=>!WAITING.has(r.rule)),C:one(five),D:per(ok),E:per(five)};
}
export const net=r=>r.record.R-COST[r.market]/Math.abs(r.record.entry-r.record.stop);
export function stats(rows){
  const v=rows.filter(r=>r.end!==Infinity).sort(order), x=v.map(net), n=x.length;if(n<3)return {n};
  const m=x.reduce((a,b)=>a+b,0)/n, sd=Math.sqrt(x.reduce((a,b)=>a+(b-m)**2,0)/(n-1));let sum=0,top=0,dd=0;
  for(const y of x){sum+=y;top=Math.max(top,sum);dd=Math.max(dd,top-sum);}
  return {n,mean:+m.toFixed(3),t:+(m/(sd/Math.sqrt(n))).toFixed(2),total:+sum.toFixed(1),drawdown:+dd.toFixed(1),ratio:+(sum/dd).toFixed(1)};
}
function main(){
  const [file,record,...ys]=process.argv.slice(2), input=JSON.parse(fs.readFileSync(file));
  for(const y of ys.map(Number)){
    const x=yearRows(input,y), b=books(x);
    const slim=r=>({id:r.id,t:r.t,end:r.end===Infinity?null:r.end,market:r.market,rule:r.rule,direction:r.direction,record:{R:r.record.R,entry:r.record.entry,stop:r.record.stop}});
    const refused=x.rows.map(r=>({...slim(r),why:r.refused??combinedReason(r,{gap:Infinity},x.facts.get(r))})).filter(r=>r.why);
    fs.writeFileSync(`${record}/${y}.json`,JSON.stringify({books:Object.fromEntries(Object.entries(b).map(([k,v])=>[k,v.map(slim)])),refused}));
    console.log(y,x.rows.length,Object.fromEntries(Object.entries(b).map(([k,v])=>[k,v.length])));
  }
}
if(process.argv[1]&&pathToFileURL(process.argv[1]).href===import.meta.url)main();

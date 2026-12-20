// Standalone paper calculations. No broker, config or order imports.
import fs from 'node:fs';
import {pathToFileURL} from 'node:url';
import {COST} from '../obsidian-forward/run.mjs';

export const START = Date.UTC(2026,11,20)/1000;
const DEC = Date.UTC(2026,11,3)/1000;
const markets = {g1:'xau',g2:'xau',g3:'xau',f1:'nas100',l8:'nas100',l9:'nas100'};
const variants = {
  control: () => true,
  skip09: x => !(x.rule==='l8' && x.hour===9),
  costCap: x => x.cost<=0.05
};
const round = x => +x.toFixed(5);
const sum = xs => xs.reduce((a,b)=>a+b,0);
const order = (a,b) => a.t-b.t || (a.id<b.id?-1:a.id>b.id?1:0);

export function prepare(records,start,until=Infinity) {
  const ids=new Set(), rows=[];
  for(const r of records) {
    const rule=String(r.kind).replace(/^obsidian-/,'');
    if(!Object.hasOwn(markets,rule)||r.t<start||r.t>=until) continue;
    const market=r.market||'xau', open=r.status==='open';
    if(market!==markets[rule] || !r.id || ids.has(r.id) || !Number.isSafeInteger(r.t) ||
       ![1,-1].includes(r.side) || ![r.entry,r.stop].every(n=>Number.isFinite(n)&&n>0) ||
       (r.entry-r.stop)*r.side<=0 ||
       (!open && (!Number.isFinite(r.R)||!Number.isSafeInteger(r.endT)||r.endT<r.t)))
      throw new Error('Invalid or duplicate desk record: '+r.id);
    ids.add(r.id);
    const hour=new Date(r.t*1000).getUTCHours();
    if(market==='nas100' && (hour>=20 || (rule==='f1'&&hour===6))) continue;
    if(start>=DEC && (r.src!=='live'||!Number.isFinite(r.first)||r.first<r.t||r.first-r.t>900)) continue;
    const cost=COST[market](r)/Math.abs(r.entry-r.stop);
    rows.push({id:r.id,t:r.t,day:Math.floor(r.t/86400),rule,hour,key:market+':'+r.side,
      end:open?Infinity:r.endT,net:open?null:r.R-cost,cost});
  }
  return rows.sort(order);
}

export function replay(rows,variant) {
  const exits=new Map(),book=[];
  for(const x of rows) {
    if(!variants[variant](x) || exits.get(x.key)>x.t) continue;
    book.push(x);
    exits.set(x.key,x.end);
  }
  return book;
}

function stats(book) {
  const closed=book.filter(x=>x.net!==null).sort((a,b)=>a.end-b.end||order(a,b));
  let net=0, high=0, dd=0;
  for(const x of closed) {
    net+=x.net;
    high=Math.max(high,net);
    dd=Math.max(dd,high-net);
  }
  const n=closed.length;
  return {closed:n,open:book.length-n,net:round(net),mean:n?round(net/n):null,
    double:round(net-sum(closed.map(x=>x.cost))),drawdown:round(dd),
    withoutBestTwo:n>2?round(net-sum(closed.map(x=>x.net).sort((a,b)=>b-a).slice(0,2))):null};
}

// Resample the paired change, including days when only one book traded.
function lower(deltas) {
  let seed=1949;
  const totals=[];
  for(let trial=0;trial<5000;trial++) {
    let v=0;
    for(let i=0;i<deltas.length;i+=5) {
      seed=seed*16807%2147483647;
      const j=Math.floor(seed/2147483647*deltas.length);
      for(let k=0;k<5 && i+k<deltas.length;k++) v+=deltas[(j+k)%deltas.length];
    }
    totals.push(v);
  }
  return round(totals.sort((a,b)=>a-b)[124]);
}

export function compare(rows,forward=false) {
  const cutoff=forward?replay(rows,'control')[299]?.t:undefined;
  const cohort=cutoff===undefined?rows:rows.filter(x=>x.t<=cutoff);
  const base=replay(cohort,'control'),control=stats(base);
  const out={control,cutoff:cutoff??null};
  for(const key of ['skip09','costCap']) {
    const book=replay(cohort,key),s=stats(book),daily=new Map();
    for(const [entries,sign] of [[base,-1],[book,1]]) {
      for(const x of entries) if(x.net!==null) daily.set(x.day,(daily.get(x.day)||0)+sign*x.net);
    }
    const deltas=[...daily.keys()].sort((a,b)=>a-b).map(k=>daily.get(k));
    const changedDays=deltas.filter(x=>Math.abs(x)>1e-9).length;
    const delta=round(s.net-control.net);
    let status=forward?'pending':'exploratory',bound=null;
    if(cutoff!==undefined && !control.open && !s.open) {
      status='inconclusive';
      if(changedDays>=20) {
        bound=lower(deltas);
        status=delta>0 && s.double>Math.max(0,control.double) && s.drawdown<=control.drawdown && bound>0
          ?'replicate independently':'failed screen';
      }
    }
    out[key]={...s,delta,changedDays,bound,status};
  }
  return out;
}

export function report(desk) {
  if(!Array.isArray(desk.records)||!Number.isFinite(Date.parse(desk.at)))throw Error('Missing desk data');
  const end=Math.floor(Date.parse(desk.at)/1000)+1;
  return {asOf:desk.at,unit:'R',paperOnly:true,
    historical:compare(prepare(desk.records,Date.UTC(2026,0,1)/1000,DEC)),
    recent:compare(prepare(desk.records,DEC,START)),
    forward:compare(prepare(desk.records,START,end),true)};
}
if(process.argv[1] && import.meta.url===pathToFileURL(process.argv[1]).href) {
  const result=report(JSON.parse(fs.readFileSync(process.argv[2],'utf8')));
  console.log(JSON.stringify(result,null,2));
}

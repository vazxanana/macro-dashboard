// Historical entry filters only. Re-use the exact frozen gold and Nasdaq desk engines.
import fs from 'node:fs';
import {pathToFileURL} from 'node:url';
import {createHash} from 'node:crypto';
import {setTimeout as sleep} from 'node:timers/promises';
import {obsidianTrades} from '../../../council/edge-desks-2.mjs';
import {validate,stats,simulate as gold} from './gold.mjs';
import {simulate as nasdaq} from './nasdaq.mjs';
import {replay} from './run.mjs';

const utc=(y,m=0,d=1)=>Date.UTC(y,m,d)/1000;
const years=[2021,2022,2023,2024,2025,2026];
const keys=['base','ema','vwap','stoch','lowVix','highVix','avoid','pullback','breakout','combo'];
const mean=xs=>xs.reduce((a,b)=>a+b,0)/xs.length;
const date=t=>new Date(t*1000).toISOString().slice(0,10);

export async function download(year,start,end,sym) {
  const file='.paper-bars/'+sym+'-'+year+'.json';
  if(fs.existsSync(file))return JSON.parse(fs.readFileSync(file,'utf8'));
  const all=[];
  for(let a=start;a<end;a+=4900*300) {
    const b=Math.min(end,a+4900*300);
    for(let i=0;i<4;i++) {
      try {
        const res=await fetch('https://aureumdesk.co.uk/md/bars?sym='+sym+'&tf=5m&from='+a+'&to='+b,
          {signal:AbortSignal.timeout(40000)});
        if(!res.ok) throw Error('Feed HTTP '+res.status);
        const j=await res.json();
        if(j.src!=='OANDA'||j.inst!==(sym==='xau'?'XAU_USD':'NAS100_USD')||j.tf!=='5m'||!Array.isArray(j.bars))throw Error('Feed mismatch '+j.inst);
        const part=j.bars.filter(x=>!x.live&&x.time>=a&&x.time<b);
        if(!part.length&&b-a>5*86400) throw Error('Empty feed window');
        all.push(...part);
        break;
      } catch(e) {
        if(i===3)throw e;
        await sleep(2000*(i+1));
      }
    }
    await sleep(250);
  }
  validate(all,start,end);
  fs.mkdirSync('.paper-bars',{recursive:true});
  fs.writeFileSync(file,JSON.stringify(all));
  return all;
}

export function parseVix(csv) {
  const values=new Map();
  for(const line of csv.trim().split(/\r?\n/).slice(1)) {
    const [day,,,,close]=line.replaceAll('"','').split(',');
    const [m,d,y]=day.split('/').map(Number);
    if(!(m>=1&&m<=12&&d>=1&&d<=31&&y>1980&&Number.isFinite(+close)&&+close>0))throw Error('Invalid VIX observation');
    values.set(date(utc(y,m-1,d)),+close);
  }
  if(!values.size)throw Error('Missing VIX history');
  return values;
}
export function priorVix(values,time) {
  for(let i=1;i<=5;i++) {
    const v=values.get(date(time-i*86400));
    if(v!==undefined)return v;
  }
  return null;
}

export function features(bars) {
  let fast,slow,session,pv=0,vol=0,valid=true;
  const raw=[],smoothed=[],out=new Map();
  for(let i=0;i<bars.length;i++) {
    const b=bars[i],c=b.close,day=Math.floor(b.time/86400);
    if(session!==day) {session=day;pv=vol=0;valid=true;}
    if(!Number.isFinite(b.volume)||b.volume<0)valid=false;
    if(valid){pv+=(b.high+b.low+c)/3*b.volume;vol+=b.volume;}
    fast=i?fast+(c-fast)*2/21:c;
    slow=i?slow+(c-slow)*2/51:c;
    const window=bars.slice(Math.max(0,i-13),i+1);
    const hi=Math.max(...window.map(x=>x.high)),lo=Math.min(...window.map(x=>x.low));
    raw.push(i>=13&&hi>lo?100*(c-lo)/(hi-lo):NaN);
    const k=mean(raw.slice(-3));
    smoothed.push(k);
    const d=mean(smoothed.slice(-3));
    if(i<49)continue;
    const closes=bars.slice(i-19,i+1).map(x=>x.close);
    const mid=mean(closes),sd=Math.sqrt(mean(closes.map(x=>(x-mid)**2)));
    out.set(b.time+300,{ema:fast-slow,vwap:valid&&vol>0?c-pv/vol:NaN,
      stoch:k-d,z:sd>0?(c-mid)/sd:NaN});
  }
  return out;
}

export function flags(f,side,vix) {
  const trend=x=>Number.isFinite(x)?side*x>0:null;
  const z=side*f.z,ema=trend(f.ema),vwap=trend(f.vwap);
  const avoid=Number.isFinite(z)?z<2:null;
  return {base:true,ema,vwap,stoch:trend(f.stoch),
    lowVix:vix==null?null:vix<20,highVix:vix==null?null:vix>=20,
    avoid,pullback:Number.isFinite(z)?z<=-1:null,breakout:Number.isFinite(z)?z>=2:null,
    combo:[ema,vwap,avoid].includes(null)?null:ema&&vwap&&avoid};
}

export function decisions(rows,signals,series,values) {
  return rows.map(x=>{
    const signal=signals.get(x.id);
    if(!signal||!Number.isFinite(signal.time)||signal.time>x.t)throw Error('Bad signal clock '+x.id+' '+signal?.time+' '+x.t);
    return {...x,flags:flags(series.get(signal.time)??{},signal.side,priorVix(values,signal.time))};
  });
}
const summarize=books=>Object.fromEntries(keys.map(k=>[k,stats(books[k])]));
async function run(market,year) {
  if(!years.includes(year)||!['gold','nasdaq'].includes(market))throw Error('Invalid slice');
  const start=utc(year-1,11),from=utc(year),end=year===2026?utc(year,11,19):utc(year+1);
  const ref=JSON.parse(fs.readFileSync(new URL(market+'-results.json',import.meta.url)));
  const bars=await download(year,start,end,market==='gold'?'xau':'nas100');
  if(validate(bars,start,end).sha256!==ref.coverage[year-2021].sha256)throw Error('Candle snapshot changed');
  const csv=fs.readFileSync('vix.csv','utf8'),values=parseVix(csv),signals=new Map();
  const capture=(b,config)=>{
    const trades=obsidianTrades(b,config);
    for(const t of trades)signals.set(t.id,{time:t.log[0].t,side:t.side});
    return trades;
  };
  const fills=market==='gold'?gold(bars,from,end,2,capture):nasdaq(bars,from,end,null,capture);
  const rows=decisions(fills,signals,features(bars),values);
  const books={},missing={};
  for(const k of keys) {
    missing[k]=rows.filter(x=>x.flags[k]===null).length;
    books[k]=replay(rows.filter(x=>x.flags[k]!==false),'control').map(({flags,...rest})=>rest);
  }
  const base=stats(books.base);
  const expected=market==='gold'?ref.annual[year].R2:ref.annual[year-2021].current;
  if(JSON.stringify(base)!==JSON.stringify(expected))throw Error('Baseline mismatch: '+JSON.stringify(base));
  const meta={candidates:rows.length,missing,vixThrough:[...values.keys()].sort().at(-1),
    vixHash:createHash('sha256').update(csv).digest('hex')};
  console.log('Verified',market,year,JSON.stringify(meta));
  fs.writeFileSync('slice-'+market+'-'+year+'.json',JSON.stringify({books,meta}));
}

export function qualifies(periods,key,missing) {
  return !missing&&periods.length===3&&periods.every(p=>p[key].n>=p.base.n/4&&
    p[key].net>p.base.net&&p[key].double>Math.max(0,p.base.double)&&p[key].dd<=p.base.dd);
}
function report(market) {
  const slices=years.map(y=>JSON.parse(fs.readFileSync('slice-'+market+'-'+y+'.json')));
  if(new Set(slices.map(s=>s.meta.vixHash)).size!==1)throw Error('VIX mismatch');
  const group=(a,b)=>summarize(Object.fromEntries(keys.map(k=>[k,slices.slice(a,b).flatMap(s=>s.books[k])])));
  const periods=[0,2,4].map(i=>group(i,i+2));
  const all=group(0,6),annual=slices.map(s=>summarize(s.books)),metadata=slices.map(s=>s.meta);
  const shortlist=keys.slice(1).filter(k=>qualifies(periods,k,metadata.some(m=>m.missing[k])));
  return {periods,all,annual,metadata,shortlist};
}
if(process.argv[1]&&pathToFileURL(process.argv[1]).href===import.meta.url) {
  if(process.argv[2]==='report'){
    const result={};
    for(const market of ['gold','nasdaq']){
      result[market]=report(market);
      for(const [k,v] of Object.entries(result[market]))console.log('RESULT '+market+' '+k+' '+JSON.stringify(v));
    }
    fs.writeFileSync('indicator-results.json',JSON.stringify(result,null,2));
  } else await run(process.argv[2],Number(process.argv[3]));
}

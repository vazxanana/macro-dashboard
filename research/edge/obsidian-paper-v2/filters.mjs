// Paper only. No account or execution access. Reuse the locked desk timing and costs.
import fs from 'node:fs';
import {randomUUID,createHash} from 'node:crypto';
import {pathToFileURL} from 'node:url';
import {obsidianTrades} from '../../../council/edge-desks-2.mjs';
import {validate,stats,simulate as gold} from './gold.mjs';
import {simulate as nasdaq} from './nasdaq.mjs';
import {prepare,replay} from './run.mjs';
import {download,features,parseVix,qualifies} from './indicators.mjs';

const utc=(y,m=0,d=1)=>Date.UTC(y,m,d)/1000;
const date=t=>new Date(t*1000).toISOString().slice(0,10);
const years=[2021,2022,2023,2024,2025,2026];
const read=name=>JSON.parse(fs.readFileSync(new URL(name,import.meta.url)));
const round=n=>+n.toFixed(5);

export function regimes(values) {
  const dates=[...values.keys()].sort(), map=new Map();
  const prices=dates.map(k=>values.get(k));
  for(let i=252;i<dates.length;i++){
    const p=prices[i],prior=prices.slice(i-252,i).sort((a,b)=>a-b);
    map.set(dates[i],{high:p>=20,up:p>prices[i-5],down:p<prices[i-5],q:p>=prior[188]});
  }
  return time=>{
    for(let i=1;i<=5;i++){
      const v=map.get(date(time-i*86400));
      if(v)return v;
    }
    return null;
  };
}

export function target(rule,z) {
  return rule==='g2'||!Number.isFinite(z)||z>=2?2:6;
}

// Only the research copy receives a synchronous target function. Compare
// two constant functions with the original engine before using a dynamic one.
async function goldEngine() {
  const dir=new URL('../../../council/',import.meta.url);
  const source=fs.readFileSync(new URL('edge-desks-2.mjs',dir),'utf8');
  const start='function obsidianGold(B, from, market) {';
  const expr='tgt: g.rr > 0 ? fill + s * g.rr * dist : null';
  const i=source.indexOf(start),j=source.indexOf(expr,i);
  if(i<0||j<i||j-i>3200)throw Error('Desk adapter no longer matches');
  const copy=source.slice(0,i)+'export function goldReplay(B, from, market, choose) {'+
    source.slice(i+start.length,j)+'tgt: fill + s * choose(L.id,D.t[i]+sec,s) * dist'+source.slice(j+expr.length);
  const tmp=new URL('.paper-'+randomUUID()+'.mjs',dir);
  fs.writeFileSync(tmp,copy,{flag:'wx'});
  try{return (await import(tmp.href)).goldReplay;}
  finally{fs.unlinkSync(tmp);}
}

export function nasFlags(regime,ema) {
  if(!regime)return {high:null,up:null,q:null,highEMA:null,qEMA:null,highDown:null,qDown:null};
  const {high,up,q,down}=regime;
  return {high,up,q,highEMA:ema==null?null:high||ema,qEMA:ema==null?null:q||ema,
    highDown:high||down,qDown:q||down};
}

async function slice(market,y) {
  if(!years.includes(y)||!['gold','nasdaq'].includes(market))throw Error('Bad inputs');
  const isGold=market==='gold',from=utc(y),start=utc(y-1,11),end=y===2026?utc(y,11,19):utc(y+1);
  const ref=read(market+'-results.json'),index=y-2021;
  const bars=await download(y,start,end,isGold?'xau':'nas100');
  if(validate(bars,start,end).sha256!==ref.coverage[index].sha256)throw Error('Candle mismatch');
  const prior=read('indicator-results.json')[market];
  const series=features(bars),signals=new Map(),books={},missing={};
  function capture(b,c){
    const trades=obsidianTrades(b,c);
    for(const t of trades)signals.set(t.id,{trade:t,time:t.log[0].t,side:t.side});
    return trades;
  }
  function signal(x) {
    const s=signals.get(x.id);
    if(!s||!Number.isFinite(s.time)||s.time>x.t)throw Error('Signal timestamp mismatch');
    return {...s,f:series.get(s.time)};
  }
  function add(k,rows,fn=()=>true,hour=false) {
    missing[k]=0;
    const filtered=rows.filter(x=>{
      const ok=fn(x);
      if(ok==null)missing[k]++;
      return ok!==false;
    });
    books[k]=replay(filtered,hour?'skip09':'control');
  }
  if(isGold){
    const engine=await goldEngine();
    const run=choose=>{
      const rows=prepare(engine({'5m':bars},from,'xau',choose),from,end);
      for(const row of rows)row.end+=300;
      return rows;
    };
    for(const rr of [2,6]){
      const rows=gold(bars,from,end,rr,capture);
      if(JSON.stringify(rows)!==JSON.stringify(run(rule=>rule==='g2'?2:rr)))throw Error('Constant target parity failure');
      add(rr===2?'base':'six',rows);
      for(const threshold of [1.5,2,2.5,3]){
        add('R'+rr+'z'+threshold,rows,x=>{
          const {f,side}=signal(x);
          return Number.isFinite(f?.z)?side*f.z<threshold:null;
        });
      }
    }
    let absent=0;
    const adaptive=run((rule,t,side)=>{
      const z=side*series.get(t)?.z;
      if(rule!=='g2'&&!Number.isFinite(z))absent++;
      return target(rule,z);
    });
    add('adaptive',adaptive);
    missing.adaptive=absent;
  } else {
    const csv=fs.readFileSync('vix.csv','utf8');
    const lookup=regimes(parseVix(csv));
    const rows=nasdaq(bars,from,end,null,capture);
    const flags=rows.map(x=>{
      const {time,side,f}=signal(x);
      return nasFlags(lookup(time),Number.isFinite(f?.ema)?side*f.ema>0:null);
    });
    const map=new Map(rows.map((x,i)=>[x.id,flags[i]]));
    add('base',rows);
    for(const k of Object.keys(flags[0]))add(k,rows,x=>map.get(x.id)[k]);
    add('skip09',rows,()=>true,true);
    for(const k of ['highEMA','qEMA'])add(k+'09',rows,x=>map.get(x.id)[k],true);
    if(JSON.stringify(stats(books.skip09))!==JSON.stringify(ref.annual[index].skip09))throw Error('Hour parity failure');
  }
  const check=(key,refStats)=>{
    if(JSON.stringify(stats(books[key]))!==JSON.stringify(refStats))throw Error('Control mismatch '+key);
  };
  check('base',prior.annual[index].base);
  check(isGold?'R2z2':'high',prior.annual[index][isGold?'avoid':'highVix']);
  if(isGold)check('six',ref.annual[y].R6);
  const records=(isGold?books.R6z2:books.qEMA09).map(x=>{
    const t=signals.get(x.id).trade;
    if(t.t!==x.t||!t.log?.length||x.net!=null&&Math.abs(t.R-x.cost-x.net)>1e-8)throw Error('Replay detail mismatch');
    return {...t,market:isGold?'xau':'nas100',src:'replay'};
  });
  fs.writeFileSync('slice-records-'+market+'-'+y+'.json',JSON.stringify(records));
  const hash=createHash('sha256').update(fs.readFileSync('vix.csv')).digest('hex');
  fs.writeFileSync('slice-extra-'+market+'-'+y+'.json',JSON.stringify({books,missing,hash}));
  console.log('Verified extra controls',market,y,JSON.stringify(missing));
}

function report(market) {
  const slices=years.map(y=>JSON.parse(fs.readFileSync('slice-extra-'+market+'-'+y+'.json')));
  if(new Set(slices.map(s=>s.hash)).size!==1)throw Error('Different VIX snapshots');
  const keys=Object.keys(slices[0].books);
  const group=(a,b)=>Object.fromEntries(keys.map(k=>[k,stats(slices.slice(a,b).flatMap(s=>s.books[k]))]));
  const periods=[0,2,4].map(i=>group(i,i+2)),annual=years.map((_,i)=>group(i,i+1)),all=group(0,6);
  const missing={},matchedDelta={};
  for(const k of keys){
    missing[k]=slices.reduce((s,x)=>s+x.missing[k],0);
    matchedDelta[k]=round(all[k].net-annual.reduce((s,p)=>s+p.base.net*p[k].n/p.base.n,0));
  }
  const shortlist=keys.filter(k=>qualifies(periods,k,missing[k])&&
    (market!=='gold'||qualifies(periods.map(p=>({...p,base:p.six})),k,missing[k])));
  return {annual,periods,all,shortlist,missing,matchedDelta,vixHash:slices[0].hash};
}
if(process.argv[1]&&pathToFileURL(process.argv[1]).href===import.meta.url){
  if(process.argv[2]==='report'){
    const result={};
    for(const m of ['gold','nasdaq']){
      result[m]=report(m);
      for(const [k,v] of Object.entries(result[m]))console.log('EXTRA '+m+' '+k+' '+JSON.stringify(v));
    }
    fs.writeFileSync('filter-results.json',JSON.stringify(result,null,2));
  } else await slice(process.argv[2],Number(process.argv[3]));
}

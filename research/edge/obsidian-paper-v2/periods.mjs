import fs from 'node:fs';
import assert from 'node:assert/strict';
import {pathToFileURL} from 'node:url';
import {createHash} from 'node:crypto';
import {obsidianTrades,OBS_RR} from '../../../council/edge-desks-2.mjs';
import {download,parseVix} from './indicators.mjs';
import {validate} from './gold.mjs';
import {simulate} from './nasdaq.mjs';
import {prepare,replay} from './run.mjs';
import {combine} from './cross.mjs';
const utc=(y,m=0,d=1)=>Date.UTC(y,m,d)/1000;
const read=p=>JSON.parse(fs.readFileSync(p,'utf8'));
const ref=k=>read(new URL(k+'-results.json',import.meta.url));
const years=[2018,2019,2020,2021,2022,2023,2024,2025,2026];
const pairs=[[5,20],[9,21],[12,26],[20,50],[34,89],[50,100],[50,200]];
const mean=a=>a.reduce((s,n)=>s+n,0)/a.length;
const date=t=>new Date(t*1000).toISOString().slice(0,10);

function priorSlow(values){
  const dates=[...values.keys()].sort(),p=dates.map(k=>values.get(k)),map=new Map();
  for(let i=252;i<p.length;i++){
    const v={};
    for(const n of [63,126,252]){
      const sample=p.slice(i-n,i).sort((a,b)=>a-b);
      for(const q of [60,75,90])v[n+'_'+q]=p[i]>=sample[Math.ceil(q*n/100)-1];
    }
    map.set(dates[i],v);
  }
  return time=>{
    for(let d=1;d<=5;d++){
      const v=map.get(date(time-86400*d));
      if(v)return v;
    }
    return {};
  };
}
export function prior(values){
  const dates=[...values.keys()].sort(),prices=dates.map(k=>values.get(k));
  if(!prices.every(Number.isFinite))return priorSlow(values);
  const lengths=[63,126,252], windows=lengths.map(n=>prices.slice(252-n,252).sort((a,b)=>a-b)),map=new Map();
  const lower=(rows,v)=>{
    let lo=0,hi=rows.length;
    while(lo<hi){const i=(lo+hi)>>1;if(rows[i]<v)lo=i+1;else hi=i;}
    return lo;
  };
  for(let i=252;i<prices.length;i++){
    const v={};
    for(let j=0;j<lengths.length;j++){
      const n=lengths[j],window=windows[j],current=prices[i];
      for(const q of [60,75,90])v[n+'_'+q]=current>=window[Math.ceil(q*n/100)-1];
      window.splice(lower(window,prices[i-n]),1);
      window.splice(lower(window,current),0,current);
    }
    map.set(dates[i],v);
  }
  return time=>{
    for(let d=1;d<=5;d++){const v=map.get(date(time-86400*d));if(v)return v;}
    return {};
  };
}
const allLengths=[...new Set(pairs.flat())];
// The replay needs only the already-selected base flags, not the research sweep.
const projections={
  gold:{ema:[],pairs:[],z:[20],stoch:[21],full:false},
  nasdaq:{ema:[20,50],pairs:[[20,50]],z:[],stoch:[],full:false},
  research:{ema:allLengths,pairs,z:[10,20,30,50,100],stoch:[5,9,14,21,34],full:true},
};
export function indicators(bars,needed,projection='research'){
  const {ema:lengths,pairs:usedPairs,z:zLengths,stoch:stochLengths,full}=projections[projection];
  const ema={},out=new Map(),state={};
  const price=x=>(x.high+x.low+x.close)/3;
  let vol=0,pv=0;
  for(let i=0;i<bars.length;i++){
    const b=bars[i],prev=bars[i-1],c=b.close;
    for(const n of lengths)ema[n]=i?ema[n]+(c-ema[n])*2/(n+1):c;
    if(full){
      const change=i?c-prev.close:0;
      const tr=Math.max(b.high-b.low,Math.abs(b.high-(prev?.close??c)),Math.abs(b.low-(prev?.close??c)));
      for(const n of [7,14,28]){
        const a=state[n]??=[0,0,0];
        if(i) [Math.max(0,change),Math.max(0,-change),tr].forEach((v,j)=>a[j]+=(v-a[j])/Math.min(n,i));
      }
      if(!i||Math.floor(prev.time/86400)!==Math.floor(b.time/86400))vol=pv=0;
      vol+=b.volume;pv+=price(b)*b.volume;
    }
    if(!needed.has(b.time+300))continue;
    assert.ok(i>=199,'Insufficient warm-up');
    const f={ema:{},z:{},vw:full?{day:c-pv/vol}:{},stoch:{},rsi:{},atr:{}};
    for(const [a,d] of usedPairs)f.ema[a+'_'+d]=ema[a]-ema[d];
    for(const n of zLengths){
      const x=bars.slice(i-n+1,i+1).map(x=>x.close),u=mean(x);
      f.z[n]=(c-u)/Math.sqrt(mean(x.map(v=>(v-u)**2)));
    }
    if(full)for(const n of [12,24,48,96]){
      const x=bars.slice(i-n+1,i+1);
      f.vw[n]=c-x.reduce((s,v)=>s+price(v)*v.volume,0)/x.reduce((s,v)=>s+v.volume,0);
    }
    for(const n of stochLengths){
      const raw=[0,1,2,3,4].map(j=>{
        const w=bars.slice(i-j-n+1,i-j+1);
        const lo=Math.min(...w.map(t=>t.low)),hi=Math.max(...w.map(t=>t.high));
        return 100*(bars[i-j].close-lo)/(hi-lo);
      });
      const ks=[0,1,2].map(j=>mean(raw.slice(j,j+3)));
      f.stoch[n]=[ks[0],mean(ks)];
    }
    if(full)for(const n of [7,14,28]){
      const [up,down,atr]=state[n];
      f.rsi[n]=100*up/(up+down);f.atr[n]=atr;
    }
    out.set(b.time+300,f);
  }
  return out;
}
export function rules(gold,f,v,side,risk,only){
  const valid=Number.isFinite,flags={};
  const trend=x=>valid(x)?side*x>0:null;
  const z=(n,k)=>valid(f.z[n])?side*f.z[n]<k:null;
  const either=(a,b)=>a==null||b==null?null:a||b;
  const mainVix=v['252_75'],mainEMA=trend(f.ema['20_50']);
  const base=gold?z(20,2):either(mainVix,mainEMA);
  const add=flag=>base==null||flag==null?null:base&&flag;
  const limit=(v,k)=>valid(v)?(side===1?v<k:v>100-k):null;
  if(only==='v3-base')return gold?add(limit(f.stoch[21]?.[0],90)):base;
  flags.base=base;
  for(const [key,val] of Object.entries(f.ema)){
    if(!gold&&key==='20_50')continue;
    flags['ema_'+key]=gold?add(trend(val)):either(mainVix,trend(val));
  }
  for(const n of Object.keys(f.z))for(const k of [1.5,2,2.5,3]){
    if(gold&&+n===20&&k===2)continue;
    flags['z_'+n+'_'+k]=gold?z(n,k):add(z(n,k));
  }
  for(const [n,val] of Object.entries(f.vw)){
    flags['vw_'+n+'_align']=add(trend(val));
    flags['vw_'+n+'_fade']=add(trend(-val));
  }
  for(const [n,[k,d]] of Object.entries(f.stoch)){
    flags['stoch_'+n+'_dir']=add(trend(k-d));
    for(const l of [80,90])flags['stoch_'+n+'_'+l]=add(limit(k,l));
  }
  for(const n of [63,126,252])for(const q of [60,75,90]){
    const key=n+'_'+q,high=v[key];
    if(gold){
      flags['vix_'+key+'_hi']=add(high);
      flags['vix_'+key+'_lo']=add(high==null?null:!high);
    }else if(key!=='252_75')flags['vix_'+key]=either(high,mainEMA);
  }
  for(const n of [7,14,28]){
    for(const k of [70,80])flags['rsi_'+n+'_'+k]=add(limit(f.rsi[n],k));
    for(const k of [1,1.5,2])flags['atr_'+n+'_'+k]=add(f.atr[n]>0?risk>=k*f.atr[n]:null);
  }
  return flags;
}
export async function slice(market,y,annotate){
  const gold=market==='gold',from=utc(y),start=utc(y-1,11),end=y===2026?utc(y,11,19):utc(y+1);
  const bars=await download(y,start,end,gold?'xau':'nas100');
  const hash=validate(bars,start,end).sha256;
  if(y>=2021)assert.equal(hash,ref(market).coverage[y-2021].sha256);
  const raw=new Map();
  const capture=(b,c)=>{
    const trades=obsidianTrades(b,c);
    for(const t of trades)raw.set(t.id,t);
    return trades;
  };
  let rows;
  if(gold){
    const old={...OBS_RR};
    try{
      OBS_RR.g1=OBS_RR.g3=6;
      rows=prepare(capture({'5m':bars},{from,market:'xau'}),from,end);
      for(const row of rows)row.end+=300;
    }finally{Object.assign(OBS_RR,old);}
  }else rows=simulate(bars,from,end,null,capture);
  const csv=fs.readFileSync('vix.csv','utf8'),vix=prior(parseVix(csv));
  const series=indicators(bars,new Set(rows.map(x=>raw.get(x.id).log[0].t)));
  const flags=rows.map((x,i)=>{
    const t=raw.get(x.id),clock=t.log[0].t;
    assert.ok(Number.isFinite(clock)&&clock<=x.t,'Signal timing '+clock);
    x.market=market;x.index=i;
    return series.has(clock)?rules(gold,series.get(clock),vix(clock),t.side,Math.abs(t.entry-t.stop)):{};
  });
  if(annotate)annotate(rows,raw,bars);
  const books={},matched={},missing={};
  const keys=Object.keys(flags.find(f=>f.base!==undefined));
  const complete=flags.map(f=>keys.every(k=>f[k]!=null));
  for(const key of keys){
    missing[key]=flags.filter(x=>x[key]==null).length;
    matched[key]=replay(rows.filter((x,i)=>complete[i]&&flags[i][key]),gold?'control':'skip09').map(x=>x.index);
    books[key]=replay(rows.filter((x,i)=>flags[i][key]!==false),gold?'control':'skip09').map(x=>x.index);
  }
  fs.writeFileSync('periods-'+market+'-'+y+'.json',JSON.stringify({hash,vix:createHash('sha256').update(csv).digest('hex'),rows,books,matched,missing,excluded:complete.filter(x=>!x).length}));
}

const metric=groups=>{
  const m=combine(groups,1);
  return {n:m.n,net:m.ordinary.net,dd:m.ordinary.dd,stress:m.double.net,stressDD:m.double.dd};
};
const blocks=[[0,3],[3,5],[5,7],[7,9]];
function report(clean){
  const data=years.map(y=>['gold','nasdaq'].map(m=>read('periods-'+m+'-'+y+'.json')));
  assert.equal(new Set(data.flat().map(x=>x.vix)).size,1);
  if(clean)for(const pair of data)for(const s of pair){s.books=s.matched;for(const k in s.missing)s.missing[k]=0;}
  const keys=data[0].map(x=>Object.keys(x.books));
  const groups=(p,hour)=>data.map(pair=>pair.flatMap((s,i)=>s.books[p[i]].map(j=>s.rows[j]).filter(t=>!(hour&&!i&&t.hour===6))));
  const control=['base','base'];
  const original=groups(control,false),accepted=[];
  if(!clean){
  assert.deepEqual(combine(original.slice(3),1,accepted),ref('cross').portfolio.candidateSingle.all);
  const ids=new Set(accepted.map(x=>'v2-'+x.id));
  const old=read('history/obsidian/v2.json').records;
  assert.equal(ids.size,old.length);
  assert.ok(old.every(t=>ids.has(t.id)));
  assert.equal(metric(groups(control,true).slice(3)).net,236.42403);
  }
  const missing=(p,i,j)=>data.slice(i,j).reduce((a,pair)=>a+pair[0].missing[p[0]]+pair[1].missing[p[1]],0);
  const summarize=(p,hour=false)=>{
    const gs=groups(p,hour);
    return {p,hour,missing:missing(p,0,9),recent:metric(gs.slice(3)),all:metric(gs),periods:blocks.map(([i,j])=>metric(gs.slice(i,j)))};
  };
  const eligible=(v,b)=>v.n>=b.n/2&&v.dd<=b.dd;
  const passes=(a,b)=>a.missing===0&&a.periods.every((v,i)=>eligible(v,b.periods[i])&&v.net>b.periods[i].net&&v.stress>Math.max(0,b.periods[i].stress));
  const bases=[summarize(control),summarize(control,true)];
  const grid=[];
  for(const i of [0,1])for(const key of keys[i].slice(1))for(const h of [false,true]){
    const p=[...control];p[i]=key;
    const v=summarize(p,h);
    v.pass=passes(v,bases[+h]);grid.push(v);
  }
  const pick=(a,b)=>{
    const base=metric(original.slice(a,b));
    return keys.map((list,i)=>{
      const ranked=list.map(k=>{
        const p=[...control];p[i]=k;
        if(missing(p,a,b)&&k!=='base')return null;
        const v=metric(groups(p,false).slice(a,b));
        return eligible(v,base)?{k,score:v.stress-v.dd}:null;
      }).filter(Boolean).sort((a,b)=>b.score-a.score);
      return ranked[0].k;
    });
  };
  const selected=pick(3,7),locked=summarize(selected);
  locked.pass=passes(locked,bases[0]);
  const rolling=[],annual=[];
  for(let i=3;i<9;i++){
    const p=pick(i-2,i),g=groups(p,false)[i];
    rolling.push(g);
    annual.push({year:years[i],p,missing:missing(p,i,i+1),result:metric([g]),base:metric([original[i]])});
  }
  const walk={annual,total:metric(rolling),base:metric(original.slice(3))};
  const pass=grid.filter(x=>x.pass);
  const best=(mode)=>[...grid].sort((a,b)=>b[mode].net-a[mode].net)[0];
  const families={};
  for(const i of [0,1])for(const k of ['ema','vw','stoch','z','atr','vix','rsi']){
    const set=grid.filter(v=>!v.hour&&!v.missing&&v.p[i].startsWith(k+'_'));
    const top=set.sort((a,b)=>b.recent.net-a.recent.net)[0];
    families[(i?'nasdaq':'gold')+'_'+k]={key:top?.p[i],n:set.length,improve:set.filter(x=>x.recent.net>bases[0].recent.net).length,net:top?.recent.net,dd:top?.recent.dd,stress:top?.recent.stress,early:top?.periods[0].net};
  }
  const summary={excluded:data.map(pair=>pair.map(x=>x.excluded)),count:grid.length,complete:grid.filter(x=>!x.missing).length,bases,locked,walk,pass:pass.length,bestRecent:best('recent'),bestAll:best('all'),families};
  for(const [k,v] of Object.entries(summary))console.log((clean?'CLEAN ':'STUDY ')+k+' '+JSON.stringify(v));
  for(const v of grid)console.log((clean?'MATCH ':'GRID ')+JSON.stringify([...v.p,+v.hour,v.missing,+v.pass,...[v.recent,v.all,...v.periods].flatMap(b=>[b.n,b.net,b.dd,b.stress])]));
  fs.writeFileSync(clean?'period-clean.json':'period-study.json',JSON.stringify({summary,grid,hashes:data.map(row=>row.map(x=>x.hash)),vix:data[0][0].vix},null,2));
}
if(process.argv[1]&&pathToFileURL(process.argv[1]).href===import.meta.url){
  if(process.argv[2]==='report'){report(false);report(true);}
  else await slice(process.argv[2],Number(process.argv[3]));
}

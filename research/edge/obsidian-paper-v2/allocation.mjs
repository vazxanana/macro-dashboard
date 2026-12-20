import assert from 'node:assert/strict';
import {combine} from './cross.mjs';
import fs from 'node:fs';
import {vote,variation} from './intraday.mjs';

const order=(a,b)=>a.t-b.t||a.market.localeCompare(b.market)||a.id.localeCompare(b.id);
export function allocate(rows,{rank=()=>0,skip=()=>false,weight=()=>1}={}) {
  const picked=[];
  let last=null;
  for(const x of [...rows].sort((a,b)=>a.t-b.t||rank(b)-rank(a)||order(a,b))) {
    if(last && (last.end??Infinity)>x.t)continue;
    // No last-trade outcome is used until strictly after the closing timestamp.
    const prior=last && last.end<x.t?last:null;
    const state={prior,gap:last?x.t-last.end:Infinity,same:last?.market===x.market,
      repeat:last?.market===x.market && last.direction===x.direction};
    if(skip(x,state))continue;
    const size=weight(x,state);
    assert.ok(size>0 && size<=1);
    picked.push(size===1?x:{...x,net:x.net==null?null:size*x.net,cost:size*x.cost});
    last=x;
  }
  return picked;
}
const round=x=>+x.toFixed(5);
function stats(groups,accepted=[]) {
  const r=combine(groups,1,accepted);
  return [r.n,r.ordinary.net,r.ordinary.dd,r.double.net,r.double.dd];
}
export function allocationReview(selected,data) {
  const base=[];
  assert.deepEqual(stats(selected,base),[2175,405.522,21.49753,319.10469,25.7954]);
  const ids=rows=>new Set(rows.map(x=>x.record.id));
  const original=ids(base);
  const reports=[];
  function report(name,policy) {
    const groups=selected.map(g=>allocate(g,policy)), picks=[];
    const full=stats(groups,picks), now=ids(picks);
    if(name==='control')assert.deepEqual(picks,base);
    const delta=(i,j)=>{
      const ref=stats(selected.slice(i,j));
      return stats(groups.slice(i,j)).map((v,k)=>round(v-ref[k]));
    };
    const blocks=Array(24).fill(0);
    for(const [sign,xs] of [[1,picks],[-1,base]])for(const x of xs) {
      const d=new Date(x.t*1000);
      blocks[(d.getUTCFullYear()-2021)*4+Math.floor(d.getUTCMonth()/3)]+=sign*x.net;
    }
    const norm=Math.hypot(...blocks);
    const unit=blocks.map(x=>norm>1e-8?x/norm:0);
    reports.push({unit,result:{name,full,early:delta(0,4),recent:delta(4,6),
      removed:base.filter(x=>!now.has(x.record.id)).length,added:picks.filter(x=>!original.has(x.record.id)).length,
      annual:groups.map((_,i)=>delta(i,i+1)[1]),interval:variation(base,picks),withoutBestQuarter:round(full[1]-405.522-Math.max(...blocks))}});
  }
  report('control',{});
  report('Nasdaq first',{rank:x=>+(x.market==='nasdaq')});
  report('Lower cost first',{rank:x=>-x.cost});
  report('Stronger history first',{rank:x=>x.sums[0][20]??0});
  for(const minutes of [5,15,30,60]) {
    for(const [key,condition] of Object.entries({
      any:()=>true,repeat:s=>s.repeat,reverse:s=>s.same&&!s.repeat,
      switch:s=>!s.same,loss:s=>s.prior?.net<0,win:s=>s.prior?.net>0
    })) if(minutes>5 || !['loss','win'].includes(key)) report(key+' '+minutes,{skip:(_,s)=>s.gap<minutes*60 && condition(s)});
  }
  for(const [name,weak] of Object.entries({
    'Rule losing':x=>x.sums[2][20]<0,
    'Direction losing':x=>x.sums[1][20]<0,
    'Both losing':x=>x.sums[2][20]<0 && x.sums[1][20]<0,
    'Market cooling':x=>x.sums[0][10]<0,
    'Market recovering':x=>x.sums[0][40]<0,
  })) {
    report(name,{skip:weak});
    report(name+' half',{weight:x=>weak(x)?0.5:1});
  }

  const signals=selected.map((_,i)=>{
    const file=JSON.parse(fs.readFileSync('signals-nasdaq-'+(2021+i)+'.json'));
    assert.equal(file.hash,data[i+1][1].hash);
    assert.equal(file.y,2021+i);
    assert.equal(file.name,'nasdaq');
    return file.signals.big;
  });
  for(const market of ['gold','nasdaq','both']){
    const flip=(x,s)=>s.gap===0 && s.same && !s.repeat && (market==='both'||x.market===market);
    if(market!=='both')report('Flip '+market,{skip:flip});
    for(const minutes of [30,45,60,75,90,120]){
      const conflict=x=>x.market==='nasdaq' && x.direction*vote(
        signals[new Date(x.t*1000).getUTCFullYear()-2021],x.t,minutes*60)<0;
      report('Flip '+market+' and Big '+minutes,{skip:(x,s)=>flip(x,s)||conflict(x)});
    }
  }

  // Use the same random signs for all policies to preserve their dependence.
  // This adjusts only this batch under a symmetric independent-quarter null.
  let seed=12202026;
  const maxima=Array.from({length:20000},()=>{
    const signs=Array.from({length:24},()=>{
      seed=(Math.imul(seed,1664525)+1013904223)>>>0;
      return seed>=2147483648?1:-1;
    });
    return Math.max(...reports.map(({unit})=>unit.reduce((sum,x,i)=>sum+x*signs[i],0)));
  });
  for(const {unit,result} of reports){
    const observed=unit.reduce((s,x)=>s+x,0);
    const adjusted=(1+maxima.filter(v=>v>=observed-1e-10).length)/(1+maxima.length);
    console.log(JSON.stringify({...result,adjusted:round(adjusted)}));
  }
}

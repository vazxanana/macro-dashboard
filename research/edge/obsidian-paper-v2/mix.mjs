import fs from 'node:fs';
import assert from 'node:assert/strict';
import {combine} from './cross.mjs';
const years=Array.from({length:12},(_,i)=>2015+i);
const data=years.map(y=>['gold','nasdaq'].map(m=>JSON.parse(fs.readFileSync('periods-'+m+'-'+y+'.json'))));
assert.equal(new Set(data.flat().map(x=>x.vix)).size,1);

// Maintain the same underlying opportunities for every policy, even when paused.
function annotate(groups,mult){
  const closed=groups.flat().filter(x=>x.net!=null).sort((a,b)=>a.end-b.end||a.id.localeCompare(b.id));
  const history=new Map();
  let i=0;
  const keys=x=>[x.market,x.rule+'_'+x.direction,x.rule];
  return groups.map(rows=>[...rows].sort((a,b)=>a.t-b.t).map(x=>{
    while(i<closed.length&&closed[i].end<x.t){
      const y=closed[i++];
      assert.ok(y.end>=y.t);
      for(const k of keys(y)){
        const h=history.get(k)||[];
        h.push(y.net-(mult-1)*y.cost);
        if(h.length>80)h.shift();
        history.set(k,h);
      }
    }
    const sums=keys(x).map(k=>{
      const h=history.get(k)||[];
      return Object.fromEntries([10,15,20,30,40,60,80].map(n=>[n,h.length<n?null:h.slice(-n).reduce((a,b)=>a+b,0)]));
    });
    return {...x,sums};
  }));
}



function allowed(mask,x){
  const f=x.f;
  if((mask&1)&&f.london>=-30&&f.london<30)return false;
  if((mask&2)&&x.market==='nasdaq'&&f.own3>0&&f.other3<0)return false;
  if((mask&4)&&f.vol>2.5)return false;
  return true;
}
const names=['sweep','L','N','LN','V','LV','NV','LNV'];
function measure(groups,m,a=[]){
  const v=combine(groups,1,a),p=m===1?v.ordinary:v.double;
  return [v.n,p.net,p.dd];
}
const round=x=>+x.toFixed(5);
for(const sample of ['books','matched']){
  const groups=data.map(pair=>pair.flatMap((s,i)=>s[sample][i?'base':'stoch_21_90'].map(j=>s.rows[j]).filter(x=>i||x.hour!==6)));
  if(sample==='books'){
    const history=groups.flat().filter(x=>x.net!=null).sort((a,b)=>a.end-b.end||a.id.localeCompare(b.id));
    const seed=Object.fromEntries(['gold','nasdaq'].map(k=>[k,history.filter(x=>x.market===k).slice(-20).map(x=>[x.end,x.net,x.cost])]));
    console.log('SEED '+JSON.stringify(seed));
  }
  for(const m of [1,2]){
    const rows=annotate(groups,m).map(xs=>xs.filter(x=>!(x.sums[0][20]<0)&&!(x.f['12_6']>=2)));
    for(const [mask,id] of names.entries()){
      const g=rows.map(xs=>xs.filter(x=>allowed(mask,x))),a=[];
      const recent=measure(g.slice(6),m,a),full=measure(g,m);
      const blocks=[[0,3],[3,6],[6,8],[8,10],[10,12]].map(([i,j])=>measure(g.slice(i,j),m));
      const months=Array(72).fill(0);
      for(const x of a){
        const d=new Date(x.end*1000),i=(d.getUTCFullYear()-2021)*12+d.getUTCMonth();
        months[i]+=x.net-(m-1)*x.cost;
      }
      assert.ok(Math.abs(months.reduce((s,v)=>s+v,0)-recent[1])<.001);
      if(sample==='books'&&mask===0)assert.equal(recent[1],m===1?378.75782:275.47503);
      if(sample==='books'&&m===1&&[1,2,4].includes(mask))assert.equal(recent[1],({1:396.2293,2:384.542,4:383.36057})[mask]);
      const byMarket=['gold','nasdaq'].map(k=>round(a.filter(x=>x.market===k).reduce((s,x)=>s+x.net-(m-1)*x.cost,0)));
      console.log('MIX '+JSON.stringify({sample,m,id,recent,full,blocks,byMarket,years:g.map(xs=>measure([xs],m)[1]),months:months.map(round)}));
    }
  }
}

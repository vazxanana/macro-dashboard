import fs from 'node:fs';
import assert from 'node:assert/strict';
import {combine} from './cross.mjs';

const years=Array.from({length:12},(_,i)=>2015+i);
const data=years.map(y=>['gold','nasdaq'].map(m=>JSON.parse(fs.readFileSync('periods-'+m+'-'+y+'.json'))));
assert.equal(new Set(data.flat().map(x=>x.vix)).size,1);

// Use only strictly earlier opportunities, including those blocked at portfolio level.
function annotate(rows){
  const past={gold:[],nasdaq:[]};
  const out=[];
  for(const x of [...rows].sort((a,b)=>a.t-b.t)){
    assert.ok(x.cost>0 && Number.isFinite(x.cost));
    const own=past[x.market],other=past[x.market==='gold'?'nasdaq':'gold'];
    const last=other.findLast(y=>y.t<x.t);
    const prev=own.filter(y=>y.t<x.t).slice(-40);
    const costs=prev.map(y=>y.cost).sort((a,b)=>a-b);
    const rel=prev.length===40?x.cost/((costs[19]+costs[20])/2):1;
    const age=last?(x.t-last.t)/60:Infinity;
    const same=last && last.key.split(':')[1]===x.key.split(':')[1];
    out.push({...x,rel,age,same});
    own.push(x);
  }
  return out;
}
const filters={control:()=>true};
for(const m of [30,90,240]){
  filters['first'+m]=x=>x.age>m;
  filters['avoidSame'+m]=x=>x.age>m||!x.same;
  filters['avoidOpposite'+m]=x=>x.age>m||x.same;
  filters['avoidExpensiveFollower'+m]=x=>x.age>m||x.rel<=1;
}
for(const k of [1,1.25,1.5])filters['relative'+k]=x=>x.rel<=k;
for(const k of [.03,.05,.07]){
  filters['cap'+k]=x=>x.cost<=k;
  filters['reserve'+k]=x=>x.cost<=k||x.rel<=1;
  filters['budget'+k]=x=>x.cost<=k&&x.rel<=1.5;
}
function metrics(groups){
  const a=[],v=combine(groups,1,a);
  return [v.n,v.ordinary.net,v.ordinary.dd,v.double.net,v.double.dd,a.filter(x=>x.market==='gold').length];
}
for(const sample of ['books','matched'])for(const parent of ['v2','stoch']){
  const groups=data.map(pair=>annotate(pair.flatMap((s,i)=>{
    const goldGate=i===0&&parent==='stoch';
    return s[sample][goldGate?'stoch_21_90':'base'].map(j=>s.rows[j]).filter(x=>!goldGate||x.hour!==6);
  })));
  if(sample==='books')assert.equal(metrics(groups.slice(6))[1],parent==='v2'?207.29592:300.64907);
  for(const [name,keep] of Object.entries(filters)){
    const g=groups.map(rows=>rows.filter(keep));
    const blocks=[[0,3],[3,6],[6,8],[8,10],[10,12]].map(([a,b])=>metrics(g.slice(a,b)));
    const full=metrics(g), recent=metrics(g.slice(6)), annual=g.map(row=>metrics([row]));
    console.log('SLOT '+JSON.stringify({sample,parent,name,full,recent,blocks,annual}));
  }
}

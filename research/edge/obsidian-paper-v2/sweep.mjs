import fs from 'node:fs';
import assert from 'node:assert/strict';
import {combine} from './cross.mjs';
import {slice} from './periods.mjs';


function describe(b,i,side){
  if(i==null||i<100)return {};
  const f={};
  for(const n of [8,10,12,14,16]){
    let count=0;
    for(let j=i;j>i-8;j--){
      const prior=b.slice(j-n,j),bar=b[j];
      const level=side>0?Math.min(...prior.map(x=>x.low)):Math.max(...prior.map(x=>x.high));
      if(side>0?bar.low<level&&bar.close>level:bar.high>level&&bar.close<level)count++;
      const span=i-j+1;
      if([4,6,8].includes(span))f[n+'_'+span]=count;
    }
  }
  return f;
}
const fixture=Array.from({length:120},()=>({high:3,low:1,close:2}));
fixture[112].low=0;
fixture[117].low=-1;
assert.equal(describe(fixture,117,1)['12_6'],2);
assert.equal(describe(fixture,117,1)['12_4'],1);
assert.equal(describe(fixture,117,-1)['12_6'],0);
if(process.argv[2]){
  await slice(process.argv[2],Number(process.argv[3]),(rows,raw,bars)=>{
    const at=new Map(bars.map((b,i)=>[b.time+300,i]));
    for(const x of rows){
      const t=raw.get(x.id),clock=t.log[0].t;
      assert.ok(clock<=x.t);
      x.f=describe(bars,at.get(clock),t.side);
      x.direction=t.side;
    }
  });
  process.exit(0);
}

const years=Array.from({length:12},(_,i)=>2015+i);
const data=years.map(y=>['gold','nasdaq'].map(m=>JSON.parse(fs.readFileSync('periods-'+m+'-'+y+'.json'))));
assert.equal(new Set(data.flat().map(x=>x.vix)).size,1);

// Maintain the same underlying opportunities for every policy, even when paused.
function annotate(groups,mult){
  const closed=groups.flat().filter(x=>x.net!=null).sort((a,b)=>a.end-b.end||a.id.localeCompare(b.id));
  const history=new Map();
  let i=0;
  const keys=x=>[x.market,x.rule+'_'+x.direction,x.rule+'_'+(x.f.vol>=1?'fast':'slow')];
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


function measure(g,m,a=[]){
  const v=combine(g,1,a),p=m===1?v.ordinary:v.double;
  return [v.n,p.net,p.dd];
}
const round=x=>+x.toFixed(5);
function placebo(rows,m,reject,target){
  const strata=new Map();
  rows.forEach((xs,y)=>xs.forEach(x=>{
    const key=[y,x.market,x.rule,x.direction].join('/');
    if(!strata.has(key))strata.set(key,{list:[],n:0});
    const v=strata.get(key);v.list.push(x);if(reject(x))v.n++;
  }));
  let seed=20261220;
  const values=[];
  for(let trial=0;trial<1000;trial++){
    const skip=new Set();
    for(const {list,n} of strata.values()){
      for(let i=0;i<n;i++){
        seed=(Math.imul(seed,1664525)+1013904223)>>>0;
        const j=i+Math.floor(seed/4294967296*(list.length-i));
        [list[i],list[j]]=[list[j],list[i]];
        skip.add(list[i]);
      }
    }
    values.push(measure(rows.map(xs=>xs.filter(x=>!skip.has(x))),m)[1]);
  }
  values.sort((a,b)=>a-b);
  return {p05:values[49],median:values[499],p95:values[949],atLeast:values.filter(v=>v>=target).length};
}
for(const sample of ['books','matched']){
  const groups=data.map(pair=>pair.flatMap((s,i)=>s[sample][i?'base':'stoch_21_90'].map(j=>s.rows[j]).filter(x=>i||x.hour!==6)));
  for(const m of [1,2]){
    const rows=annotate(groups,m).map(xs=>xs.filter(x=>!(x.sums[0][20]<0)));
    const ref=[],base=measure(rows.slice(6),m,ref),baseSet=new Set(ref);
    const sum=xs=>round(xs.reduce((s,x)=>s+x.net-(m-1)*x.cost,0));
    function score(id,reject,detail=false){
      const g=rows.map(xs=>xs.filter(x=>!reject(x)));
      const a=[],recent=measure(g.slice(6),m,a),accepted=new Set(a);
      const lost=ref.filter(x=>!accepted.has(x)),added=a.filter(x=>!baseSet.has(x));
      const direct=lost.filter(reject),indirect=lost.filter(x=>!reject(x));
      const change=[direct,indirect,added].map(xs=>[xs.length,sum(xs)]);
      assert.ok(Math.abs(recent[1]-base[1]+sum(lost)-sum(added))<.0001);
      const blocks=[[0,3],[3,6],[6,8],[8,10],[10,12]].map(([i,j])=>measure(g.slice(i,j),m)[1]);
      const row={sample,m,id,recent,full:measure(g,m),blocks,change};
      if(detail){
        row.annual=g.map(xs=>measure([xs],m)[1]);
        row.byMarket=['gold','nasdaq'].map(k=>sum(a.filter(x=>x.market===k)));
        if(id==='12_6_both'&&sample==='books'){
          assert.equal(recent[1],m===1?378.75782:275.47503);
          row.random=placebo(rows.slice(6),m,reject,recent[1]);
        }
      }
      console.log('SWEEP '+JSON.stringify(row));
    }
    score('control',()=>false,true);
    for(const n of [8,10,12,14,16])for(const w of [4,6,8])for(const scope of ['gold','nasdaq','both']){
      score([n,w,scope].join('_'),x=>(scope==='both'||x.market===scope)&&x.f[n+'_'+w]>=2,n===12&&w===6);
    }
    for(const k of [1,3])score('count'+k,x=>x.f['12_6']>=k);
    score('vote',x=>[8,10,12,14,16].filter(n=>x.f[n+'_6']>=2).length>=3);
  }
}

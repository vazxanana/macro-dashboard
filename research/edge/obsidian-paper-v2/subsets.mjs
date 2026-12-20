import assert from 'node:assert/strict';
import {stacks} from './confluence-grid.mjs';
import {measure} from './overall.mjs';

export const labels=['goldFailedBreak','goldInside','nasdaqWeak','goldWeak','nasdaqFailedBreak','nasdaqReclaim','nasdaqBreak','goldStretch','goldBand'];
export function pack(extra,f){
  return (extra&3)|((extra&56)>>1)|(f.bits<<5)|(f.hits.has('16/70')?256:0);
}
const round=x=>+x.toFixed(5);
export function study(selected,data){
  stacks(selected,data,false,(rows,tables,masks,simulate)=>{
    const totals=[[],[],[]];
    const lookup=tables.map((t,i)=>new Map(rows.map(x=>[x,pack(masks[i].get(x)??0,t.get(x))])));
    for(let bits=0;bits<512;bits++){
      const runs=lookup.map((map,i)=>{
        const groups=simulate(x=>!!(map.get(x)&bits));
        const {rows:trades,...m}=measure(groups);
        if(!bits)assert.equal(m.net,483.17254);
        if(bits===511)assert.equal(m.net,[581.31237,508.52128,506.82331][i]);
        const annual=groups.map(g=>round(g.reduce((s,x)=>s+(x.net??0),0)));
        const quarters=Array(24).fill(0);
        for(const x of trades){
          const d=new Date(x.t*1000);
          quarters[(d.getUTCFullYear()-2021)*4+Math.floor(d.getUTCMonth()/3)]+=x.net;
        }
        const {rows:_,...early}=measure(groups.slice(0,4));
        return {...m,annual,quarters:quarters.map(round),early};
      });
      runs.forEach((r,i)=>totals[i].push(r.net));
      console.log(JSON.stringify({bits,rules:labels.filter((_,i)=>bits&(1<<i)),runs}));
    }
    console.log(JSON.stringify({labels,marginal:totals.map(v=>contributions(v).map(round))}));
  });
}

// Average marginal net over every ordering of the rules.
export function contributions(values){
  const n=Math.log2(values.length);
  assert.ok(Number.isInteger(n)&&n>=1&&n<=20);
  const factorial=[1];
  for(let i=1;i<=n;i++)factorial[i]=i*factorial[i-1];
  return Array.from({length:n},(_,j)=>{
    let value=0;
    for(let i=0;i<values.length;i++)if(!(i&(1<<j))){
      const k=i.toString(2).split('1').length-1;
      value+=(values[i|(1<<j)]-values[i])*factorial[k]*factorial[n-k-1]/factorial[n];
    }
    return value;
  });
}

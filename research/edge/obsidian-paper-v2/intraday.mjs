import fs from 'node:fs';
import assert from 'node:assert/strict';
import {combine} from './cross.mjs';

// A desk gets one vote, regardless of how often it fired. Mixed directions abstain.
export function vote(pairs,t,seconds) {
  let lo=0, hi=pairs.length;
  while(lo<hi) {
    const mid=(lo+hi)>>1;
    if(pairs[mid][0]+300<=t)lo=mid+1;
    else hi=mid;
  }
  let side=0;
  for(let i=lo-1;i>=0 && pairs[i][0]>=t-seconds;i--) {
    if(side && side!==pairs[i][1])return 0;
    side=pairs[i][1];
  }
  return side;
}
const read = file => JSON.parse(fs.readFileSync(file));
const round = x=>+x.toFixed(5);
function score(groups,accepted=[]) {
  const {n,ordinary,double}=combine(groups,1,accepted);
  return [n,ordinary.net,ordinary.dd,double.net,double.dd];
}
// Resample paired calendar quarters. Descriptive only, with no search adjustment.
export function variation(base,variant) {
  const blocks=Array(24).fill(0);
  for(const [sign,rows] of [[-1,base],[1,variant]])for(const x of rows) {
    const d=new Date(x.t*1000), i=(d.getUTCFullYear()-2021)*4+Math.floor(d.getUTCMonth()/3);
    assert.ok(i>=0 && i<24);
    blocks[i]+=sign*x.net;
  }
  let seed=20261220;
  const samples=Array.from({length:5000},()=>{
    let sum=0;
    for(let i=0;i<24;i++) {
      seed=(Math.imul(seed,1664525)+1013904223)>>>0;
      sum+=blocks[Math.floor(seed/4294967296*24)];
    }
    return sum;
  }).sort((a,b)=>a-b);
  return [round(samples[125]),round(samples[4874])];
}
export function intraday(selected) {
  const baseline=[];
  assert.deepEqual(score(selected,baseline),[2175,405.522,21.49753,319.10469,25.7954]);
  const before = new Set(baseline);
  const years=selected.map((_,i)=>2021+i);
  for(const market of ['gold','nasdaq']) {
    const sources=years.map(y=>{
      const file=read('signals-'+market+'-'+y+'.json');
      assert.equal(file.name,market);
      assert.equal(file.y,y);
      assert.equal(file.hash,read('periods-'+market+'-'+y+'.json').hash);
      for(const rows of Object.values(file.signals)) {
        assert.ok(rows.every(([t,s],i)=>Number.isInteger(t) && [1,-1].includes(s) &&
          (!i||t>=rows[i-1][0]) && new Date(t*1000).getUTCFullYear()===y));
      }
      return file.signals;
    });
    const expected=Object.keys(sources[0]);
    for(const source of sources) {
      assert.deepEqual(Object.keys(source),expected);
      if(market==='nasdaq') {
        const nq1=new Set(source.nq1.map(pair=>pair.join(':')));
        assert.ok(source.nq2.every(pair=>nq1.has(pair.join(':'))));
      }
    }
    const keys=expected.filter(key=>sources.every(s=>s[key].length>0));
    for(const desk of expected.filter(k=>!keys.includes(k))) {
      console.log(JSON.stringify({market,desk,skipped:true,counts:sources.map(s=>s[desk].length)}));
    }
    if(market==='nasdaq') {
      // Exploratory stability checks selected after viewing the one-hour result.
      for(const [minutes,delay] of [[30,0],[45,0],[60,0],[75,0],[90,0],[120,0],[60,1440],[60,10080]]) {
        const filtered=selected.map((rows,i)=>rows.filter(x=>x.market!==market ||
          x.direction*vote(sources[i].big,x.t-delay*60,minutes*60)>=0));
        const accepted=[], full=score(filtered,accepted), after=new Set(accepted);
        console.log(JSON.stringify({sensitivity:true,minutes,delay,full,
          removed:baseline.filter(x=>!after.has(x)).length,
          recent:score(filtered.slice(4)),annual:years.map((_,i)=>round(score([filtered[i]])[1]-score([selected[i]])[1]))}));
      }
    }
    for(const hours of [4,1]) {
      const flags=new Map();
      selected.forEach((rows,i)=>{
        for(const x of rows)if(x.market===market) {
          const votes=Object.fromEntries(keys.map(k=>[k,x.direction*vote(sources[i][k],x.t,hours*3600)]));
          // Nasdaq NQ2 is a subset of NQ1. It cannot provide a second vote.
          const independent=keys.filter(k=>market==='gold'||k!=='nq2');
          votes.consensus=independent.filter(k=>votes[k]<0).length>=2 &&
            independent.every(k=>votes[k]<=0) ? -1 : 0;
          flags.set(x,votes);
        }
      });
      for(const desk of [...keys,'consensus']) {
        const conflict=x=>x.market===market && flags.get(x)[desk]<0;
        const filtered=selected.map(rows=>rows.filter(x=>!conflict(x)));
        const half=selected.map(rows=>rows.map(x=>conflict(x)&&x.net!=null?
          {...x,net:x.net/2,cost:x.cost/2}:x));
        const halfScore=score(half);
        assert.equal(halfScore[0],baseline.length);
        const accepted=[], full=score(filtered,accepted), after=new Set(accepted);
        const delta=(i,j)=>{
          const ref=score(selected.slice(i,j));
          return score(filtered.slice(i,j)).map((v,k)=>round(v-ref[k]));
        };
        console.log(JSON.stringify({market,hours,desk,full,halfScore,halfRecent:score(half.slice(4)),interval:variation(baseline,accepted),
          removed:baseline.filter(x=>!after.has(x)).length,added:accepted.filter(x=>!before.has(x)).length,
          early:delta(0,4),recent:delta(4,6),annual:years.map((_,i)=>delta(i,i+1)[1])}));
      }
    }
  }
}

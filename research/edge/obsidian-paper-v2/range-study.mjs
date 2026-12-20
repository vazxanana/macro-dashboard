import fs from 'node:fs';
import assert from 'node:assert/strict';
import {band} from './band-study.mjs';
import {aggregate} from './oscillators.mjs';
import {review} from './trend-volume.mjs';
import {session} from './vwap.mjs';
import {combine} from './cross.mjs';
import {variation} from './intraday.mjs';

const round=x=>+x.toFixed(5);
const day=86400;
function first(bars,t){
  let lo=0,hi=bars.length;
  while(lo<hi){
    const mid=(lo+hi)>>1;
    if(bars[mid][0]<t)lo=mid+1;else hi=mid;
  }
  return lo;
}
export function levels(bars,t,side,key,minutes,lookback=6){
  const end=first(bars,t),last=bars[end-1];
  if(!last||last[0]+300!==t)return null;
  let a=session(t,key),b=a+minutes*60;
  if(minutes===0){
    b=a;
    for(let k=0;k<5;k++){
      a=session(b-1,key);
      if(first(bars,b)-first(bars,a)>=180)break;
      b=a;
    }
  }else if(t<=b||t-a>8*3600)return null;
  const left=first(bars,a),right=first(bars,b);
  if(right>=end || right-left<(minutes?minutes/5:180))return null;
  let hi=-Infinity,lo=Infinity;
  for(let i=left;i<right;i++){hi=Math.max(hi,bars[i][2]);lo=Math.min(lo,bars[i][3]);}
  if(hi<=lo)return null;
  const pos=p=>side*(p-(hi+lo)/2)/(hi-lo);
  const z=pos(last[1]), prior=pos(bars[end-2][1]);
  let swept=false,opposite=false;
  for(let j=Math.max(right,end-lookback);j<end;j++){
    swept ||= side>0?bars[j][2]>hi:bars[j][3]<lo;
    opposite ||= side>0?bars[j][3]<lo:bars[j][2]>hi;
  }
  return {z,prior,swept,opposite};
}
const rules={
  outside:f=>f.z>0.5, against:f=>f.z< -0.5,
  stretch:f=>f.z>1, farAgainst:f=>f.z< -1,
  centre:f=>Math.abs(f.z)<0.15,
  failed:f=>f.swept&&f.z<0.5,
  reclaimed:f=>f.opposite&&f.z> -0.5,
  fresh:f=>f.z>0.5&&f.prior<=0.5,
  lostMid:f=>f.z<0&&f.prior>=0
};
function score(groups,picks=[]){
  const r=combine(groups,1,picks);
  return [r.n,r.ordinary.net,r.ordinary.dd,r.double.net,r.double.dd];
}
export function study(selected,data){
  const markets=['gold','nasdaq'], rows=selected.flat(), features=new Map(rows.map(x=>[x,{}]));
  const skip=new Set(), sensitivity=new Map();
  const windows=[['UTC',0],['roll',0],...['NY','London','UTC'].flatMap(k=>[15,30,60].map(n=>[k,n]))];
  for(const market of markets){
    const {closes}=JSON.parse(fs.readFileSync('ema-'+market+'.json'));
    const local=rows.filter(x=>x.market===market);
    if(market==='gold'){
      const m=band(aggregate(closes,15),local,15),h=band(aggregate(closes,60),local,60);
      for(const x of local)if(m.get(x)?.failed&&h.get(x)?.htf<0)skip.add(x);
    }
    for(const x of local){
      const variants={};
      for(const n of [10,15,20,25,30])for(const lookback of [3,6,9])
        variants[n+'-'+lookback]=levels(closes,x.t,x.direction,'NY',n,lookback);
      sensitivity.set(x,variants);
    }
    for(const x of local)for(const [key,n] of windows)
      features.get(x)[key+n]=levels(closes,x.t,x.direction,key,n);
  }
  review(selected,data,true,simulate=>{
    const base=[],control=simulate(x=>skip.has(x)),full=score(control,base);
    assert.deepEqual(full,[1824,504.24444,18.23724,433.91449,19.17231]);
    const annual=control.map(g=>score([g])[1]),early=score(control.slice(0,4));
    console.log(JSON.stringify({full,annual,early,later:score(control.slice(4))}));
    const policies=[];
    for(const market of markets)for(const [key,n] of windows)for(const [name,rule] of Object.entries(rules)){
      const id=market+'/'+key+n+'/'+name;
      const veto=x=>x.market===market&&features.get(x)[key+n]&&rule(features.get(x)[key+n]);
      const groups=simulate(x=>skip.has(x)||veto(x));
      policies.push({id,market,veto,groups});
    }
    const rank=(market,end)=>{
      const ref=score(control.slice(0,end)),out=[];
      for(const p of policies.filter(x=>x.market===market)){
        const train=p.groups.slice(0,end),s=score(train);
        const wins=train.filter((g,i)=>score([g])[1]>annual[i]).length;
        if(wins>=Math.ceil(end*0.7)&&s[0]>=ref[0]*0.85&&s[1]>ref[1]&&s[2]<=ref[2]&&s[3]>ref[3]&&s[4]<=ref[4])
          out.push({p,stress:s[3]});
      }
      return out.sort((a,b)=>b.stress-a.stress).map(x=>x.p);
    };
    const winners=markets.map(m=>rank(m,4)[0]).filter(Boolean);
    const combineRules=set=>simulate(x=>skip.has(x)||set.some(p=>p.veto(x)));
    function report(id,groups,chosen){
      const picks=[],result=score(groups,picks),a=new Set(base),b=new Set(picks);
      const delta=groups.map((g,i)=>round(score([g])[1]-annual[i]));
      console.log(JSON.stringify({id,chosen,result,delta,later:score(groups.slice(4)),
        removed:base.filter(x=>!b.has(x)).length,added:picks.filter(x=>!a.has(x)).length,
        interval:chosen?variation(base,picks):undefined}));
    }
    for(const p of policies)report(p.id,p.groups,winners.includes(p));
    report('combined',combineRules(winners),true);
    const rolling=control.slice(0,3);
    for(let y=3;y<6;y++){
      const set=markets.map(m=>rank(m,y)[0]).filter(Boolean);
      rolling.push(combineRules(set)[y]);
      console.log(JSON.stringify({year:2021+y,selected:set.map(p=>p.id)}));
    }
    report('expanding',rolling,true);
    const byId=id=>policies.find(p=>p.id===id).veto;
    const a=byId('nasdaq/NY15/reclaimed'),b=byId('nasdaq/NY30/fresh'),c=byId('gold/NY30/stretch');
    for(const [name,set] of [['AB',[a,b]],['AC',[a,c]],['BC',[b,c]],['ABC',[a,b,c]]])
      report('post-'+name,simulate(x=>skip.has(x)||set.some(test=>test(x))),false);
    for(const n of [10,15,20,25,30])for(const lookback of [3,6,9]){
      const groups=simulate(x=>{
        const f=sensitivity.get(x)[n+'-'+lookback];
        return skip.has(x)||(x.market==='nasdaq'&&f&&rules.reclaimed(f));
      });
      report('sensitivity-'+n+'-'+lookback,groups,false);
    }
    // Joint quarter randomisation over the original screen only.
    const vectors=policies.map(p=>{
      const blocks=Array(24).fill(0), picks=[];
      score(p.groups,picks);
      for(const [sign,xs] of [[-1,base],[1,picks]])for(const x of xs){
        const d=new Date(x.t*1000);
        blocks[4*(d.getUTCFullYear()-2021)+Math.floor(d.getUTCMonth()/3)]+=sign*x.net;
      }
      const norm=Math.hypot(...blocks);
      return blocks.map(v=>norm>1e-8?v/norm:0);
    });
    let seed=1220;
    const maxima=Array.from({length:10000},()=>{
      const signs=Array.from({length:24},()=>{
        seed=(Math.imul(seed,1664525)+1013904223)>>>0;
        return seed>=2147483648?1:-1;
      });
      return Math.max(...vectors.map(v=>v.reduce((s,x,i)=>s+x*signs[i],0)));
    });
    for(const veto of [a,b,c]){
      const i=policies.findIndex(p=>p.veto===veto);
      const observed=vectors[i].reduce((a,b)=>a+b,0);
      console.log(JSON.stringify({adjusted:round((1+maxima.filter(x=>x>=observed-1e-10).length)/10001),policy:policies[i].id}));
    }
  });
}

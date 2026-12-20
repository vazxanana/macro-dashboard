import assert from 'node:assert/strict';
import fs from 'node:fs';
import {aggregate,attach} from './oscillators.mjs';
import {snapshots} from './ema-review.mjs';
import {vote,variation} from './intraday.mjs';
import {allocate} from './allocation.mjs';
import {combine} from './cross.mjs';

const read=file=>JSON.parse(fs.readFileSync(file));
const round=x=>+x.toFixed(5);
const anchors={UTC:['UTC',0],London:['Europe/London',480],NY:['America/New_York',570],roll:['America/New_York',1020]};
const clocks=new Map(),starts=new Map();
function start(day,key){
  const id=day+key;
  if(starts.has(id))return starts.get(id);
  const [zone,minute]=anchors[key];
  if(!clocks.has(zone))clocks.set(zone,new Intl.DateTimeFormat('en-GB',{timeZone:zone,hour:'2-digit',hourCycle:'h23'}));
  // All local anchors are after the DST transition. Noon UTC uses that offset.
  const offset=Number(clocks.get(zone).format(day*1000+43200000))-12;
  const value=day+60*minute-offset*3600;
  starts.set(id,value);
  return value;
}
export function session(t,key){
  const day=Math.floor(t/86400)*86400;
  return start(day,key)<=t?start(day,key):start(day-86400,key);
}
export function weighted(bars,lo,hi,equal=false){
  let w=0,avg=0,m2=0;
  for(let i=lo;i<=hi;i++){
    const [,c,h,l,v]=bars[i],p=(c+h+l)/3;
    assert.ok(Number.isFinite(v)&&v>=0);
    if(!v)continue;
    const weight=equal?1:v,delta=p-avg;
    w+=weight;
    avg+=weight*delta/w;
    m2+=weight*delta*(p-avg);
  }
  return w?{avg,sd:Math.sqrt(Math.max(0,m2/w))}:null;
}
const windows=['UTC','London','NY','roll',12,48,96];
export function reading(bars,i,t,key,side,equal=false){
  if(i<0 || bars[i][0]+300!==t)return null;
  const rolling=typeof key==='number';
  let lo=i-key+1;
  if(!rolling){
    const from=session(t,key);
    lo=i+1;
    while(lo>0 && bars[lo-1][0]>=from)lo--;
  }
  if(lo<0 || i-lo+1<6)return null;
  const now=weighted(bars,lo,i,equal);
  if(!now||now.sd===0)return null;
  const prev=rolling&&lo===0?null:weighted(bars,rolling?lo-1:lo,i-1,equal);
  const z=side*(bars[i][1]-now.avg)/now.sd;
  const prior=prev?.sd?side*(bars[i-1][1]-prev.avg)/prev.sd:null;
  return {z,prior};
}
const policies={
  align:f=>f.z<0,fade:f=>f.z>0,
  extended15:f=>f.z>=1.5,extended2:f=>f.z>=2,extended25:f=>f.z>=2.5,
  against15:f=>f.z<=-1.5,against2:f=>f.z<=-2,against25:f=>f.z<=-2.5,
  lost:f=>f.prior!==null&&f.prior>=0&&f.z<0,
  reentry:f=>f.prior>=2&&f.z<2,
  chop:f=>Math.abs(f.z)<0.25,
  stretchedRSI:(f,x)=>f.z>=1.5&&x.rsi>=15,
  stretchedK:(f,x)=>f.z>=1.5&&x.k14>=30
};
function score(groups,out=[]){
  const s=combine(groups,1,out);
  return [s.n,s.ordinary.net,s.ordinary.dd,s.double.net,s.double.dd];
}
export function prepare(selected,data){
  const fields=new Map();
  for(const [index,market] of ['gold','nasdaq'].entries()){
    const {name,hashes,closes}=read('ema-'+market+'.json');
    assert.equal(name,market);
    assert.deepEqual(hashes,data.map(pair=>pair[index].hash));
    assert.ok(closes.every(([t,c,h,l,v],i)=>t%300===0&&(!i||t>closes[i-1][0])&&
      Number.isFinite(h)&&h>=c&&c>=l&&l>0&&Number.isFinite(v)&&v>=0));
    const rows=selected.flat().filter(x=>x.market===market).sort((a,b)=>a.t-b.t);
    const osc=attach(aggregate(closes,15),rows,15);
    const trend=snapshots(aggregate(closes,60),rows.map(x=>x.t),60);
    let i=-1;
    for(const x of rows){
      while(i+1<closes.length&&closes[i+1][0]+300<=x.t)i++;
      const f=trend.get(x.t),o=osc.get(x);
      const state={o,ema:f.sign*x.direction<0&&f.age<(index?3:10),band:index&&o.z20>=2&&o.rsi>=15};
      for(const key of [...windows,36,42,54,60])state[key]=[false,true].map(eq=>reading(closes,i,x.t,key,x.direction,eq));
      fields.set(x,state);
    }
    console.log(JSON.stringify({market,bars:closes.length,zeros:closes.filter(b=>!b[4]).length,rows:rows.length,
      available:windows.map(k=>rows.filter(x=>fields.get(x)[k][0]).length)}));
  }
  selected.forEach((rows,i)=>{
    const file=read('signals-nasdaq-'+(2021+i)+'.json');
    assert.equal(file.hash,data[i+1][1].hash);
    for(const x of rows)fields.get(x).big=x.market==='nasdaq'&&x.direction*vote(file.signals.big,x.t,3600)<0;
  });
  return fields;
}
export function review(selected,data){
  const fields=prepare(selected,data);
  for(const paired of [false,true]){
    const label=paired?'Candidate':'V3';
    const simulate=(groups,filter)=>groups.map(g=>allocate(g,{skip:(x,s)=>{
      const f=fields.get(x);
      return (paired&&(f.ema||f.band||f.big||(s.gap===0&&s.same&&!s.repeat)))||filter(x,f);
    }}));
    const control=simulate(selected,()=>false),base=[];
    const full=score(control,base),early=score(control.slice(0,4)),recent=score(control.slice(4));
    assert.deepEqual(full,paired?[2084,456.50933,20.83602,373.77847,22.52877]:[2175,405.522,21.49753,319.10469,25.7954]);
    const annual=control.map(g=>score([g])[1]);
    const train=selected.slice(0,4),list=[];
    const filter=(p,eq=0)=>(x,f)=>(p.scope==='both'||p.scope===x.market)&&
      !!f[p.key][eq]&&policies[p.rule](f[p.key][eq],f.o);
    for(const key of windows)for(const rule of Object.keys(policies))for(const scope of ['gold','nasdaq','both']){
      const p={key,rule,scope}, groups=simulate(train,filter(p)),s=score(groups);
      const wins=groups.filter((g,i)=>score([g])[1]>annual[i]).length;
      const pass=wins>=3 && s[0]>=early[0]*0.8 && s[1]>early[1]&&s[2]<=early[2]&&s[3]>early[3]&&s[4]<=early[4];
      list.push({...p,s,wins,pass});
    }
    const ranked=list.filter(p=>p.pass).sort((a,b)=>b.s[3]-a.s[3]);
    console.log(JSON.stringify({label,full,early,recent,tried:list.length,passed:ranked.length}));
    for(const p of list){
      const best=p===ranked[0],groups=simulate(selected,filter(p)),picks=[];
      const result=score(groups,picks),later=score(groups.slice(4));
      const before=new Set(base),after=new Set(picks);
      console.log(JSON.stringify({label,...p,best,result,later,
        equal:best?score(simulate(selected,filter(p,1))):undefined,
        removed:base.filter(x=>!after.has(x)).length,added:picks.filter(x=>!before.has(x)).length,
        delta:groups.map((g,i)=>round(score([g])[1]-annual[i])),interval:best?variation(base,picks):undefined}));
    }

    if(!paired)continue;
    for(const key of [36,42,48,54,60])for(const threshold of [1.75,2,2.25]){
      const gate=eq=>(x,f)=>{
        const v=f[key][eq];
        return x.market==='gold'&&v&&v.prior>=threshold&&v.z<threshold;
      };
      const groups=simulate(selected,gate(0)),picks=[];
      const result=score(groups,picks);
      console.log(JSON.stringify({key,threshold,result,equal:score(simulate(selected,gate(1))),
        later:score(groups.slice(4)),delta:groups.map((g,i)=>round(score([g])[1]-annual[i])),
        interval:variation(base,picks)}));
    }
  }
}

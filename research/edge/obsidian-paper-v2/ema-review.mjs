import fs from 'node:fs';
import assert from 'node:assert/strict';
import {allocate} from './allocation.mjs';
import {combine} from './cross.mjs';
import {vote,variation} from './intraday.mjs';

const read=file=>JSON.parse(fs.readFileSync(file));
const round=x=>+x.toFixed(5);

// UTC buckets, last observed close. Do not expose a bucket until its end.
export function snapshots(closes,times,minutes,fast=90,slow=200) {
  assert.ok(minutes>=5 && minutes%5===0 && slow>fast && fast>0);
  const span=minutes*60, out=new Map();
  let i=0,a,b,sign=0,age=Infinity,n=0,close,end;
  for(const t of [...new Set(times)].sort((x,y)=>x-y)) {
    while(i<closes.length) {
      const next=(Math.floor(closes[i][0]/span)+1)*span;
      if(next>t)break;
      end=next;
      while(i<closes.length && closes[i][0]<end)close=closes[i++][1];
      a=n?a+2/(fast+1)*(close-a):close;
      b=n?b+2/(slow+1)*(close-b):close;
      const current=Math.sign(a-b);
      age=current!==0 && current!==sign && n>=slow?0:age+1;
      sign=current;
      n++;
    }
    if(n>=slow)out.set(t,{sign,age,price:Math.sign(close-b),end});
  }
  return out;
}
function metrics(groups,accepted=[]) {
  const r=combine(groups,1,accepted);
  return [r.n,r.ordinary.net,r.ordinary.dd,r.double.net,r.double.dd];
}
// Retain only uninterrupted M5 coverage for the entire UTC interval.
export function completeBuckets(closes,minutes) {
  if(minutes===5)return closes;
  const span=minutes*60, size=minutes/5;
  const result=[];
  for(let i=0;i<closes.length;){
    const start=Math.floor(closes[i][0]/span)*span;
    let j=i+1;
    while(j<closes.length && closes[j][0]<start+span)j++;
    if(j-i===size)result.push(closes[j-1]);
    i=j;
  }
  return result;
}
export function emaReview(selected,data,strict=true,fast=90,slow=200) {
  const frames=[5,15,60], fields=new Map();
  const years=selected.map((_,i)=>2021+i);
  for(const [index,market] of ['gold','nasdaq'].entries()){
    const {name,closes,hashes}=read('ema-'+market+'.json');
    assert.equal(name,market);
    assert.deepEqual(hashes,data.map(pair=>pair[index].hash));
    assert.ok(closes.every(([t,c],i)=>c>0 && Number.isFinite(c) && t%300===0 && (!i||closes[i-1][0]<t)));
    const rows=selected.flat().filter(x=>x.market===market);
    for(const x of rows)fields.set(x,{});
    for(const minutes of frames) {
      const source=strict?completeBuckets(closes,minutes):closes;
      const map=snapshots(source,rows.map(x=>x.t),minutes,fast,slow);
      for(const x of rows){
        const f=map.get(x.t);
        assert.ok(f && f.end<=x.t && x.t-f.end<5*86400);
        fields.get(x)[minutes]={side:f.sign*x.direction,age:f.age,atClose:f.end===x.t,price:f.price*x.direction};
      }
    }
  }
  const signals=years.map((y,i)=>{
    const file=read('signals-nasdaq-'+y+'.json');
    assert.equal(file.hash,data[i+1][1].hash);
    return file.signals.big;
  });
  for(const x of selected.flat())fields.get(x).big=x.market==='nasdaq' &&
    x.direction*vote(signals[new Date(x.t*1000).getUTCFullYear()-2021],x.t,3600)<0;
  const rules={
    align:f=>f.side<=0,
    crossOnly:f=>f.side<=0||f.age!==0,
    recentOnly:f=>f.side<=0||f.age>=3,
    avoidCross:f=>f.side<0 && f.age===0,
    avoidRecent:f=>f.side<0 && f.age<3,
    avoidTen:f=>f.side<0 && f.age<10,
    priceConfirm:f=>f.side<0 && f.price<0,
    pullback:f=>f.side<0 && f.price>0,
    halfAgainst:f=>f.side<0
  };
  for(const paired of [false,true]){
    const screen=[];
    const control=selected.map(g=>allocate(g,{skip:(x,s)=>paired &&
      ((s.gap===0&&s.same&&!s.repeat)||fields.get(x).big)}));
    const base=[];
    const full=metrics(control,base),early=metrics(control.slice(0,4)),recent=metrics(control.slice(4));
    assert.equal(full[1],paired?431.16482:405.522);
    const label=paired?'Combo':'V3';
    console.log(JSON.stringify({label,full,early,recent}));
    function test(key,scope,match,half=false){
      const filter=x=>(scope==='both'||scope===x.market)&&match(fields.get(x),x);
      const groups=selected.map(g=>allocate(g,{
        skip:(x,s)=>(paired&&((s.gap===0&&s.same&&!s.repeat)||fields.get(x).big))||(!half&&filter(x)),
        weight:x=>half&&filter(x)?0.5:1
      }));
      const train=metrics(groups.slice(0,4));
      const pass=train[0]>=early[0]*0.8 && train[1]>early[1] && train[2]<=early[2] &&
        train[3]>early[3] && train[4]<=early[4];
      screen.push({key,scope,train,pass,groups});
    }
    for(const scope of ['both','gold','nasdaq']){
      for(const m of frames)for(const [k,v] of Object.entries(rules))
        test(m+' '+k,scope,f=>v(f[m]),k==='halfAgainst');
      for(const [a,b] of [[5,15],[15,60],[5,60]]){
        test(a+'+'+b+' against',scope,f=>f[a].side<0&&f[b].side<0);
        test(a+'+'+b+' fresh',scope,f=>f[a].side<0&&f[a].age<3&&f[b].side<0);
      }
    }
    const followups=[];
    for(const m of frames){
      test(m+' exact','both',f=>!f[m].atClose||f[m].side<=0||f[m].age!==0);
      followups.push(screen.pop());
    }
    for(const limit of [6,8,10,12,15]){
      for(const split of [false,true]){
        test('H1 gold '+limit+(split?' Nasdaq 3':''),'both',(f,x)=>
          f[60].side<0 && f[60].age<(x.market==='gold'?limit:split?3:0));
        const item=screen.pop();
        followups.push(item);
      }
    }
    const ranked=screen.filter(x=>x.pass).sort((a,b)=>b.train[3]-a.train[3]);
    console.log(JSON.stringify({label,tried:screen.length,passed:ranked.length,winner:ranked[0]?.key,scope:ranked[0]?.scope}));
    for(const row of [...screen,...followups]){
      const picks=[], fullScore=metrics(row.groups,picks);
      const ids=xs=>new Set(xs.map(x=>x.record.id));
      const before=ids(base),after=ids(picks);
      const yearsDelta=years.map((_,i)=>round(metrics([row.groups[i]])[1]-metrics([control[i]])[1]));
      const best=row===ranked[0];
      console.log(JSON.stringify({label,key:row.key,scope:row.scope,best,followup:followups.includes(row),pass:followups.includes(row)?null:row.pass,
        removed:base.filter(x=>!after.has(x.record.id)).length,added:picks.filter(x=>!before.has(x.record.id)).length,
        full:fullScore,early:row.train,recent:metrics(row.groups.slice(4)),yearsDelta,
        interval:best?variation(base,picks):undefined}));
    }
  }
}

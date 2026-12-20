import assert from 'node:assert/strict';
import fs from 'node:fs';
import {combine} from './cross.mjs';
import {allocate} from './allocation.mjs';
import {prepare} from './vwap.mjs';
import {variation} from './intraday.mjs';

const round=x=>+x.toFixed(5);
export function calculate(src,rows,minutes,period=14){
  const span=minutes*60, out=new Map(), history=new Map();
  const ordered=[...rows].sort((a,b)=>a.t-b.t);
  let i=0,n=0,previous,up=0,down=0,adx=0,atr=0,fast,slow,signal=0,last,prior;
  for(const row of ordered){
    while(i<src.length){
      const start=Math.floor(src[i][0]/span)*span;
      if(start+span>row.t)break;
      let high=-Infinity,low=Infinity,vol=0,j=i;
      while(j<src.length&&src[j][0]<start+span){
        high=Math.max(high,src[j][2]);low=Math.min(low,src[j][3]);vol+=src[j][4];j++;
      }
      const count=j-i,c=src[j-1][1];
      i=j;
      if(count!==minutes/5)continue;
      const slot=start%86400, past=history.get(slot)??[];
      const average=k=>past.length>=k?past.slice(-k).reduce((s,x)=>s+x,0)/k:0;
      const mean=average(20);
      const short=average(10),long=average(40);
      const rv=mean?vol/mean:null;
      past.push(vol);
      if(past.length>40)past.shift();
      history.set(slot,past);
      fast=n?fast+2/13*(c-fast):c;
      slow=n?slow+2/27*(c-slow):c;
      const macd=fast-slow;
      signal+=2/10*(macd-signal);
      if(previous){
        const a=high-previous.high,b=previous.low-low,k=1/Math.min(n,period);
        const tr=Math.max(high,previous.c)-Math.min(low,previous.c);
        up+=k*((a>b&&a>0?a:0)-up);
        down+=k*((b>a&&b>0?b:0)-down);
        atr+=k*(tr-atr);
        const dx=up+down?100*Math.abs(up-down)/(up+down):0;
        if(n>=period)adx+=(dx-adx)/Math.min(period,n-period+1);
        prior=last;
        last={end:start+span,adx,dir:Math.sign(up-down),hist:macd-signal,rv,rv10:short?vol/short:null,rv40:long?vol/long:null,
          extension:atr?(c-fast)/atr:0,range:atr?tr/atr:0};
      }
      n++;
      previous={high,low,c};
    }
    if(n<2*period+1||row.t-last.end>=span)continue;
    const d=row.direction;
    out.set(row,{...last,dir:d*last.dir,hist:d*last.hist,old:d*prior.hist,
      extension:d*last.extension,rising:last.adx>prior.adx});
  }
  return out;
}
const tests={
  trend:{
    weak:f=>f.adx<20,
    against:f=>f.adx>=25&&f.dir<0,
    accelerating:f=>f.adx>=25&&f.dir<0&&f.rising,
    tired:f=>f.adx>=40&&f.dir>0&&!f.rising,
    stretched:f=>f.extension>=2,
    macdTurn:f=>f.hist<0&&f.old>=0,
    macdWeak:f=>f.hist<0&&f.hist<f.old&&f.dir<0
  },
  volume:{
    thin:f=>f.rv!=null&&f.rv<0.5,
    quiet:f=>f.rv!=null&&f.rv<0.75,
    busy:f=>f.rv>=1.5,
    spike:f=>f.rv>=2,
    extreme:f=>f.rv>=3
  },
  joint:{
    drift:f=>f.rv!=null&&f.rv<0.75&&f.adx<20,
    climax:f=>f.rv>=2&&f.extension>=1.5,
    againstVolume:f=>f.rv>=1.5&&f.dir<0&&f.adx>=25,
    shock:f=>f.rv>=2&&f.range>=2,
    weakBreak:f=>f.rv!=null&&f.rv<0.75&&f.extension>=1,
    fading:f=>f.rv>=1.5&&f.hist<f.old&&f.extension>=1
  }
};
function score(groups,picks=[]){
  const r=combine(groups,1,picks);
  return [r.n,r.ordinary.net,r.ordinary.dd,r.double.net,r.double.dd];
}
export function review(selected,data,exportDesk=false,probe=null){
  const fields=prepare(selected,data),frames=[5,15,60];
  for(const market of ['gold','nasdaq']){
    const {closes}=JSON.parse(fs.readFileSync('ema-'+market+'.json'));
    const rows=selected.flat().filter(x=>x.market===market);
    for(const m of frames){
      const map=calculate(closes,rows,m);
      for(const x of rows)fields.get(x)[m]=map.get(x);
    }
  }
  const groupsFor=(policy,groups,extra=()=>false)=>groups.map(rows=>allocate(rows,{skip:(x,s)=>{
    const f=fields.get(x),v=f[48][0];
    if(f.ema||f.band||f.big||(s.gap===0&&s.same&&!s.repeat)||
      (x.market==='gold'&&v&&v.prior>=2&&v.z<2))return true;
    return extra(x) || policy && (policy.scope==='both'||policy.scope===x.market)&&f[policy.m]&&policy.veto(f[policy.m],x);
  }}));
  const base=[],control=groupsFor(null,selected);
  const full=score(control,base),train=score(control.slice(0,4)),recent=score(control.slice(4));
  assert.deepEqual(full,[2027,471.45143,19.48981,389.69058,20.68279]);
  if(exportDesk){
    const policy={m:5,scope:'both',veto:(f,x)=>
      (x.market==='nasdaq'&&f.rv!=null&&f.rv<0.5)||tests.trend.accelerating(f)};
    const picks=[];
    const scores=score(groupsFor(policy,selected),picks);
    assert.deepEqual(scores,[1871,483.17254,18.25281,412.16964,19.20878]);
    console.log('Verified V3 volume and ADX',scores);
    if(probe)return probe(extra=>groupsFor(policy,selected,extra));
    return picks;
  }
  const annual=control.map(g=>score([g])[1]);
  console.log(JSON.stringify({full,train,recent,annual}));
  for(const [family,rules] of Object.entries(tests)){
    const list=[];
    for(const [name,veto] of Object.entries(rules))for(const m of frames)for(const scope of ['gold','nasdaq','both']){
      const p={name,m,scope,veto}, groups=groupsFor(p,selected.slice(0,4)),early=score(groups);
      const wins=groups.filter((g,i)=>score([g])[1]>annual[i]).length;
      const pass=wins>=3&&early[0]>=train[0]*0.8&&early[1]>train[1]&&early[2]<=train[2]&&early[3]>train[3]&&early[4]<=train[4];
      list.push({...p,wins,early,pass});
    }
    const ranked=list.filter(p=>p.pass).sort((a,b)=>b.early[3]-a.early[3]);
    for(const p of list){
      const picks=[],groups=groupsFor(p,selected),result=score(groups,picks),later=score(groups.slice(4));
      const before=new Set(base),after=new Set(picks);
      console.log(JSON.stringify({family,...p,chosen:p===ranked[0],result,later,
        removed:base.filter(x=>!after.has(x)).length,added:picks.filter(x=>!before.has(x)).length,
        delta:groups.map((g,i)=>round(score([g])[1]-annual[i])),interval:p.pass?variation(base,picks):undefined}));
    }
  }

  for(const lookback of [10,20,40])for(const cutoff of [0.4,0.45,0.5,0.55,0.6])for(const addTrend of [false,true]){
    const policy={m:5,scope:'both',veto:(f,x)=>{
      const ratio=lookback===20?f.rv:f['rv'+lookback];
      return (x.market==='nasdaq'&&ratio!=null&&ratio<cutoff)||(addTrend&&tests.trend.accelerating(f));
    }};
    const picks=[],groups=groupsFor(policy,selected),result=score(groups,picks),later=score(groups.slice(4));
    const before=new Set(base),after=new Set(picks);
    console.log(JSON.stringify({lookback,cutoff,addTrend,result,later,
      removed:base.filter(x=>!after.has(x)).length,added:picks.filter(x=>!before.has(x)).length,
      delta:groups.map((g,i)=>round(score([g])[1]-annual[i])),interval:variation(base,picks)}));
  }
}

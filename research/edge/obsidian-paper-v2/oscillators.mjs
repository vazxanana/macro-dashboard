import assert from 'node:assert/strict';
import fs from 'node:fs';
import {combine} from './cross.mjs';
import {allocate} from './allocation.mjs';
import {snapshots} from './ema-review.mjs';
import {vote,variation} from './intraday.mjs';

const read=file=>JSON.parse(fs.readFileSync(file));
const mean=a=>a.reduce((s,v)=>s+v,0)/a.length;
const round=v=>+v.toFixed(5);
export function aggregate(src,m) {
  const span=m*60, out=[];
  let up=0, down=0;
  for(let i=0;i<src.length;){
    const start=Math.floor(src[i][0]/span)*span;
    let j=i, h=-Infinity,l=Infinity;
    while(j<src.length && src[j][0]<start+span){
      h=Math.max(h,src[j][2]);
      l=Math.min(l,src[j][3]);
      j++;
    }
    if(j-i===m/5){
      const n=out.length,c=src[j-1][1],delta=n?c-out[n-1][1]:0;
      const k=1/Math.min(14,Math.max(n,1));
      up+=k*(Math.max(delta,0)-up);
      down+=k*(Math.max(-delta,0)-down);
      out.push([start,c,h,l,up+down?100*up/(up+down):50]);
    }
    i=j;
  }
  return out;
}
export function features(b,i,side){
  assert.ok(i>=40 && [1,-1].includes(side));
  const f={rsi:side*(b[i][4]-50)};
  for(const n of [14,21]){
    const raw=[];
    for(let j=i-5;j<=i;j++){
      let h=-Infinity,l=Infinity;
      for(let q=j-n+1;q<=j;q++){h=Math.max(h,b[q][2]);l=Math.min(l,b[q][3]);}
      raw.push(h===l?50:100*(b[j][1]-l)/(h-l));
    }
    const k=[0,1,2,3].map(a=>mean(raw.slice(a,a+3)));
    const d=mean(k.slice(1)),old=mean(k.slice(0,3));
    f['k'+n]=side*(k[3]-50);
    f['turn'+n]=side*(k[3]-d)<0 && side*(k[2]-old)>=0;
  }
  for(const n of [20,30]){
    const z=j=>{
      let sum=0;
      for(let q=j-n+1;q<=j;q++)sum+=b[q][1];
      const mid=sum/n;
      let sq=0;
      for(let q=j-n+1;q<=j;q++)sq+=(b[q][1]-mid)**2;
      const sd=Math.sqrt(sq/n);
      return sd?side*(b[j][1]-mid)/sd:0;
    };
    f['z'+n]=z(i);
    f['back'+n]=z(i-1)>=2 && f['z'+n]<2;
  }
  return f;
}
export function attach(bars,rows,m){
  const span=m*60, values=new Map();
  let i=-1;
  for(const x of [...rows].sort((a,b)=>a.t-b.t)){
    while(i+1<bars.length && bars[i+1][0]+span<=x.t)i++;
    assert.ok(i>=40 && x.t-bars[i][0]<5*86400);
    values.set(x,features(bars,i,x.direction));
  }
  return values;
}
const rules={
  stochastic:{
    high14:f=>f.k14>=30,high21:f=>f.k21>=30,
    extreme14:f=>f.k14>=40,extreme21:f=>f.k21>=40,
    turn14:f=>f.turn14,turn21:f=>f.turn21,
    reversal14:f=>f.k14>20&&f.turn14,reversal21:f=>f.k21>20&&f.turn21
  },
  bollinger:{
    stretch20:f=>f.z20>=2,stretch30:f=>f.z30>=2,
    extreme20:f=>f.z20>=2.5,extreme30:f=>f.z30>=2.5,
    back20:f=>f.back20,back30:f=>f.back30,
    opposite20:f=>f.z20<=-2,opposite30:f=>f.z30<=-2
  },
  rsi:{high:f=>f.rsi>=20,extreme:f=>f.rsi>=25,opposite:f=>f.rsi<=-20},
  combined:{
    stretch:f=>f.z20>=2&&f.k14>=30,stretchSlow:f=>f.z30>=2&&f.k21>=30,
    momentum:f=>f.rsi>=20&&f.k14>=30,exhaustion:f=>f.rsi>=20&&f.z20>=2,
    triple:f=>f.rsi>=20&&f.z20>=2&&f.k14>=30,
    snapback:f=>f.back20&&f.k14>=20,turn:f=>f.z20>1&&f.turn14,
    opposing:f=>f.z20<=-2&&f.k14<=-30
  }
};
function score(groups,accepted=[]){
  const r=combine(groups,1,accepted);
  return [r.n,r.ordinary.net,r.ordinary.dd,r.double.net,r.double.dd];
}
export function review(selected,data){
  const fields=new Map(selected.flat().map(x=>[x,{}]));
  for(const [index,market] of ['gold','nasdaq'].entries()){
    const {name,hashes,closes}=read('ema-'+market+'.json');
    assert.equal(name,market);
    assert.deepEqual(hashes,data.map(pair=>pair[index].hash));
    assert.ok(closes.every(([t,c,h,l],i)=>t%300===0&&(!i||t>closes[i-1][0])&&
      Number.isFinite(h)&&h>=c&&c>=l&&l>0));
    const rows=[...fields.keys()].filter(x=>x.market===market);
    for(const m of [5,15,60]){
      const bars=aggregate(closes,m), values=attach(bars,rows,m);
      for(const x of rows)fields.get(x)[m]=values.get(x);
      if(m===60){
        const trend=snapshots(bars,rows.map(x=>x.t),60);
        for(const x of rows){
          const f=trend.get(x.t);
          fields.get(x).ema=f.sign*x.direction<0 && f.age<(index?3:10);
        }
      }
    }
  }
  selected.forEach((rows,i)=>{
    const file=read('signals-nasdaq-'+(2021+i)+'.json');
    assert.equal(file.hash,data[i+1][1].hash);
    for(const x of rows)fields.get(x).big=x.market==='nasdaq'&&x.direction*vote(file.signals.big,x.t,3600)<0;
  });
  for(const paired of [false,true]){
    const label=paired?'EMA':'V3';
    const simulate=(groups,filter)=>groups.map(g=>allocate(g,{skip:(x,s)=>{
      const f=fields.get(x);
      return (paired&&(f.ema||f.big||(s.gap===0&&s.same&&!s.repeat)))||filter(x,f);
    }}));
    const control=simulate(selected,()=>false),base=[];
    const full=score(control,base),early=score(control.slice(0,4)),recent=score(control.slice(4));
    assert.deepEqual(full,paired?[2115,446.00811,22.43339,361.51493,24.60785]:[2175,405.522,21.49753,319.10469,25.7954]);
    console.log(JSON.stringify({label,full,early,recent}));
    const train=selected.slice(0,4);
    const years=train.map((_,i)=>score([control[i]])[1]);
    for(const [family,tests] of Object.entries(rules)){
      const list=[];
      for(const [key,veto] of Object.entries(tests))for(const m of [5,15,60])for(const scope of ['gold','nasdaq','both']){
        const filter=(x,f)=>(scope==='both'||scope===x.market)&&veto(f[m]);
        const groups=simulate(train,filter), s=score(groups);
        const wins=groups.filter((g,i)=>score([g])[1]>years[i]).length;
        const pass=wins>=3 && s[0]>=early[0]*0.8 && s[1]>early[1] && s[2]<=early[2] && s[3]>early[3] && s[4]<=early[4];
        list.push({key,m,scope,filter,s,pass,wins});
      }
      const qualified=list.filter(x=>x.pass).sort((a,b)=>b.s[3]-a.s[3]);
      const winner=qualified[0]??[...list].sort((a,b)=>b.s[3]-a.s[3])[0];
      const groups=simulate(selected,winner.filter),picks=[];
      const result=score(groups,picks),later=score(groups.slice(4));
      const before=new Set(base),after=new Set(picks);
      console.log(JSON.stringify({label,family,tried:list.length,passed:qualified.length,winner,
        result,later,removed:base.filter(x=>!after.has(x)).length,added:picks.filter(x=>!before.has(x)).length,
        annual:groups.map((g,i)=>round(score([g])[1]-score([control[i]])[1])),interval:variation(base,picks)}));
    }

    if(!paired)continue;
    const baselineYears=control.map(g=>score([g])[1]);
    const extra=(name,groups)=>{
      const picks=[],result=score(groups,picks);
      const indexed=rows=>new Map(rows.map(x=>[x.record.id,x.net]));
      const old=indexed(base),now=indexed(picks);
      const changes=[...new Set([...old.keys(),...now.keys()])].map(id=>(now.get(id)??0)-(old.get(id)??0));
      console.log(JSON.stringify({name,result,removed:base.filter(x=>!now.has(x.record.id)).length,
        added:picks.filter(x=>!old.has(x.record.id)).length,withoutLargest:round(result[1]-full[1]-Math.max(0,...changes)),later:score(groups.slice(4)),
        annual:groups.map((g,i)=>round(score([g])[1]-baselineYears[i])),
        interval:variation(base,picks)}));
    };
    for(const cutoff of [15,20,25])for(const z of [1.75,2,2.25]){
      const skip=(x,f)=>x.market==='nasdaq' && f[15].rsi>=cutoff && f[15].z20>=z;
      extra('Nasdaq '+(50+cutoff)+' '+z,simulate(selected,skip));
    }
    for(const w of [0.25,0.5,0.75,1]){
      for(const stoch of [false,true]){
        const gate=(x,f)=>x.market==='nasdaq' && f[15].rsi>=20 && f[15].z20>=2;
        const sized=simulate(selected,gate).map(rows=>rows.map(x=>{
          const f=fields.get(x)[15];
          if(x.net==null||f.z30<2||(stoch&&f.k21<30))return x;
          return {...x,net:w*x.net,cost:w*x.cost};
        }));
        extra('Band risk '+w+(stoch?' with stochastic':''),sized);
      }
    }
  }
}

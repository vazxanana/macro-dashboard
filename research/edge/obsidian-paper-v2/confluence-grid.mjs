import fs from 'node:fs';
import assert from 'node:assert/strict';
import {features,measure} from './overall.mjs';
import {aggregate,features as osc} from './oscillators.mjs';
import {reading} from './vwap.mjs';
import {review} from './trend-volume.mjs';
const round=x=>+x.toFixed(4);
export function flags(b,i,d,n,v,settings={}){
  const zone=b.slice(i-n,i);
  const [,c,h,l]=b[i],prior=b[i-1][1];
  const roof=Math.max(...zone.map(x=>x[2])),floor=Math.min(...zone.map(x=>x[3]));
  const f=osc(b,i,d);
  if(h<=l||roof<=floor)return [];
  const pos=d*((c-l)/(h-l)-.5);
  const a={
    fail:d===1?h>roof&&c<roof:l<floor&&c>floor,
    reclaim:d===1?l<floor&&c>floor:h>roof&&c<roof,
    breakout:d===1?c>roof:c<floor,
    inside:h<=b[i-1][2]&&l>=b[i-1][3],
    outside:h>b[i-1][2]&&l<b[i-1][3],
    weak:pos<((settings.tail??.25)-.5)&&d*(c-prior)<0
  };
  const filters={hot:f.k14>(settings.hot??30),cold:f.k14< -30,turn:f.turn14,bb:f.z20>1.5,
    mid:Math.abs(f.z20)<(settings.mid??.75),against:f.rsi<(settings.rsi??0),with:f.rsi>=0,far:v?.z>(settings.far??1.5),wrong:v?.z<(settings.wrong??0)};
  const out=[];
  for(const [k,yes] of Object.entries(a))if(yes){
    if(n!==12&&['inside','outside','weak'].includes(k))continue;
    for(const [name,ok] of Object.entries(filters))if(ok)out.push(k+'-'+n+'-'+name);
  }
  return out;
}
export function study(selected,data){
  const rows=selected.flat(),table=features(rows,0);
  review(selected,data,true,simulate=>{
    const skip=x=>table.get(x).bits!==0||table.get(x).hits.has('16/70');
    const base=simulate(skip),years=base.map(g=>measure([g]).net);
    assert.equal(measure(base).net,534.41888);
    for(const market of ['gold','nasdaq']){
      const {closes}=JSON.parse(fs.readFileSync('ema-'+market+'.json'));
      const index=new Map(closes.map((x,i)=>[x[0]+300,i]));
      for(const frame of [5,15,60]){
        const b=aggregate(closes,frame);
        const idx=new Map(b.map((x,i)=>[x[0]+frame*60,i]));
        const sets=new Map();
        for(const x of rows)if(x.market===market&&!skip(x)){
          const i=idx.get(Math.floor(x.t/(frame*60))*frame*60);
          if(!(i>=50))continue;
          const v=reading(closes,index.get(x.t)??-1,x.t,48,x.direction);
          for(const n of [6,12,24])for(const k of flags(b,i,x.direction,n,v)){
            if(!sets.has(k))sets.set(k,new Set());
            sets.get(k).add(x);
          }
        }
        for(const [key,set] of sets)if(set.size>=15){
          const groups=simulate(x=>skip(x)||set.has(x));
          const {rows:_,...m}=measure(groups);
          const annual=groups.map((g,i)=>round(measure([g]).net-years[i]));
          console.log(JSON.stringify({market,frame,key,...m,annual}));
        }
      }
    }
  });
}

const shortlist=[
  ['gold',5,'fail-12-mid'],['gold',60,'inside-12-far'],
  ['nasdaq',15,'reclaim-6-with'],['nasdaq',15,'weak-12-against'],
  ['gold',5,'weak-12-wrong'],['nasdaq',60,'fail-6-turn']
];
export function stacks(selected,data,check=false,probe=null){
  const rows=selected.flat(),table=features(rows,0);
  const tables=check||probe?[table,features(rows,300),features(rows,600)]:[table];
  const configs=check?[10,12,14].flatMap(n=>[5,6,7].flatMap(k=>[40,48,56].map(w=>({n,k,w})))):[{n:12,k:6,w:48}];
  for(const config of configs)config.masks=[0,300,600].map(()=>new Map());
  for(const market of ['gold','nasdaq']){
    const {closes}=JSON.parse(fs.readFileSync('ema-'+market+'.json'));
    const index=new Map(closes.map((x,i)=>[x[0]+300,i]));
    for(const frame of [5,15,60]){
      const b=aggregate(closes,frame),span=frame*60;
      const idx=new Map(b.map((x,i)=>[x[0]+span,i]));
      for(const x of rows)if(x.market===market)for(const {n,k:short,w,masks} of configs)for(const [j,map] of masks.entries()){
        const t=x.t-j*300,i=idx.get(Math.floor(t/span)*span);
        if(!(i>=50))continue;
        const v=reading(closes,index.get(t)??-1,t,w,x.direction);
        shortlist.forEach(([m,k,rule],bit)=>{
          const tested=rule.replace('fail-12-', 'fail-'+n+'-').replace('-6-', '-'+short+'-');
          if(m===market&&k===frame&&flags(b,i,x.direction,+tested.split('-')[1],v).includes(tested))
            map.set(x,(map.get(x)||0)|(1<<bit));
        });
      }
    }
  }
  review(selected,data,true,simulate=>{
    if(probe)return probe(rows,tables,configs[0].masks,simulate);
    const skip=x=>table.get(x).bits!==0||table.get(x).hits.has('16/70');
    const base=simulate(skip),control=measure(base),years=base.map(g=>measure([g]).net);
    assert.equal(control.net,534.41888);
    for(const {masks,n,k,w} of configs)for(let bits=1;bits<64;bits++){
      if(check&&![59,63].includes(bits))continue;
      const runs=masks.map((map,i)=>{
        const f=tables[i]??table;
        const gs=simulate(x=>f.get(x).bits!==0||f.get(x).hits.has('16/70')||!!(map.get(x)&bits));
        const {rows:r,...m}=measure(gs);
        const set=new Set(r),old=new Set(control.rows);
        const added=r.filter(x=>!old.has(x)),removed=control.rows.filter(x=>!set.has(x));
        const contributions=added.map(x=>x.net).concat(removed.map(x=>-x.net)).sort((a,b)=>b-a);
        return {...m,annual:gs.map((g,i)=>round(measure([g]).net-years[i])),added:added.length,
          removed:removed.length,less3:round(m.net-control.net-contributions.slice(0,3).reduce((a,b)=>a+b,0))};
      });
      console.log(JSON.stringify({bits,runs,n,k,w}));
    }
  });
}

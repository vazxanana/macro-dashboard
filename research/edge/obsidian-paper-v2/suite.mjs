import fs from 'node:fs';
import assert from 'node:assert/strict';
import {combine} from './cross.mjs';
import {slice} from './periods.mjs';

function describe(b,i,side){
  if(i==null||i<100)return {};
  const range=n=>b.slice(i-n,i).reduce((sum,x)=>sum+x.high-x.low,0)/n;
  const unit=range(20),bar=b[i],c=bar.close;
  if(!(unit>0))return {};
  const f={vol:unit/range(100),body:side*(c-bar.open)/unit,
    push:side*(c-b[i-3].close)/unit,drift:side*(c-b[i-12].close)/unit};
  for(const n of [12,48]){
    let bad=0,good=0;
    for(let j=i-5;j<=i;j++){
      const prior=b.slice(j-n,j),hi=Math.max(...prior.map(x=>x.high)),lo=Math.min(...prior.map(x=>x.low));
      const up=b[j].high>hi&&b[j].close<hi,down=b[j].low<lo&&b[j].close>lo;
      if(side>0?up:down)bad++;
      if(side>0?down:up)good++;
    }
    f['bad'+n]=bad;f['good'+n]=good;
  }
  return f;
}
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

const rules={sweeps:{},momentum:{},memory:{},setup:{},defense:{}};
for(const n of [12,48]){
  rules.sweeps['avoidFailure'+n]=x=>!(x.f['bad'+n]>0);
  rules.sweeps['avoidRepeat'+n]=x=>!(x.f['bad'+n]>=2);
  rules.sweeps['avoidExhaustion'+n]=x=>!(x.f['good'+n]>=2);
  rules.sweeps['balance'+n]=x=>!(x.f['bad'+n]>x.f['good'+n]);
}
for(const v of [.75,1.5]){
  rules.momentum['opposingBody'+v]=x=>!(x.f.body<=-v);
  rules.momentum['opposingPush'+v]=x=>!(x.f.push<=-v);
  rules.momentum['chase'+v]=x=>!(x.f.push>=2*v);
  rules.momentum['reversal'+v]=x=>!(x.f.drift<0&&x.f.body<=-v);
}
for(const market of ['gold','nasdaq']){
  for(const [a,b] of [[10,30],[15,40],[30,10],[40,15]]){
    rules.memory[market+a+'fast'+b+'slow']=x=>x.market===market&&x.f.vol!=null?(x.f.vol>=1? a:b):20;
  }
}
for(const n of [20,40,60]){
  rules.setup['direction'+n]=x=>!(x.sums[1][n]<0);
  rules.setup['regime'+n]=x=>!(x.sums[2][n]<0);
  rules.setup['agree'+n]=x=>!(x.sums[1][n]<0&&x.sums[2][n]<0);
}
for(const n of [40,80])for(const cap of [.03,.05,.07]){
  rules.defense['weak'+n+'cap'+cap]=x=>!(x.sums[0][n]<0&&x.cost>cap);
  rules.defense['quiet'+n+'cap'+cap]=x=>!(x.sums[0][n]<0&&x.f.vol<1&&x.cost>cap);
}

function metrics(g,m){
  const v=combine(g,1),p=m===1?v.ordinary:v.double;
  return [v.n,p.net,p.dd];
}
for(const sample of ['books','matched']){
  const groups=data.map(pair=>pair.flatMap((s,i)=>s[sample][i?'base':'stoch_21_90'].map(j=>s.rows[j]).filter(x=>i||x.hour!==6)));
  const runs=[1,2].map(m=>annotate(groups,m));
  console.log('GAPS '+sample+' '+groups.flat().filter(x=>x.f.vol==null).length);
  function score(id,policy){
    const results=runs.map((rows,index)=>{
      const m=index+1;
      const g=rows.map(year=>year.filter(x=>{
        const n=policy.memory?rules.memory[policy.memory](x):20;
        return !(x.sums[0][n]<0)&&Object.entries(policy).every(([k,v])=>k==='memory'||rules[k][v](x));
      }));
      const blocks=[[0,3],[3,6],[6,8],[8,10],[10,12]].map(([a,b])=>metrics(g.slice(a,b),m));
      return {train:metrics(g.slice(0,6),m),recent:metrics(g.slice(6),m),full:metrics(g,m),blocks,years:g.map(y=>metrics([y],m)[1])};
    });
    const row={sample,id,policy,normal:results[0],stress:results[1]};
    console.log('SUITE '+JSON.stringify(row));
    return row;
  }
  const base=score('control',{});
  if(sample==='books'){
    assert.equal(base.normal.recent[1],353.4041);
    assert.equal(base.stress.recent[1],254.3338);
  }
  const objective=r=>Math.min(...r.stress.blocks.slice(0,2).map(b=>b[1]))+r.stress.train[1]-r.normal.train[2];
  const rank=(a,b)=>objective(b)-objective(a);
  const eligible=x=>x.normal.train[0]>=.65*base.normal.train[0]&&x.normal.train[2]<=base.normal.train[2];
  const picks={},leaders={};
  for(const [family,options] of Object.entries(rules)){
    const list=Object.keys(options).map(k=>score(family+'/'+k,{[family]:k}));
    const choice=[base,...list.filter(eligible)].sort(rank)[0];
    Object.assign(picks,choice.policy);
    const forced=list.filter(eligible).sort(rank)[0];
    if(forced)Object.assign(leaders,forced.policy);
    console.log('PICK '+sample+' '+family+' '+choice.id);
  }
  score('combined',picks);
  score('allFamilies',leaders);
  for(const family of Object.keys(picks)){
    const omit={...picks};delete omit[family];
    score('without/'+family,omit);
  }
}

import fs from 'node:fs';
import assert from 'node:assert/strict';
import {combine} from './cross.mjs';
const years=Array.from({length:12},(_,i)=>2015+i);
const data=years.map(y=>['gold','nasdaq'].map(m=>JSON.parse(fs.readFileSync('periods-'+m+'-'+y+'.json'))));
assert.equal(new Set(data.flat().map(x=>x.vix)).size,1);

// Maintain the same underlying opportunities for every policy, even when paused.
function annotate(groups,mult){
  const closed=groups.flat().filter(x=>x.net!=null).sort((a,b)=>a.end-b.end||a.id.localeCompare(b.id));
  const history=new Map();
  let i=0;
  const keys=x=>[x.market,x.rule+'_'+x.direction,x.rule];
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

const order=(a,b)=>a.t-b.t||a.market.localeCompare(b.market)||a.id.localeCompare(b.id);
// Compare each earlier opportunity with the first later one it would block.
// Neither outcome enters history until BOTH have closed.
function learn(groups,m){
  const events=[];
  const ret=x=>x.net-(m-1)*x.cost;
  for(const rows of groups){
    for(let i=0;i<rows.length;i++){
      const x=rows[i];
      if(x.net==null)continue;
      let j=i+1;
      while(j<rows.length&&rows[j].t===x.t)j++;
      const alt=rows[j]?.t<x.end?rows[j]:null;
      if(alt&&alt.net==null)continue;
      events.push({x,at:Math.max(x.end,alt?.end??0),delta:ret(x)-(alt?ret(alt):0),blocked:!!alt});
    }
  }
  events.sort((a,b)=>a.at-b.at||order(a.x,b.x));
  const history=new Map();
  const buckets=x=>[x.rule,x.rule+'_session_'+Math.floor(x.hour/6),x.rule+'_'+x.direction];
  let i=0;
  return groups.map(rows=>rows.map(x=>{
    while(i<events.length&&events[i].at<x.t){
      const e=events[i++];
      for(const k of buckets(e.x)){
        const a=history.get(k)||[];
        a.push(e);if(a.length>80)a.shift();history.set(k,a);
      }
    }
    const stats=buckets(x).map(k=>{
      const a=history.get(k)||[];
      return Object.fromEntries([20,40,80].map(n=>{
        const h=a.slice(-n);
        return [n,h.length<n?null:{edge:h.reduce((s,e)=>s+e.delta,0)/n,
          pressure:h.filter(e=>e.blocked).length/n}];
      }));
    });
    return {...x,stats};
  }));
}

const policies={control:{score:()=>0},cheapest:{score:x=>-x.cost},nasdaqFirst:{score:x=>+(x.market==='nasdaq')}};
for(const n of [20,40,80]){
  policies['net'+n]={score:x=>x.sums[2][n]??0};
  for(const [k,key] of ['rule','session','direction'].entries()){
    const score=x=>x.stats[k][n]?.edge??0;
    policies[key+n]={score};
    for(const pressure of [0,.15,.3]){
      policies[key+n+'reserve'+pressure]={score,skip:x=>{
        const v=x.stats[k][n];
        return v&&v.edge<0&&v.pressure>=pressure;
      }};
    }
  }
}
function select(groups,policy,counts){
  return groups.map(rows=>{
    let free=-Infinity;
    const result=[];
    for(let i=0;i<rows.length;){
      const t=rows[i].t;
      let j=i+1;
      while(j<rows.length&&rows[j].t===t)j++;
      if(t>=free){
        const batch=rows.slice(i,j);
        const choices=batch.filter(x=>!policy.skip?.(x));
        if(batch.length>1)counts.ties++;
        if(new Set(batch.map(x=>x.market)).size>1)counts.cross++;
        if(!choices.length)counts.pass++;
        else{
          choices.sort((a,b)=>policy.score(b)-policy.score(a)||order(a,b));
          const pick=choices[0];
          if(pick!==batch[0])counts.swap++;
          result.push(pick);free=pick.end??Infinity;
        }
      }
      i=j;
    }
    return result;
  });
}

const ex=(t,end,net,market='gold')=>({market,rule:market,direction:1,hour:0,t,end,net,cost:.1,id:String(t)});
const fixtureRows=Array.from({length:20},(_,i)=>ex(i*10,i*10+2,1));
fixtureRows.push(ex(191,205,4,'nasdaq'),ex(205,209,0),ex(206,208,0));
const demo=learn([fixtureRows],1)[0];
assert.equal(demo.at(-2).stats[0][20],null);
assert.equal(demo.at(-1).stats[0][20].edge,.8);
assert.equal(demo.at(-1).stats[0][20].pressure,.05);

for(const sample of ['books','matched']){
  const groups=data.map(pair=>pair.flatMap((s,i)=>s[sample][i?'base':'stoch_21_90'].map(j=>s.rows[j]).filter(x=>i||x.hour!==6)));
  for(const m of [1,2]){

    const rows=learn(annotate(groups,m).map(xs=>xs.filter(x=>!(x.sums[0][20]<0)&&!(x.f['12_6']>=2)).sort(order)),m);
    const ref=[],base=measure(rows.slice(6),m,ref),baseSet=new Set(ref);
    if(sample==='books')assert.equal(base[1],m===1?378.75782:275.47503);
    const sum=xs=>round(xs.reduce((s,x)=>s+x.net-(m-1)*x.cost,0));
    for(const [id,policy] of Object.entries(policies)){
      const counts={ties:0,cross:0,pass:0,swap:0};
      const g=select(rows.slice(0,6),policy,{...counts}).concat(select(rows.slice(6),policy,counts));
      const a=[],recent=measure(g.slice(6),m,a),accepted=new Set(a);
      if(id==='control')assert.deepEqual(recent,base);
      const lost=ref.filter(x=>!accepted.has(x)),added=a.filter(x=>!baseSet.has(x));
      assert.ok(Math.abs(recent[1]-base[1]+sum(lost)-sum(added))<.0001);
      const blocks=[[0,3],[3,6],[6,8],[8,10],[10,12]].map(([i,j])=>measure(g.slice(i,j),m)[1]);
      console.log('PRIORITY '+JSON.stringify({sample,m,id,counts,recent,train:measure(g.slice(0,6),m),full:measure(g,m),blocks,years:g.map(xs=>measure([xs],m)[1]),change:[lost.length,sum(lost),added.length,sum(added)]}));
    }
  }
}

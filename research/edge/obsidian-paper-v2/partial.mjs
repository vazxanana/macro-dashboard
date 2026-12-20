import fs from 'node:fs';
import assert from 'node:assert/strict';
import {combine} from './cross.mjs';

import {slice} from './periods.mjs';

function exits(bars,start,end,t){
  const risk=Math.abs(t.entry-t.stop),r=px=>t.side*(px-t.entry)/risk;
  const result={};
  if(start==null)return result;
  let peak=0;
  for(let i=start;i+1<bars.length;i++){
    const b=bars[i],next=bars[i+1];
    if(next.time>=end)break;
    const c=r(b.close),fill=r(next.open);
    peak=Math.max(peak,c);
    if(fill<=-1||fill>=r(t.target))break;
    if(next.time!==b.time+300)continue;
    for(const k of [1,2,3]){
      if(c>=k)result['take'+k]??=fill;
      if(peak>=k&&peak-c>=0.5&&c>0)result['pull'+k]??=fill;
    }
  }
  return result;
}
const testBars=[0,1.3,.7,.5].map((v,i)=>({time:i*300,close:v,open:v}));
for(const side of [1,-1]){
  const t={entry:0,stop:-side,target:3*side,side};
  const bars=testBars.map(b=>({...b,open:b.open*side,close:b.close*side}));
  assert.deepEqual(exits(bars,0,1200,t),{take1:.7,pull1:.5});
  assert.deepEqual(exits(bars,0,600,t),{});
}
if(process.argv[2]){
  await slice(process.argv[2],Number(process.argv[3]),(rows,raw,bars)=>{
    const byTime=new Map(bars.map((b,i)=>[b.time,i]));
    for(const x of rows){
      const t=raw.get(x.id);
      x.partial=exits(bars,byTime.get(x.t),x.end,t);
      x.noBar=!byTime.has(x.t);
    }
  });
  process.exit(0);
}
const years=Array.from({length:12},(_,i)=>2015+i);
const data=years.map(y=>['gold','nasdaq'].map(m=>JSON.parse(fs.readFileSync('periods-'+m+'-'+y+'.json'))));
assert.equal(new Set(data.flat().map(x=>x.vix)).size,1);


function filterHistory(groups,windows,carry,mult){
  let closed=[];
  return groups.map(rows=>{
    const history={gold:[],nasdaq:[]};
    closed=(carry?closed:[]).concat(rows.filter(x=>x.net!=null)).sort((a,b)=>a.end-b.end||a.id.localeCompare(b.id));
    let i=0;
    const keep=[...rows].sort((a,b)=>a.t-b.t).filter(x=>{
      while(i<closed.length&&closed[i].end<x.t){
        const y=closed[i++],h=history[y.market];
        h.push(y.net-(mult-1)*y.cost);
        if(h.length>40)h.shift();
      }
      const h=history[x.market];
      const losses=windows.filter(n=>h.length>=n&&h.slice(-n).reduce((a,v)=>a+v,0)<0).length;
      return losses<=windows.length/2;
    });
    // Retain the last 40 settled observations per market plus any late exits.
    const counts={gold:0,nasdaq:0};
    closed=closed.filter((x,j)=>j>=i).concat(closed.slice(0,i).reverse().filter(x=>++counts[x.market]<=40));
    return keep;
  });
}
const toy=(t,end,net)=>({id:String(t),market:'gold',t,end,net,cost:.1});
const example=[[toy(1,2,.05)],[toy(3,4,1),toy(4,5,1),toy(6,7,1)]];
assert.deepEqual(filterHistory(example,[1],true,2)[1].map(x=>x.t),[6]);
assert.equal(filterHistory(example,[1],false,2)[1].length,3);
assert.equal(filterHistory(example,[1],true,1)[1].length,3);
function stats(g,mult){
  const v=combine(g,1),p=mult===1?v.ordinary:v.double;
  return [v.n,p.net,p.dd];
}

function adjust(x,key,fraction,scope){
  if(x.net==null||!(key in x.partial)||!(scope==='both'||scope===x.market))return x;
  const gross=x.net+x.cost;
  // Surcharge of 10% of the original round trip on top of pro-rata costs.
  const cost=x.cost*1.1;
  return {...x,cost,net:gross*(1-fraction)+fraction*x.partial[key]-cost,scaled:true};
}
for(const sample of ['books','matched']){
  const original=data.map(pair=>pair.flatMap((s,i)=>s[sample][i?'base':'stoch_21_90'].map(j=>s.rows[j]).filter(x=>i||x.hour!==6)));
  console.log('COVER '+JSON.stringify([sample,original.flat().filter(x=>x.noBar).length,original.flat().filter(x=>x.net==null).length]));
  const cases=[['control',0,'both']];
  for(const kind of ['take','pull'])for(const k of [1,2,3])for(const f of [.25,.5])for(const scope of ['gold','nasdaq','both'])cases.push([kind+k,f,scope]);
  for(const [key,f,scope] of cases){
    const groups=original.map(rows=>rows.map(x=>adjust(x,key,f,scope)));
    for(const mult of [1,2]){
      const g=filterHistory(groups,[20],true,mult);
      const full=stats(g,mult),recent=stats(g.slice(6),mult),train=stats(g.slice(0,6),mult);
      if(sample==='books'&&!f)assert.equal(recent[1],mult===1?353.4041:254.3338);
      const blocks=[[0,3],[3,6],[6,8],[8,10],[10,12]].map(([a,b])=>stats(g.slice(a,b),mult));
      const accepted=[];
      combine(g,1,accepted);
      const months=Array(144).fill(0);
      for(const x of accepted){
        const d=new Date(x.end*1000),j=12*(d.getUTCFullYear()-2015)+d.getUTCMonth();
        months[j]+=x.net-(mult-1)*x.cost;
      }
      console.log('EXIT '+JSON.stringify({sample,key,f,scope,mult,scaled:accepted.filter(x=>x.scaled).length,train,recent,full,blocks,months:months.map(x=>+x.toFixed(5))}));
    }
  }
}

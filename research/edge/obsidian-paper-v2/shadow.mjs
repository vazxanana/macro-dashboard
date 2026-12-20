import fs from 'node:fs';
import assert from 'node:assert/strict';
import {combine} from './cross.mjs';

const years=Array.from({length:12},(_,i)=>2015+i);
const data=years.map(y=>['gold','nasdaq'].map(m=>JSON.parse(fs.readFileSync('periods-'+m+'-'+y+'.json'))));
assert.equal(new Set(data.flat().map(x=>x.vix)).size,1);

function metrics(groups){
  const a=[],v=combine(groups,1,a);
  return [v.n,v.ordinary.net,v.ordinary.dd,v.double.net,v.double.dd,a.filter(x=>x.market==='gold').length];
}

// Replay fixed directional opportunities. All state resets each January.
function decide(rows,cap,source,scope,n,mode){
  const closed=rows.filter(x=>x.net!=null).sort((a,b)=>a.end-b.end||a.id.localeCompare(b.id));
  const history=new Map(),taken=new Set(),out=[];
  let i=0,free=-Infinity;
  for(const x of [...rows].sort((a,b)=>a.t-b.t||a.market.localeCompare(b.market)||a.id.localeCompare(b.id))){
    while(i<closed.length&&closed[i].end<x.t){
      const y=closed[i++];
      assert.ok(y.end>=y.t);
      if(source==='missed'&&taken.has(y))continue;
      const k=y[scope],h=history.get(k)||[];
      h.push(y.net);
      if(h.length>n)h.shift();
      history.set(k,h);
    }
    if(x.t<free||x.cost>cap)continue;
    const h=history.get(x[scope])||[];
    if(h.length===n){
      const sum=h.reduce((a,b)=>a+b,0);
      if(mode==='pause'&&sum<0)continue;
      if(mode==='fade'&&sum>0)continue;
      if(mode==='tight'&&sum<0&&x.cost>0.04)continue;
    }
    taken.add(x);
    out.push(x);
    free=x.end??Infinity;
  }
  return out;
}
const dummy=(t,end,net,cost=.01)=>({market:'gold',id:String(t),t,end,net,cost});
const test=[dummy(0,10,1),dummy(1,11,-1),dummy(11,12,1),dummy(13,14,1),dummy(15,16,1)];
assert.deepEqual(decide(test,1,'missed','market',1,'pause').map(x=>x.t),[0,11,15]);
assert.deepEqual(decide(test,1,'all','market',1,'pause').map(x=>x.t),[0,11,13,15]);
for(const sample of ['books','matched'])for(const parent of ['v2','stoch','cap7']){
  const cap=parent==='cap7'?0.07:Infinity;
  const groups=data.map(pair=>pair.flatMap((s,i)=>{
    const goldGate=i===0&&parent!=='v2';
    return s[sample][goldGate?'stoch_21_90':'base'].map(j=>s.rows[j]).filter(x=>!goldGate||x.hour!==6);
  }));
  function score(name,g){
    const train=metrics(g.slice(0,6)),recent=metrics(g.slice(6)),full=metrics(g);
    const annual=g.map(row=>metrics([row]));
    const blocks=[[0,3],[3,6],[6,8],[8,10],[10,12]].map(([a,b])=>metrics(g.slice(a,b)));
    console.log('SHADOW '+JSON.stringify({sample,parent,name,train,recent,full,annual,blocks}));
  }
  const control=groups.map(g=>g.filter(x=>x.cost<=cap));
  assert.deepEqual(metrics(control),metrics(groups.map(g=>decide(g,cap,'all','market',1,'off'))));
  if(sample==='books')assert.equal(metrics(control.slice(6))[1],{v2:207.29592,stoch:300.64907,cap7:293.94306}[parent]);
  score('control',control);
  for(const source of ['all','missed'])for(const scope of ['market','rule'])
    for(const n of [10,30,60])for(const mode of ['pause','fade','tight']){
      score([source,scope,n,mode].join('-'),groups.map(g=>decide(g,cap,source,scope,n,mode)));
    }
}

import fs from 'node:fs';
import assert from 'node:assert/strict';
import {combine} from './cross.mjs';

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
for(const sample of ['books','matched'])for(const parent of ['v2','stoch']){
  const groups=data.map(pair=>pair.flatMap((s,i)=>{
    const gate=i===0&&parent==='stoch';
    return s[sample][gate?'stoch_21_90':'base'].map(j=>s.rows[j]).filter(x=>!gate||x.hour!==6);
  }));
  for(const [name,windows] of Object.entries({control:[],reset:[30],w20:[20],w25:[25],w30:[30],w35:[35],w40:[40],vote:[20,30,40]})){
    for(const mult of [1,2]){
      const g=filterHistory(groups,windows,name!=='reset',mult);
      const full=stats(g,mult),recent=stats(g.slice(6),mult);
      if(sample==='books'&&mult===1&&name==='reset')assert.equal(recent[1],parent==='v2'?269.83903:310.50318);
      const annual=g.map(row=>stats([row],mult));
      const blocks=[[0,3],[3,6],[6,8],[8,10],[10,12]].map(([a,b])=>stats(g.slice(a,b),mult));
      const months=Array(144).fill(0),accepted=[];
      combine(g,1,accepted);
      for(const x of accepted){
        const d=new Date(x.end*1000),j=12*(d.getUTCFullYear()-2015)+d.getUTCMonth();
        if(j>=0&&j<144)months[j]+=x.net-(mult-1)*x.cost;
      }
      assert.ok(Math.abs(months.reduce((s,v)=>s+v,0)-full[1])<.001);
      console.log('CARRY '+JSON.stringify({sample,parent,name,mult,full,recent,annual,blocks,months:months.map(x=>+x.toFixed(5))}));
    }
  }
}

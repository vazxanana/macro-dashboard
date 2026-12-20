import {combine} from './cross.mjs';
import assert from 'node:assert/strict';

export function review(data,annotate,allowed) {
  const defaults=['stoch_21_90','base'];
  function replay(keys,sample="matched") {
    const groups=data.map(pair=>pair.flatMap((s,i)=>s[sample][keys[i]].map(j=>s.rows[j]).filter(x=>i||x.hour!==6)));
    const selected=annotate(groups,1).slice(1).map(rows=>rows.filter(x=>!(x.sums[0][20]<0)&&!(x.f['12_6']>=2)&&allowed(7,x)));
    const stats=xs=>{
      const r=combine(xs,1);
      return [r.n,r.ordinary.net,r.ordinary.dd,r.double.net,r.double.dd];
    };
    return {full:stats(selected),early:stats(selected.slice(0,4)),recent:stats(selected.slice(4)),annual:selected.map(rows=>stats([rows])[1])};
  }
  const original=replay(defaults,"books"),base=replay(defaults); console.log(JSON.stringify({base}));
  assert.deepEqual(original.full,[2175,405.522,21.49753,319.10469,25.7954]);
  for(const [i,market] of ['gold','nasdaq'].entries()){
    const results=[];
    for(const key of Object.keys(data[0][i].books)){
      if(key===defaults[i])continue;
      const keys=[...defaults];
      keys[i]=key;
      const missing=data.reduce((n,p)=>n+p[i].missing[key],0);
      results.push({market,key,missing,...replay(keys)});
    }
    const candidates=results.filter(x=>x.early[0]>=base.early[0]*0.8 &&
      x.early[1]>base.early[1] && x.early[2]<=base.early[2] && x.early[3]>base.early[3] && x.early[4]<=base.early[4]);
    candidates.sort((a,b)=>b.early[3]-a.early[3]);
    console.log(JSON.stringify({market,tried:results.length,excluded:data.reduce((n,p)=>n+p[i].excluded,0),
      qualified:candidates.length,selected:candidates[0]??null}));
  }
}

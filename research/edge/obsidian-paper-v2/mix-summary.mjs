import fs from 'node:fs';
const summarize=rows=>{
 const chosen=[];
 for(const sample of ['books','matched']){
  const set=rows.filter(x=>x.sample===sample&&x.m===1);
  if(set.length!==8)throw Error('Missing variants');
  const control=set.find(x=>x.id==='sweep');
  for(const x of set){
    const y=rows.find(v=>v.sample===sample&&v.m===2&&v.id===x.id);
    const delta=x.months.map((v,i)=>v-control.months[i]);
    const round=n=>+n.toFixed(3);
    const trim=v=>round([...v].sort((a,b)=>b-a).slice(3).reduce((a,b)=>a+b,0));
    chosen.push({sample,id:x.id,recent:x.recent,stress:y.recent,full:x.full,fullStress:y.full,positiveMonths:x.months.filter(v=>v>0).length,betterMonths:delta.filter(v=>v>0).length,netWithoutBest3:trim(x.months),changeWithoutBest3:trim(delta),worstMonth:round(Math.min(...x.months)),positiveBlocks:x.blocks.filter(v=>v[1]>0).length,stressBlocks:y.blocks.filter(v=>v[1]>0).length});
  }
 }
 return chosen;
};
console.log(summarize(fs.readFileSync('mix-results.jsonl','utf8').trim().split('\n').map(s=>JSON.parse(s))));

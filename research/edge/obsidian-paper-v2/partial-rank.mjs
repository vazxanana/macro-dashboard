import fs from 'node:fs';
const rank=rows=>{
  const result=[];
  for(const sample of ['books','matched']){
    const set=rows.filter(x=>x.sample===sample);
    if(set.length!==74)throw Error('Missing rows');
    const pairs=set.filter(x=>x.mult===1).map(x=>{
      const y=set.find(v=>v.key===x.key&&v.scope===x.scope&&v.f===x.f&&v.mult===2);
      const ref=set.find(v=>v.key==='control'&&v.mult===1);
      const m=x.months.slice(72),diff=m.map((v,i)=>v-ref.months[72+i]);
      const trim=v=>+v.sort((a,b)=>b-a).slice(3).reduce((s,z)=>s+z,0).toFixed(3);
      return {id:[x.key,x.f,x.scope].join('-'),train:x.train,trainDouble:y.train,recent:x.recent,recentDouble:y.recent,full:x.full,fullDouble:y.full,scaled:x.scaled,positive:m.filter(v=>v>0).length,better:diff.filter(v=>v>0).length,withoutBest3:trim(m),deltaWithoutBest3:trim(diff),positiveBlocks:y.blocks.filter(b=>b[1]>0).length};
    });
    const base=pairs.find(x=>x.id==='control-0-both');
    const chosen=pairs.filter(x=>x.train[2]<=base.train[2]).sort((a,b)=>b.trainDouble[1]-a.trainDouble[1])[0];
    const best=[...pairs].sort((a,b)=>b.recent[1]-a.recent[1])[0];
    const improved=pairs.filter(x=>x.recent[1]>base.recent[1]&&x.recentDouble[1]>base.recentDouble[1]&&x.recent[2]<base.recent[2]);
    result.push({sample,chosen:chosen.id,best:best.id,improved:improved.map(x=>x.id),pairs});
  }
  return result;
};
const rows=fs.readFileSync('partial-results.jsonl','utf8').trim().split('\n').map(line=>JSON.parse(line.replace(/^EXIT /,'')));
console.log(JSON.stringify(rank(rows),null,2));

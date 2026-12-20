import fs from 'node:fs';
const rank=rows=>['books','matched'].map(sample=>{
 const a=rows.filter(x=>x.sample===sample),pairs=a.filter(x=>x.m===1).map(x=>({x,y:a.find(y=>y.id===x.id&&y.m===2)}));
 if(pairs.length!==42||a.length!==84)throw Error('Missing policies');
 const base=pairs.find(p=>p.x.id==='control');
 const eligible=pairs.filter(({x})=>x.train[0]>=.75*base.x.train[0]&&x.train[2]<=base.x.train[2]);
 const rank=(a,b)=>b.y.train[1]-a.y.train[1];
 const improvement=pairs.filter(({x,y})=>x.recent[1]>base.x.recent[1]&&x.recent[2]<=base.x.recent[2]&&y.recent[1]>base.y.recent[1]);
 return {sample,chosen:eligible.sort(rank)[0].x.id,improved:improvement.map(p=>p.x.id),best:pairs.sort((a,b)=>b.x.recent[1]-a.x.recent[1])[0].x.id,allStress:pairs.filter(p=>p.y.blocks.every(v=>v>0)).map(p=>p.x.id)};
});
const rows=fs.readFileSync('priority-results.jsonl','utf8').trim().split('\n').map(l=>JSON.parse(l.replace(/^PRIORITY /,'')));
console.log(rank(rows));

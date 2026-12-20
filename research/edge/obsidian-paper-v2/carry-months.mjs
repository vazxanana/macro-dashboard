import fs from 'node:fs';
const paired=rows=>{
  const round=x=>+x.toFixed(3);
  return rows.map(x=>{
    const ref=rows.find(y=>y.parent===x.parent&&y.sample===x.sample&&y.mult===x.mult&&y.name==='control');
    const months=x.months.slice(72);
    const delta=months.map((v,i)=>v-ref.months[i+72]);
    const q=Array.from({length:24},(_,i)=>delta[3*i]+delta[3*i+1]+delta[3*i+2]);
    let seed=20261220;
    function draw(){seed=(Math.imul(seed,1664525)+1013904223)>>>0;return Math.floor(seed*24/4294967296);}
    const boot=Array.from({length:10000},()=>{
      let v=0;
      for(let j=0;j<24;j++)v+=q[draw()];
      return v;
    }).sort((a,b)=>a-b);
    const trim=a=>round([...a].sort((a,b)=>b-a).slice(3).reduce((a,b)=>a+b,0));
    return {sample:x.sample,parent:x.parent,name:x.name,mult:x.mult,
      positiveMonths:months.filter(v=>v>0).length,betterMonths:delta.filter(v=>v>0).length,
      worstMonth:round(Math.min(...months)),netWithoutBestThree:trim(months),
      change:round(x.recent[1]-ref.recent[1]),changeWithoutBestThreeDeltas:trim(delta),
      pairedRange:[round(boot[250]),round(boot[9749])]};
  });
};
const rows=fs.readFileSync('carry-results.jsonl','utf8').trim().split('\n').map(line=>JSON.parse(line.replace(/^CARRY /,'')));
console.log(JSON.stringify(paired(rows),null,2));

import fs from 'node:fs';
const rank=a=>{const output=[];for(const sample of ['books','matched'])for(const parent of ['v2','stoch','cap7']){
 const set=a.filter(x=>x.sample===sample&&x.parent===parent),base=set.find(x=>x.name==='control');
 if(set.length!==37||new Set(set.map(x=>x.name)).size!==37)throw Error('missing');
 const pick=(fn,choices=set)=>{const b=fn(base);return choices.filter(x=>fn(x)[0]>=b[0]*.5&&fn(x)[2]<=b[2]).sort((x,y)=>fn(y)[3]-fn(x)[3])[0]};
 const locked=pick(x=>x.train);
 const rolling=[];
 for(let i=6;i<12;i++){
  const p=pick(x=>x.annual.slice(i-3,i).reduce((a,v)=>[a[0]+v[0],a[1]+v[1],Math.max(a[2],v[2]),a[3]+v[3]],[0,0,0,0]));
  rolling.push({year:i+2015,name:p.name,metrics:p.annual[i]});
 }
 const walk=rolling.reduce((a,x)=>[a[0]+x.metrics[0],a[1]+x.metrics[1],null,a[3]+x.metrics[3]],[0,0,null,0]);
 const wins=set.filter(x=>x.recent[1]>base.recent[1]&&x.recent[2]<base.recent[2]&&x.recent[3]>base.recent[3]);
 output.push({sample,parent,base:base.recent,choice:locked.name,train:locked.train,recent:locked.recent,full:locked.full,walk,rolling,improve:wins.map(x=>x.name),stressPass:set.filter(x=>x.blocks.every(b=>b[3]>0)).map(x=>x.name)})
}return output};
const rows=fs.readFileSync('shadow-results.jsonl','utf8').trim().split('\n').map(line=>JSON.parse(line.replace(/^SHADOW /,'')));
console.log(JSON.stringify(rank(rows),null,2));

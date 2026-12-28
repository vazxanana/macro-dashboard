// Local paper study. Pass a JSON object keyed by market with one-minute bars.
// Optional second file maps markets to assumed round-trip costs in price units.
import {levelResponse} from '../assets/aureum-twin.mjs';
import fs from 'node:fs';
const read=path=>JSON.parse(fs.readFileSync(path,'utf8'));
const costs=process.argv[3]?read(process.argv[3]):{};
for(const [market,{bars,tf}] of Object.entries(read(process.argv[2]))){
  const fee=costs[market]??0;
  if(!Number.isFinite(fee)||fee<0||tf!=='1m'||!Array.isArray(bars)||
    bars.some((b,i)=>!Number.isFinite(b.time)||(i&&b.time<=bars[i-1].time)))throw Error(market);
  const cut=Math.floor(.7*bars.length);
  for(const [start,end] of [[0,cut],[cut,bars.length]]){
    const groups=new Map();
    for(let i=Math.max(start,21);i+5<end;i++){
      const r=levelResponse(bars.slice(i-21,i+1),bars[i].time+60);
      if(!r||r.state==='waiting'||bars.slice(i+1,i+6).some((b,j)=>
        b.time!==bars[i].time+60*(j+1)||b.complete===false||![b.open,b.close].every(Number.isFinite)))continue;
      const move=r.side*(bars[i+5].close-bars[i+1].open)-fee;
      for(const label of [r.state,r.state+' '+r.activity]){
        if(!groups.has(label))groups.set(label,[]);
        groups.get(label).push(move);
      }
      i+=4; // next five-minute holding period starts after this exit
    }
    const utc=i=>new Date(bars[i].time*1000).toISOString();
    if(end<=start)continue;
    console.log(market,utc(start),utc(end-1),'round trip',fee);
    for(const [label,a] of groups)console.log(label,a.length,a.filter(x=>x>0).length,
      (a.reduce((x,y)=>x+y,0)/a.length).toFixed(5));
  }
}

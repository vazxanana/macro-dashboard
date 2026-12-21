// Prepare a private bootstrap for the bounded CI shadow test, with no broker
// account or trading credentials. Public market inputs are not CI artifacts.
import {readFile,writeFile} from 'node:fs/promises';
import {download,parseVix} from '../research/edge/obsidian-paper-v2/indicators.mjs';
import {cloudMarketReader} from './obsidian-v3-cloud-shadow.mjs';

const markets={xau:'XAU_USD',nas100:'NAS100_USD'};
const [source,output]=process.argv.slice(2);
if(!source||!output)throw Error('usage: node council/obsidian-v3-cloud-bootstrap.mjs DAILY_SOURCE BOOTSTRAP_FILE');
const now=Date.now(),year=new Date(now).getUTCFullYear(),edge=Math.floor(now/300000)*300;
if(year!==2026)throw Error('update the audited seed cutoff for the new year before running');
const y2025Start=Date.UTC(2024,11,1)/1000,y2025End=Date.UTC(2026,0,1)/1000;
const y2026Start=Date.UTC(2025,11,1)/1000,y2026End=Date.UTC(2026,11,19)/1000;
const same=(a,b)=>['time','open','high','low','close','volume'].every(k=>a[k]===b[k]);
const candle=b=>({time:b.time,open:b.open,high:b.high,low:b.low,close:b.close,volume:b.volume,complete:true});
const archives=await Promise.all(Object.keys(markets).flatMap(s=>[
  download(2025,y2025Start,y2025End,s),download(2026,y2026Start,y2026End,s)]));
const get=cloudMarketReader();
// This phase is deliberately outside the opening. Tolerate a short transient
// provider outage without relaxing source, overlap or live opening checks.
async function getBootstrap(instrument){
  for(let attempt=0;attempt<3;attempt++){
    try{return await get(instrument,3301);}
    catch(error){
      if(attempt===2||!['MarketTransportError','TimeoutError'].includes(error?.name))throw error;
      await new Promise(resolve=>setTimeout(resolve,500*(attempt+1)));
    }
  }
}
const history=Object.fromEntries(await Promise.all(Object.entries(markets).map(async ([s,instrument],k)=>{
  const feed=await getBootstrap(instrument);
  const recent=feed.candles.filter(x=>x.complete&&Date.parse(x.time)/1000<edge).map(x=>({
    time:Date.parse(x.time)/1000,open:+x.mid.o,high:+x.mid.h,low:+x.mid.l,close:+x.mid.c,volume:x.volume}));
  const map=new Map();
  let overlap=0;
  for(const rows of [...archives.slice(k*2,k*2+2),recent]){
    for(const b of rows){
      if(map.has(b.time)){
        if(rows===recent)overlap++;
        if(!same(map.get(b.time),b))throw Error('price archive overlap changed');
      }else map.set(b.time,candle(b));
    }
  }
  if(overlap<100||map.size<3000)throw Error('recent bars do not connect to archived input');
  return [s,[...map.values()].sort((a,b)=>a.time-b.time)];
})));
const parse=async name=>JSON.parse(await readFile(source+'/daily-'+name+'.json','utf8')).rows;
const a=new Map((await parse('nas100')).map(x=>[x[0],x[4]])),b=new Map((await parse('spx500')).map(x=>[x[0],x[4]]));
const daily=[...a].filter(([u,p])=>p>0&&b.get(u)>0&&![0,6].includes(new Date(u*1000).getUTCDay()))
  .map(([u,p])=>[u,p,b.get(u)]).sort((a,b)=>a[0]-b[0]);
const vix=[...parseVix(await readFile(source+'/vix.csv','utf8'))].sort(([a],[b])=>a.localeCompare(b));
if(!daily.length||edge-daily.at(-1)[0]>5*86400||vix.length<253)throw Error('daily context is incomplete');
await writeFile(output,JSON.stringify({source:'oanda-unsmoothed-mid-m5',history,daily,vix}),{flag:'wx',mode:0o600});
console.log('Verified both price archives overlap current candles. No broker connection used.');

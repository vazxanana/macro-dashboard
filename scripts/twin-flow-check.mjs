import {contracts,snapshot,study} from './twin-venue-flow.mjs';
import {readFileSync} from 'node:fs';
import {join} from 'node:path';
const folder=process.argv[2];
const read=f=>JSON.parse(readFileSync(join(folder,f+'.json'),'utf8'));
for(const [market,symbol] of Object.entries(contracts)){
  if(folder){
    const bars=market==='nas100'?read('flow-nas'):read('long-bars')[market].bars;
    const index=new Map(read(symbol).map(r=>[r[0],r]));
    console.log(market,symbol,study(bars,index,Date.parse('2026-12-21T07:30Z')/1000));
    continue;
  }
  const get=async(path,limit)=>{
    const r=await fetch('https://fapi.binance.com/fapi/v1/'+path+'?symbol='+symbol+'&limit='+limit,{signal:AbortSignal.timeout(12000)});
    if(!r.ok)throw Error('HTTP '+r.status);
    return r.json();
  };
  try{
    const [trades,book]=await Promise.all([get('aggTrades',1000),get('depth',20)]);
    console.log(symbol,snapshot(trades,book,Date.now())??'Incomplete minute or stale book');
  }catch(e){console.log(symbol,e.message);if(/418|429|451/.test(e.message))break;}
}

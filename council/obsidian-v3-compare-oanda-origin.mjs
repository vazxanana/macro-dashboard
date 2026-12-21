// One bounded, read-only comparison. Never load a trading or account client.
import {pathToFileURL} from 'node:url';
import {makeOandaCandles} from './obsidian-v3-oanda-open.mjs';
import {cloudMarketReader} from './obsidian-v3-cloud-shadow.mjs';
const STEP=300000, MARKET='NAS100_USD', OFFSETS=[410,1950,2800];
const sleep=ms=>new Promise(r=>setTimeout(r,Math.max(0,ms)));
export function classify(doc,edge){
  if(doc?.instrument!==MARKET||doc.granularity!=='M5'||!Array.isArray(doc.candles))
    return {state:'invalid'};
  const rows=doc.candles, at=x=>Date.parse(x?.time);
  const completed=rows.find(x=>at(x)===edge-STEP&&x.complete===true);
  const last=rows.at(-1), time=at(last);
  const economics=x=>{
    if(!x||!Number.isSafeInteger(x.volume)||x.volume<0)return null;
    const values=['o','h','l','c'].map(k=>Number(x.mid?.[k]));
    return values.every(v=>Number.isFinite(v)&&v>0)?[...values,x.volume]:null;
  };
  if(time===edge&&last.complete===false&&completed&&economics(last)&&economics(completed))
    return {state:'current',open:economics(last)[0],previous:economics(completed)};
  if(time===edge-STEP&&economics(last))return {state:'previous',previous:economics(completed)};
  return {state:'invalid'};
}
export function compare(a,b){
  const prefixMatch=Array.isArray(a.previous)&&Array.isArray(b.previous)?
    a.previous.every((v,i)=>v===b.previous[i]):null;
  const openMatch=a.state==='current'&&b.state==='current'?a.open===b.open:null;
  return {prefixMatch,openMatch};
}
async function main(){
  const env=(process.env.OANDA_ENV||'practice').trim().toLowerCase();
  const token=process.env.OANDA_TOKEN;
  if(env!=='practice'||!token){console.log(JSON.stringify({state:'practice-price-access-unavailable',ordersSent:0}));return;}
  const direct=makeOandaCandles({origin:'https://api-fxpractice.oanda.com',token});
  const proxy=cloudMarketReader();
  async function observe(reader,edge){
    const t=Date.now();
    try{
      const data=classify(await reader(MARKET,20),edge);
      return {...data,requestedMs:t-edge,receivedMs:Date.now()-edge};
    }catch{return {state:'unavailable',requestedMs:t-edge,receivedMs:Date.now()-edge};}
  }
  const first=(Math.floor((Date.now()+14000)/STEP)+1)*STEP;
  for(let n=0;n<2;n++){
    const edge=first+n*STEP;
    await sleep(edge-6500-Date.now());
    // Warm their actual pools with the same bounded, public-market request.
    const expected=Math.floor(Date.now()/STEP)*STEP;
    const [warmDirect,warmProxy]=await Promise.all([observe(direct,expected),observe(proxy,expected)]);
    console.log(JSON.stringify({phase:'before-open',edge,direct:warmDirect.state,proxy:warmProxy.state,
      ...compare(warmDirect,warmProxy),ordersSent:0}));
    // Compare matched offsets; observations are diagnostic only.
    await Promise.all(OFFSETS.map(async offset=>{
      await sleep(edge+offset-Date.now());
      if(Date.now()>edge+offset+500){
        console.log(JSON.stringify({edge,offset,state:'wake-missed',ordersSent:0}));return;
      }
      const [a,b]=await Promise.all([observe(direct,edge),observe(proxy,edge)]);
      const summary=({state,requestedMs,receivedMs})=>({state,requestedMs,receivedMs});
      console.log(JSON.stringify({edge,offset,direct:summary(a),proxy:summary(b),...compare(a,b),ordersSent:0}));
    }));
  }
}
if(process.argv[1]&&pathToFileURL(process.argv[1]).href===import.meta.url)
  main().catch(()=>{console.error('Read-only comparison could not run.');process.exitCode=1;});

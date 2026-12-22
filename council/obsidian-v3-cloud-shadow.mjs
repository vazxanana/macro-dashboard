// Fixed-origin, no-credentials cloud smoke test. Never import an order
// transport here. A bootstrap file is supplied by the existing audited ingest.
import {readFile,stat} from 'node:fs/promises';
import {pathToFileURL} from 'node:url';
import {runTimedShadow} from './obsidian-v3-shadow-pump.mjs';
import {closedPrefix} from '../research/edge/obsidian-paper-v2/v3-causal-book.mjs';

const ORIGIN='https://aureumdesk.co.uk', MAX_FILE=55*1024*1024;
const markets=Object.freeze({XAU_USD:'xau',NAS100_USD:'nas100'});
// Diagnostic price steps, so that a real signal is reported as one ('shadow-signal') instead of 'symbol-units-not-ready'.
// Never broker contract data: the demo runner reads and checks the account's own.
export const SHADOW_UNITS=Object.freeze({xau:Object.freeze({tickSize:0.000001}),nas100:Object.freeze({tickSize:0.000001})});
const safeTime=t=>Number.isSafeInteger(t)&&t>0&&t%300===0;
const fields={o:'open',h:'high',l:'low',c:'close'};
const positive=p=>Number.isFinite(p)&&p>0;
const candle=(x,complete=true)=>({time:x?.time,open:x?.open,high:x?.high,low:x?.low,
  close:x?.close,volume:x?.volume,complete});

// Prime the same HTTPS connection pool via public static HEAD requests.
 // This takes place before the opening, uses no market/identity data, and
 // neither failure nor success changes the validation of the real quote.
 export async function warmCloudTransport({request=fetch}={}){
   const url=new URL('/robots.txt',ORIGIN);
   const attempts=await Promise.allSettled(Array.from({length:2},()=>request(url,{
     method:'HEAD',credentials:'omit',cache:'default',redirect:'error',signal:AbortSignal.timeout(1400)
   })));
   return attempts.every(x=>x.status==='fulfilled'&&x.value.ok);
 }

export function cloudMarketReader({request=fetch,clock=Date.now}={}){
  return async function read(instrument,count){
    if(!Object.hasOwn(markets,instrument)||![20,3301].includes(count))throw Error('unsupported market data request');
    const url=new URL('/md/bars',ORIGIN);
    url.search=new URLSearchParams({sym:markets[instrument],tf:'5m',n:String(count)});
    if(count===20)url.searchParams.set('observe',String(clock()));
    const r=await request(url,{cache:'no-store',redirect:'error',signal:AbortSignal.timeout(count===20?3000:14000)});
    if(!r.ok){
      const error=Error('market data unavailable');
      error.code=r.status===429?'http-rate-limited':r.status===401||r.status===403?'http-unauthorized':
        r.status>=500?'http-upstream':'http-rejected';
      if([502,503,504].includes(r.status)&&!r.headers.get('retry-after'))error.name='MarketTransportError';
      throw error;
    }
    const j=await r.json();
    if(j?.src!=='OANDA'||j.inst!==instrument||j.tf!=='5m'||!Array.isArray(j.bars)||
      j.bars.length<2||j.bars.length>count||j.bars.some(b=>!safeTime(b.time)||!Object.values(fields).every(k=>positive(b[k]))||
      !Number.isSafeInteger(b.volume)||b.volume<0||b.live!=null&&typeof b.live!=='boolean'))throw Object.assign(Error('unexpected market data'),{code:'invalid-payload'});
    return {instrument,granularity:'M5',candles:j.bars.map(b=>({
      time:new Date(b.time*1000).toISOString(),complete:b.live!==true,volume:b.volume,
      mid:Object.fromEntries(Object.entries(fields).map(([k,v])=>[k,String(b[v])]))}))};
  };
}

// Diagnostic only. Log neither candle values nor error messages, and do not
// add requests or change what the shadow evaluator accepts.
export function watchMarketPublication(read,{clock=Date.now,report}){
  return async (instrument,count)=>{
    if(count!==20||!Object.hasOwn(markets,instrument))return read(instrument,count);
    const start=clock(),edge=Math.floor(start/300000)*300000;
    const emit=state=>{
      const end=clock();
      try{report({phase:'market-read',market:markets[instrument],edge,
        requestedMs:start-edge,receivedMs:end-edge,elapsedMs:end-start,state});}catch{}
    };
    let value;
    try{value=await read(instrument,count);}
    catch(error){emit(error?.name==='TimeoutError'?'timeout':'unavailable');throw error;}
    const last=value?.candles?.at(-1);
    emit(last?.complete===false&&Date.parse(last.time)===edge?'current-provisional':
      Date.parse(last?.time)===edge-300000?'previous-candle':'other');
    return value;
  };
}

export async function readCloudBootstrap(path){
  const metadata=await stat(path);
  if(!metadata.isFile()||metadata.size<100||metadata.size>MAX_FILE)throw Error('bootstrap file size invalid');
  const doc=JSON.parse(await readFile(path,'utf8'));
  if(doc?.source!=='oanda-unsmoothed-mid-m5'||!Array.isArray(doc.vix)||doc.vix.length<253||doc.vix.length>20000||
    !Array.isArray(doc.daily)||doc.daily.length<6||doc.daily.length>20000)throw Error('bootstrap format invalid');
  const seed={};
  for(const s of Object.values(markets)){
    if(!Array.isArray(doc.history?.[s])||doc.history[s].length>300000)throw Error('bootstrap market missing');
    const rows=doc.history[s].map(b=>candle(b,b.complete===true));
    if(!closedPrefix(rows,rows.at(-1)?.time+300))throw Error('bootstrap market data invalid');
    seed[s]=rows;
  }
  if(doc.vix.some((x,i)=>!Array.isArray(x)||!/^\d{4}-\d\d-\d\d$/.test(x[0])||!Number.isFinite(Date.parse(x[0]))||
    !positive(x[1])||(i&&doc.vix[i-1][0]>=x[0]))||
    doc.daily.some((x,i)=>!Array.isArray(x)||!safeTime(x[0])||x[0]%86400||
    !positive(x[1])||!positive(x[2])||(i&&doc.daily[i-1][0]>=x[0])))throw Error('bootstrap auxiliary data invalid');
  const {vix,daily}=doc;
  return {seed,readContext:({through})=>({through,contract:SHADOW_UNITS,vix:new Map(vix.filter(([d])=>Date.parse(d)/1000+86400<=through)),
    nasdaqSpx:daily.filter(x=>x[0]+86400<=through)})};
}

async function main(){
  const [bootstrap,count='2']=process.argv.slice(2);
  if(!bootstrap||!/^\d{1,3}$/.test(count))throw Error('usage: node council/obsidian-v3-cloud-shadow.mjs BOOTSTRAP_FILE [OPENINGS]');
  const ctl=new AbortController();
  const stop=()=>ctl.abort();
  process.once('SIGINT',stop);process.once('SIGTERM',stop);
  try{
    const options=await readCloudBootstrap(bootstrap);
    const report=row=>console.log(JSON.stringify(row));
    const result=await runTimedShadow({...options,readCandles:watchMarketPublication(cloudMarketReader(),{report}),preconnect:warmCloudTransport,report,maxOpenings:+count,signal:ctl.signal,prewarm:true});
    report(result);
    if(result.state==='blocked'||result.state==='complete'&&result.opened===0)process.exitCode=2;
  }finally{process.removeListener('SIGINT',stop);process.removeListener('SIGTERM',stop);}
}

if(process.argv[1]&&pathToFileURL(process.argv[1]).href===import.meta.url){
  main().catch(()=>{console.error('V3 shadow could not start: check the bootstrap, clock and requested cycle count.');process.exitCode=2;});
}

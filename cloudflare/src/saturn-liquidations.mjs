// Public derivatives data only. Never forward cookies, tokens or user-supplied URLs.
import { deribitHistory } from './deribit-history.mjs';
const base='https://api.gateio.ws/api/v4/futures/usdt/';
const positive=n=>typeof n==='number'&&Number.isFinite(n)&&n>0;
const decimal=n=>typeof n==='number'||typeof n==='string'&&/^-?\d+(?:\.\d+)?$/.test(n)?Number(n):NaN;

export async function gateHistory(market,now,fetcher=fetch){
  if(!['btc','eth'].includes(market))throw Error('market');
  const contract=market.toUpperCase()+'_USDT',end=Math.floor(now/1000)-1;
  const abort=new AbortController(),timer=setTimeout(()=>abort.abort(),9500);
  const read=async path=>{
    const r=await fetcher(base+path,{signal:abort.signal,redirect:'manual',headers:{'X-Gate-Size-Decimal':'1'}});
    if(!r.ok){await r.body?.cancel();throw Error('Gate unavailable');}
    return r.json();
  };
  try{
    const meta=await read('contracts/'+contract);
    const mult=decimal(meta?.quanto_multiplier);
    if(meta?.name!==contract||!positive(mult))throw Error('contract');
    const report={venue:'Gate',unit:'USDT',from:(end-86399)*1000,to:end*1000+999,
      long:0,short:0,count:0,partial:false,coveredSeconds:0,skipped:0};
    const peak={},queue=Array.from({length:24},(_,i)=>[end-i*3600-3599,end-i*3600]);
    let splits=0;
    async function lane(){
      while(queue.length&&!abort.signal.aborted){
        const [from,to]=queue.shift();
        let data;
        try{data=await read('liq_orders?contract='+contract+'&limit=1000&from='+from+'&to='+to);}
        catch{continue;}
        if(!Array.isArray(data)||data.length>1000)continue;
        // Gate includes both endpoints. Replace a saturated window with
        // non-overlapping halves, never adding the original rows twice.
        if(data.length===1000){
          if(from<to&&splits++<6){
            const mid=Math.floor((from+to)/2);
            queue.push([from,mid],[mid+1,to]);continue;
          }
          report.partial=true;
        }
        report.coveredSeconds+=to-from+1;
        for(const row of data){
          const size=decimal(row?.size),order=decimal(row?.order_size),price=decimal(row?.fill_price);
          const value=Math.abs(order)*mult*price;
          if(row?.contract!==contract||!Number.isSafeInteger(row.time)||row.time<from||row.time>to||
             !Number.isFinite(size)||!(size*order<0)||!positive(price)||!positive(value)){
            report.skipped++;continue;
          }
          const side=size>0?'long':'short';
          report[side]+=value;report.count++;
          if(!peak[side]||value>peak[side].value)peak[side]={side,price,value,at:row.time*1000};
        }
      }
    }
    await Promise.all(Array.from({length:4},lane));
    if(!report.coveredSeconds||!Number.isFinite(report.long+report.short))throw Error('no data');
    report.partial ||= report.coveredSeconds<86400||report.skipped>0;
    report.peaks=Object.values(peak);
    return report;
  }finally{clearTimeout(timer);}
}

export async function liquidationHistory(request,{now=Date.now(),fetcher=fetch,cache=globalThis.caches?.default}={}){
  const url=new URL(request.url),market=url.searchParams.get('market');
  if(request.method!=='GET')return new Response(null,{status:405,headers:{Allow:'GET'}});
  if(!['btc','eth'].includes(market))return Response.json({error:'Market unavailable'},{status:400});
  const key=new Request(new URL('/api/saturn-liquidations?market='+market,url));
  try{const hit=await cache?.match(key);if(hit)return hit;}catch{}
  const results=await Promise.allSettled([gateHistory(market,now,fetcher),deribitHistory(market,now,fetcher)]);
  const venues=results.filter(r=>r.status==='fulfilled').map(r=>r.value);
  const response=Response.json({market,at:now,venues},{status:venues.length?200:503,
    headers:{'Cache-Control':'public, max-age='+(venues.length===2?180:45)}});
  try{await cache?.put(key,response.clone());}catch{}
  return response;
}

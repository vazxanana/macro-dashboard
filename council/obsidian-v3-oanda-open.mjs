// Read-only prices for the reviewed Obsidian V3 opening evaluator. No schedule or HTTP route.
const instruments = Object.freeze({xau:'XAU_USD', nas100:'NAS100_USD'});
import {V3_DEMO_TIMING} from './obsidian-v3-timing.mjs';
const STEP = 300, KEEP = 3300, REQUIRED = 3000, WINDOW = V3_DEMO_TIMING.openingMs;
const hosts = new Set(['https://api-fxtrade.oanda.com','https://api-fxpractice.oanda.com']);
const isMs = v => Number.isSafeInteger(v) && v > 0;
const transient=error=>error?.name==='TimeoutError'||error?.name==='MarketTransportError';
// Externally visible diagnostics are finite labels; never echo a fetch error,
// provider payload, URL, token or account. Unclassified failures stay unknown.
const SAFE_FAILURES=new Set(['http-unauthorized','http-rate-limited','http-upstream',
  'http-rejected','invalid-payload','overlap-missing','overlap-changed','history-gap','crossed-boundary']);
const label=error=>error?.name==='TimeoutError'?'timeout':SAFE_FAILURES.has(error?.code)?error.code:'unknown';
const invalid=code=>Object.assign(new Error('market frame did not verify'),{code});

const amount = v => typeof v === 'string' && /^(?:0|[1-9][0-9]*)(?:\.[0-9]+)?$/.test(v) && +v > 0 && Number.isFinite(+v) ? +v : null;

export function makeOandaCandles({origin, token, request = fetch}) {
  if (!hosts.has(origin) || typeof token !== 'string' || !token || /\s/.test(token)) throw Error('OANDA market data configuration is missing');
  return async (instrument, count) => {
    if (!Object.values(instruments).includes(instrument) || !Number.isInteger(count) || count < 2 || count > 3310)
      throw Error('unsupported candle request');
    const u = new URL('/v3/instruments/'+instrument+'/candles',origin);
    u.search = new URLSearchParams({granularity:'M5',price:'M',smooth:'false',count:String(count)});
    const r = await request(u,{headers:{Authorization:'Bearer '+token,Accept:'application/json'},cache:'no-store',redirect:'error',signal:AbortSignal.timeout(3000)});
    if (!r.ok) throw Error('OANDA prices unavailable');
    return r.json();
  };
}
function readRows(body,instrument,edge,count,allowPreviousTail) {
  if (body?.instrument !== instrument || body.granularity !== 'M5' ||
      !Array.isArray(body.candles) || !body.candles.length || body.candles.length > count) throw Error('bad candle response');
  const rows=[], seen=new Set();
  for (const [i,c] of body.candles.entries()) {
    if (typeof c?.time !== 'string' || !/^\d{4}-\d\d-\d\dT\d\d:\d\d:\d\d(?:\.0+)?Z$/.test(c.time))
      throw Error('bad candle timestamp');
    const time=Date.parse(c.time)/1000;
    const [open,high,low,close]=['o','h','l','c'].map(k=>amount(c.mid?.[k]));
    if (!isMs(time) || time%STEP||time>edge||seen.has(time)||(i&&time<=rows[i-1].time)||
        typeof c.complete !== 'boolean'||(c.complete && time===edge)||
        (!c.complete&&(i!==body.candles.length-1||(time!==edge&&!(allowPreviousTail&&time===edge-STEP))))||
        ![open,high,low,close].every(Boolean)||low>Math.min(open,close)||high<Math.max(open,close)||
        !Number.isSafeInteger(c.volume)||c.volume<0)throw Error('bad candle');
    seen.add(time);
    rows.push(Object.freeze({time,complete:c.complete,open,high,low,close,volume:c.volume}));
  }
  return rows;
}
const shares=(a,b)=>['time','open','high','low','close','volume','complete'].every(k=>a[k]===b[k]);

// The closed candles as they stand while the new one is not published yet. A head start for the model only: never a frame,
// never a price to trade on. The loader uses work done on them only when the verified frame later shows the same candles.
function pendingClosed(old,rows,edge){
  const seen=rows.filter(r=>r.time<edge).map(r=>r.complete?r:Object.freeze({...r,complete:true})), tail=old.at(-1);
  const anchor=seen.find(r=>r.time===tail.time), added=seen.filter(r=>r.time>tail.time);
  if(!anchor||!shares(anchor,tail)||seen.at(-1)?.time!==edge-STEP||
    added.some((b,i)=>b.time!==(i?added[i-1].time:tail.time)+STEP))return null;
  return [...old,...added].slice(-KEEP);
}

export function makeOandaOpeningFeed({readCandles,clock}) {
  if (typeof readCandles !== 'function' || typeof clock !== 'function') throw Error('candle reader and clock required');
  let warm = null, busy = false, early = null;
  const timeEdge=now=>Math.floor(now/300000)*STEP;
  async function readBatch(count,edge) {
    const settled=await Promise.allSettled(Object.entries(instruments).map(async ([key,instrument])=>{
      const json=await readCandles(instrument,count);
      const receivedAt=clock(); // when validated server code receives the OANDA response, never a caller's timestamp
      if (!isMs(receivedAt)||timeEdge(receivedAt)!==edge)throw invalid('crossed-boundary');
      let rows;
      try{// At an opening the provider can still show only the prior provisional candle.
        // Observe never treats it as fresh: it must see the exact current edge and closed predecessor.
        rows=readRows(json,instrument,edge,count,count===20);}
      catch{throw invalid('invalid-payload');}
      return [key,{rows,receivedAt}];
    }));
    const errors=settled.filter(x=>x.status==='rejected').map(x=>x.reason);
    if(errors.length)throw errors.find(x=>!transient(x))??errors[0];
    return Object.fromEntries(settled.map(x=>x.value));
  }
  return {
    pending:()=>early, // see pendingClosed
    async prime() {
      const start=clock(); if (busy||!isMs(start)) return {state:'blocked',reason:'feed-busy-or-clock-invalid'};
      // Warmup and signal observation are separate. Never prime retrospectively inside the opening window.
      if(start-timeEdge(start)*1000<=WINDOW) return {state:'blocked',reason:'prime-outside-opening-window'};
      busy=true;
      try{
        const data=await readBatch(KEEP+1,timeEdge(start)), built={};
        for(const key of Object.keys(instruments)){
          const closed=data[key].rows.filter(x=>x.complete).slice(-KEEP);
          if(closed.length<REQUIRED)throw Error('insufficient history');
          built[key]=closed;
        }
        warm=built;return {state:'primed'};
      }catch(error){warm=null;return {state:'blocked',reason:'warmup-unavailable',feedDetail:label(error)};}
      finally{busy=false;}
    },
    async observe() {
      const start=clock();
      if(busy||!isMs(start)||!warm)return {state:'blocked',reason:'feed-not-primed'};
      const edge=timeEdge(start);
      early=null;
      if(start-edge*1000>WINDOW)return {state:'blocked',reason:'opening-window-expired'};
      busy=true;
      try{
        const data=await readBatch(20,edge), frames={}, next={};
        const waiting=()=>{
          const closed=Object.fromEntries(Object.keys(instruments).map(k=>[k,pendingClosed(warm[k],data[k].rows,edge)]));
          early=Object.values(closed).every(Boolean)?{edge,closed}:null;
          return {state:'blocked',reason:'opening-not-observed'};
        };
        for (const [key,instrument] of Object.entries(instruments)){
          const {rows,receivedAt}=data[key], open=rows.at(-1);
          if(receivedAt<start||receivedAt-edge*1000>WINDOW||open.complete||open.time!==edge||
             rows.at(-2)?.time!==edge-STEP)return waiting();
          const completed=rows.slice(0,-1), tail=warm[key].at(-1), anchor=completed.find(r=>r.time===tail.time);
          if(!anchor||!shares(anchor,tail))throw invalid('overlap-missing');
          const oldByTime=new Map(warm[key].map(r=>[r.time,r]));
          if(completed.some(r=>oldByTime.has(r.time)&&!shares(oldByTime.get(r.time),r)))throw invalid('overlap-changed');
          let prior=tail.time;
          const newBars=completed.filter(r=>r.time>tail.time);
          for(const b of newBars){if(b.time!==prior+STEP)throw invalid('history-gap');prior=b.time;}
          const closed=Object.freeze([...warm[key],...newBars].slice(-KEEP));
          next[key]=closed;
          frames[key]=Object.freeze({source:'OANDA',instrument,closed,
            open:Object.freeze({time:edge,price:open.open,receivedAt})});
        }
        if(clock()-edge*1000>WINDOW)return {state:'blocked',reason:'opening-window-expired'};
        warm=next;
        return {state:'observed',frames:Object.freeze(frames)};
      }catch(error){
        if(transient(error))return {state:'blocked',reason:'candle-feed-temporarily-unavailable',feedDetail:label(error)};
        warm=null;return {state:'blocked',reason:'candle-feed-unverified',feedDetail:label(error)};
      }
      finally{busy=false;}
    }
  };
}

// Paper state only. Rebuilds a model from completed source candles and dated auxiliary inputs.
// There is no broker import and no fallback to a released trade ledger.
import {bigTrades,obsidianTrades,OBS_RR} from '../../../council/edge-desks-2.mjs';
import {V3_DEMO_TIMING} from '../../../council/obsidian-v3-timing.mjs';
import {eligible} from './nasdaq.mjs';
import {indicators,prior,rules} from './periods.mjs';
import {allocate} from './allocation.mjs';
import {combinedFacts,combinedReason,COMBINED_REVISION} from './v3-combined-forward-policy.mjs';

const WINDOW=V3_DEMO_TIMING.openingMs;
const markets={gold:'xau',nasdaq:'nas100'};
const kinds={gold:new Set(['g1','g2','g3']),nasdaq:new Set(['f1','l8','l9','m1'])};
const ts = (y,m=0)=>Date.UTC(y,m,1)/1000;
const positive=v=>Number.isFinite(v)&&v>0;
const order=(a,b)=>a.end-b.end||a.id.localeCompare(b.id);
const london = new Intl.DateTimeFormat('en-GB',{timeZone:'Europe/London',hourCycle:'h23',hour:'2-digit',minute:'2-digit'});
const hour = t=>new Date(t*1000).getUTCHours();
const block=reason=>({state:'blocked',reason});

export function closedPrefix(rows,through) {
  return Number.isSafeInteger(through)&&through%300===0&&Array.isArray(rows)&&rows.length>=3000&&
    rows.length<=300000&&rows.at(-1)?.time===through-300&&rows.every((b,i)=>b?.complete===true&&Number.isSafeInteger(b.time)&&
      b.time%300===0&&b.time<through&&(!i||rows[i-1].time<b.time)&&
      [b.low,b.high,b.open,b.close].every(positive)&&b.low<=Math.min(b.open,b.close)&&b.high>=Math.max(b.open,b.close)&&
      Number.isSafeInteger(b.volume)&&b.volume>=0);
}
function rawGold(bars,from) {
  const before={g1:OBS_RR.g1,g3:OBS_RR.g3};
  OBS_RR.g1=OBS_RR.g3=6;
  try{return obsidianTrades({'5m':bars},{from,market:'xau'});}
  finally{Object.assign(OBS_RR,before);}
}
function goldRows(raw,from,until) {
  return raw.filter(r=>kinds.gold.has(r.kind.replace(/^obsidian-/,''))&&r.t>=from&&r.t<until).map(r=>{
    const distance=r.side*(r.entry-r.stop);
    if(!positive(distance)||r.market!=='xau'||![1,-1].includes(r.side))throw Error('invalid Gold row');
    const cost=0.20/distance, open=r.status==='open';
    return {id:r.id,t:r.t,rule:r.kind.replace(/^obsidian-/,''),hour:hour(r.t),key:'xau:'+r.side,
      end:open?Infinity:r.endT+300,net:open?null:r.R-cost,cost};
  });
}
export function reproduceBaseRows({market,bars,from,through,vix}) {
  if(!Object.hasOwn(markets,market)||!closedPrefix(bars,through)||!Number.isSafeInteger(from)||from>=through||
      (market==='nasdaq'&&!(vix instanceof Map)))throw Error('unverified base inputs');
  const gold=market==='gold';
  const raw=gold?rawGold(bars,from):obsidianTrades({'5m':bars},{from,market:'nas100',v3:true});
  const rows=gold?goldRows(raw,from,through):eligible(raw,from,through,null);
  const byId=new Map(raw.map(r=>[r.id,r])), ids=new Set();
  const readings=indicators(bars,new Set(rows.map(x=>byId.get(x.id).log[0].t)),market);
  const lastVix=gold?null:prior(vix);
  const exits=new Map(), picked=[];
  for(const x of rows.sort((a,b)=>a.t-b.t||(a.id<b.id?-1:a.id>b.id?1:0))){
    const r=byId.get(x.id), at=r.log[0].t;
    if(ids.has(x.id)||!Number.isSafeInteger(at)||at>x.t||
        (x.end!==Infinity&&(!Number.isSafeInteger(x.end)||x.end<x.t||x.end>through||!Number.isFinite(x.net)))||
        (x.end===Infinity&&x.net!==null))throw Error('future, duplicate or invalid desk row');
    ids.add(x.id);
    if(!gold&&x.rule==='l8'&&x.hour===9)continue;
    const f=readings.get(at);
    // Match the frozen period books: an unmeasurable historical indicator is not a veto.
    // A fresh candidate still requires fully measured indicators in evaluateFreshMarketOpen.
    const allow=f?rules(gold,f,lastVix?.(at)??{},r.side,0,'v3-base'):null;
    if(allow===false||exits.get(x.key)>x.t)continue;
    exits.set(x.key,x.end);
    picked.push({...x,market,direction:r.side,record:r});
  }
  return picked;
}
function readContext(bars,at,side) {
  // Input timestamps are completed M5 bars. Never include the entry candle here.
  let lo=0, hi=bars.length;
  while(lo<hi){const i=(lo+hi)>>1;if(bars[i].time+300<=at)lo=i+1;else hi=i;}
  const i=lo-1;
  if(i<199||bars[i].time+300!==at)return null;
  let swept=0;
  for(let j=i;j>i-6;j--){
    const p=bars.slice(j-12,j),b=bars[j];
    const level=side>0?Math.min(...p.map(x=>x.low)):Math.max(...p.map(x=>x.high));
    if(side>0?b.low<level&&b.close>level:b.high>level&&b.close<level)swept++;
  }
  const range=n=>bars.slice(i-n+1,i+1).reduce((sum,b)=>sum+b.high-b.low,0)/n;
  return {swept,ratio:range(12)/range(96)};
}
function checkDaily(pairs,through) {
  return Array.isArray(pairs)&&pairs.length>=6&&pairs.every((x,i)=>Array.isArray(x)&&Number.isSafeInteger(x[0])&&
    x[0]%86400===0&&x[0]+86400<=through&&(!i||pairs[i-1][0]<x[0])&&positive(x[1])&&positive(x[2]))&&
    through-pairs.at(-1)[0]<=5*86400;
}
function dailyPass(rows,t,side) {
  const i=rows.findLastIndex(x=>x[0]+86400<=t);
  return i>=5&&t-rows[i][0]<=5*86400&&
    !(side*Math.sign(rows[i][1]-rows[i-3][1])>0&&side*Math.sign(rows[i][2]-rows[i-3][2])<0);
}

// With both complete streams, rebuild the two side-capped base books and the single shared slot.
// Year resets apply to admission. Last-20 results do carry across the year boundary.
export function buildCompletedV3Book(input) { return rebuildBook(input); }

// Memo keys are valid only inside the trusted append-only loader, which freezes
// all seed and new bars. The standalone public builder never consults a memo.
function rebuildBook({history,vix,nasdaqSpx,through}={},previousYear) {
  if(!checkDaily(nasdaqSpx,through)||!(vix instanceof Map)||vix.size<253||vix.size>20000||typeof prior(vix)(through)['252_75']!=='boolean'||
    ![...vix].every(([d,p])=>/^\d{4}-\d\d-\d\d$/.test(d)&&positive(p)&&
      Date.parse(d)/1000+86400<=through)||!Object.keys(markets).every(k=>closedPrefix(history?.[markets[k]],through)))
    return block('completed-inputs-unverified');
  const year=new Date(through*1000).getUTCFullYear(), from=ts(year);
  if(Object.values(markets).some(k=>history[k][0].time>ts(year-2,11)+86400))return block('previous-year-warmup-missing');
  try {
    const base={}, combined=[], overlays={}, years={};
    for(const [market,symbol] of Object.entries(markets)){
      const all=history[symbol], start=ts(year-2,11), warm=ts(year-1,11), prev=all.filter(x=>x.time>=start&&x.time<from);
      const curr=all.filter(x=>x.time>=warm);
      const clean=r=>market!=='gold'||r.hour!==6;
      const olderThrough=prev.at(-1).time+300;
      const oldVix=market==='nasdaq'&&previousYear
        ? JSON.stringify([...vix].filter(([d])=>Date.parse(d)/1000+86400<=olderThrough).sort(([a],[b])=>a.localeCompare(b)))
        : '';
      const cached=previousYear?.[market];
      let older;
      if(cached?.year===year&&cached.first===prev[0]&&cached.last===prev.at(-1)&&
          cached.length===prev.length&&cached.vix===oldVix)older=cached.rows;
      else{
        older=reproduceBaseRows({market,bars:prev,from:ts(year-1),through:olderThrough,vix})
          .filter(r=>clean(r)&&Number.isFinite(r.net)).sort(order);
        const first=Math.max(0,older.findLastIndex(r=>r.end<from)-19);
        older=older.slice(first).map(({id,end,net})=>({id,end,net}));
        if(previousYear)previousYear[market]={year,first:prev[0],last:prev.at(-1),length:prev.length,vix:oldVix,rows:older};
      }
      const current=reproduceBaseRows({market,bars:curr,from,through,vix});
      const underlying=[...older,...current.filter(clean)];
      const closed=underlying.filter(r=>Number.isFinite(r.net)).sort(order);
      const recent=closed.filter(r=>r.end<through).slice(-20);
      if(recent.length!==20)return block('rolling-base-not-ready');
      base[market]={through,closed20:recent.map(({end,net})=>({end,net})),
        occupiedSides:[...new Set(current.filter(r=>r.end>through).map(x=>x.direction))]};
      let j=0; const nets=[];
      for(const r of current.filter(clean)){
        while(j<closed.length&&closed[j].end<r.t){
          nets.push(closed[j++].net);if(nets.length>20)nets.shift();
        }
        if(nets.length<20)return block('rolling-base-not-ready');
        if(nets.reduce((s,x)=>s+x,0)<0)continue;
        const at=r.record.log[0].t, ctx=readContext(curr,at,r.direction);
        if(!ctx||!Number.isFinite(ctx.ratio))return block('context-not-ready');
        const uk=london.format(r.t*1000);
        if(uk>='07:30'&&uk<'08:30'||ctx.swept>=2||ctx.ratio>2.5)continue;
        if(market==='nasdaq'&&!dailyPass(nasdaqSpx,at,r.direction))continue;
        combined.push(r);
      }
      overlays[market]=all.map(b=>[b.time,b.close,b.high,b.low,b.volume]);
      years[market]=curr;
    }
    const bigs=bigTrades({'5m':years.nasdaq},{from,market:'nas100'})
      .filter(x=>Number.isSafeInteger(x.t)&&x.t>=from&&x.t+300<=through&&[1,-1].includes(x.side))
      .map(x=>[x.t,x.side]).sort((a,b)=>a[0]-b[0]);
    // The consumer's vote spans one hour. Return only eligible events in that
    // window, without re-filtering the entire year for each candidate.
    const seek=t=>{let l=0,h=bigs.length;while(l<h){const i=(l+h)>>1;if(bigs[i][0]<t)l=i+1;else h=i;}return l;};
    const bigForTime=t=>bigs.slice(seek(t-3600),seek(t-299));
    const facts=combinedFacts(combined,overlays,bigForTime);
    // Historical allocation uses the archived overlay handling of missing fields.
    // The live opening evaluator separately requires fully measured, current features.
    if(combined.some(x=>!facts.get(x)?.baseline))return block('paper-overlay-not-ready');
    const picked=allocate(combined,{skip:(x,s)=>!!combinedReason(x,s,facts.get(x))});
    const last=picked.at(-1);
    const final=picked.findLast(r=>r.end<=through);
    return {state:'completed-book',model:{revision:COMBINED_REVISION,base,vix,nasdaqSpx,
      paper:{through,open:!!(last&&last.end>through),
        lastClose:final?{t:final.end,market:final.market,direction:final.direction}:null}},
      openingHistory:{xau:years.gold,nas100:years.nasdaq},overlayHistory:overlays,bigForTime, diagnostics:{accepted:picked.length},paperBook:{through,picked}};
  }catch{return block('book-rebuild-failed');}
}

const schema={xau:'XAU_USD',nas100:'NAS100_USD'};
const stableCandle=b=>Object.freeze({time:b?.time,open:b?.open,high:b?.high,low:b?.low,
  close:b?.close,volume:b?.volume,complete:b?.complete});
const same=(a,b)=>['time','open','high','low','close','volume','complete'].every(k=>a[k]===b[k]);

function matches(a,b){
  return a.through===b.through&&a.vix instanceof Map&&b.vix instanceof Map&&
    JSON.stringify([...a.vix])===JSON.stringify([...b.vix])&&JSON.stringify(a.nasdaqSpx)===JSON.stringify(b.nasdaqSpx)&&
    Object.keys(schema).every(s=>a.history[s].length===b.history[s].length&&
      a.history[s].every((x,i)=>x===b.history[s][i]||same(x,b.history[s][i])));
}

// Seed from a server's audited raw-price checkpoint, never from decisions or a client request.
// Replays the model once per new boundary and refuses changed overlap, stale concurrent work,
// missed openings and incomplete auxiliary inputs rather than inferring missing trades.
export function makeCausalModelLoader({seed,readContext:aux,clock,build=buildCompletedV3Book}) {
  if(typeof aux!=='function'||typeof clock!=='function'||typeof build!=='function')throw Error('strategy state dependencies missing');
  let history=Object.fromEntries(Object.keys(schema).map(s=>[s,Array.isArray(seed?.[s])?seed[s].map(stableCandle):[]]));
  let boundary=0,busy=false,cache=null,ahead=null;
  const previousYear={};
  const loadModel=async function({revision,frames}={}){

    if(revision!==COMBINED_REVISION||busy)return block('model-source-not-ready');
    const edge=frames?.xau?.open?.time,start=clock();
    if(!Number.isSafeInteger(start)||!Number.isSafeInteger(edge)||edge%300||edge<boundary||
      frames?.nas100?.open?.time!==edge||start<edge*1000||start-edge*1000>WINDOW)
      return block('model-opening-window-invalid');
    const next={};
    for(const [s,instrument] of Object.entries(schema)){
      const f=frames[s], old=history[s], oldTail=old.at(-1);
      if(!f||f.source!=='OANDA'||f.instrument!==instrument||!closedPrefix(f.closed,edge)||
          !Number.isSafeInteger(f.open.receivedAt)||f.open.receivedAt<edge*1000||f.open.receivedAt>start||
          !oldTail||!closedPrefix(old,oldTail.time+300)||oldTail.time>=edge)
        return block('model-candle-input-invalid');
      const overlap=f.closed.findIndex(x=>x.time===oldTail.time);
      if(overlap<0||!same(oldTail,f.closed[overlap]))return block('model-overlap-unverified');
      const earliest=f.closed[0].time, other=old.filter(b=>b.time>=earliest);
      if(other.length!==overlap+1||other.some((b,i)=>!same(b,f.closed[i])))return block('model-overlap-unverified');
      const added=f.closed.slice(overlap+1);
      if(added.some((b,i)=>b.time!==(i?added[i-1].time:oldTail.time)+300))
        return block('model-candle-gap');
      const keep=ts(new Date(edge*1000).getUTCFullYear()-2,11);
      next[s]=old.concat(added.map(stableCandle)).filter(b=>b.time>=keep);
    }
    if(edge===boundary&&cache)return cache;
    busy=true;
    try{
      const daily=await aux({through:edge});
      if(daily?.through!==edge)return block('model-context-stale');
      const input={history:next,vix:daily.vix,nasdaqSpx:daily.nasdaqSpx,through:edge};
      const early=ahead;ahead=null;
      const result=early&&matches(early.input,input)?early.result:
        await (build===buildCompletedV3Book?rebuildBook(input,previousYear):build(input));
      const finish=clock();
      if(!Number.isSafeInteger(finish)||finish<start||finish-edge*1000>WINDOW)return block('model-open-expired');
      if(result?.state!=='completed-book')return result?.state==='blocked'?result:block('model-not-rebuilt');
      if(result.model?.revision!==COMBINED_REVISION||result.model.paper?.through!==edge)return block('model-version-mismatch');
      history=next;boundary=edge;
      // Contract values are independently rechecked against the cTrader snapshot right before sending.
      cache={...result,contract:daily.contract};
      return cache;
    }catch{return block('model-aux-unavailable');}
    finally{busy=false;}
  };

  // Work ahead while the new candle is not published yet. The rebuild is a pure function of closed candles and dated
  // context, so its result is used only when the verified opening brings exactly the same inputs; otherwise it is dropped.
  loadModel.prepare=async({edge,closed}={})=>{
    if(busy||build!==buildCompletedV3Book||!Number.isSafeInteger(edge)||edge%300||edge<=boundary)return false;
    busy=true;ahead=null;
    try{
      const next={}, keep=ts(new Date(edge*1000).getUTCFullYear()-2,11);
      for(const s of Object.keys(schema)){
        const old=history[s], tail=old.at(-1), added=closed?.[s]?.filter(b=>b.time>tail?.time);
        if(!tail||!added)return false;
        next[s]=old.concat(added.map(stableCandle)).filter(b=>b.time>=keep);
      }
      const daily=await aux({through:edge});
      if(daily?.through!==edge)return false;
      const input={history:next,vix:daily.vix,nasdaqSpx:daily.nasdaqSpx,through:edge};
      const result=rebuildBook(input,previousYear);
      if(result.state!=='completed-book')return false;
      ahead={input,result};
      return true;
    }catch{return false;}
    finally{busy=false;}
  };

  // A non-trading warmup against the seed only. Discard the model, publish
  // no candidate and do not advance the opening boundary or candle cache.
  // This retains only the checked historical memo and runtime hot paths.
  loadModel.prewarm=async()=>{
    if(busy||boundary||build!==buildCompletedV3Book)return block('model-prewarm-unavailable');
    const x=history.xau.at(-1)?.time,y=history.nas100.at(-1)?.time, through=x+300;
    if(!Number.isSafeInteger(through)||x!==y||through*1000>clock())return block('model-prewarm-seed-unverified');
    busy=true;
    try{
      const daily=await aux({through});
      if(daily?.through!==through)return block('model-prewarm-context-stale');
      // Several passes: the first openings of a cold process took 0.6 s longer than later ones.
      let warmed;
      for(let i=0;i<4&&(!i||warmed.state==='completed-book');i++)
        warmed=rebuildBook({history,vix:daily.vix,nasdaqSpx:daily.nasdaqSpx,through},previousYear);
      return warmed.state==='completed-book'?{state:'prewarmed',through}:warmed;
    }catch{return block('model-prewarm-context-unavailable');}
    finally{busy=false;}
  };
  return loadModel;
}

import {obsidianTrades,OBS_RR} from '../../../council/edge-desks-2.mjs';
import {compareLegacyEntry} from '../../../council/obsidian-v3-legacy-shadow.mjs';
import {reviewClosedDemoCandidate} from '../../../council/obsidian-v3-closed-demo-preview.mjs';
import {V3_DEMO_TIMING} from '../../../council/obsidian-v3-timing.mjs';
import {runDemoTick} from '../../../council/obsidian-v3-demo-guard.mjs';
import {indicators,prior,rules} from './periods.mjs';
import {combinedFacts,combinedReason,COMBINED_REVISION} from './v3-combined-forward-policy.mjs';

const STEP=300, WINDOW=V3_DEMO_TIMING.openingMs;
const map={xau:{market:'gold',instrument:'XAU_USD',rules:['g1','g2','g3']},
  nas100:{market:'nasdaq',instrument:'NAS100_USD',rules:['f1','l8','l9','m1']}};
const limits=new Set(['g3','m1']);
const validTime=x=>Number.isSafeInteger(x)&&x>0;
const positive=x=>Number.isFinite(x)&&x>0;
const hour=(s)=>new Date(s*1000).getUTCHours();
const london=new Intl.DateTimeFormat('en-GB',{timeZone:'Europe/London',hourCycle:'h23',hour:'2-digit',minute:'2-digit'});
const M5=300;
const block=reason=>({state:'blocked',reason});

function baseStructure(bars,idx,d){
  if(idx<199)return null;
  let swept=0;
  for(let j=idx;j>idx-6;j--){
    const past=bars.slice(j-12,j), b=bars[j];
    const level=d===1?Math.min(...past.map(x=>x.low)):Math.max(...past.map(x=>x.high));
    if(d===1?b.low<level&&b.close>level:b.high>level&&b.close<level)swept++;
  }
  const vol=n=>bars.slice(idx-n+1,idx+1).reduce((s,b)=>s+b.high-b.low,0)/n;
  const ratio=vol(12)/vol(96);
  return Number.isFinite(ratio)?{swept,ratio}:null;
}

function dailyNasdaq(pair,t,d){
  if(!Array.isArray(pair)||pair.some((x,i)=>!Array.isArray(x)||!validTime(x[0])||x[0]%86400!==0||
    (i&&pair[i-1][0]>=x[0])||!positive(x[1])||!positive(x[2])))return null;
  const i=pair.findLastIndex(x=>x[0]+86400<=t);
  if(i<5||t-pair[i][0]>432000)return null;
  return {own:d*Math.sign(pair[i][1]-pair[i-3][1]),other:d*Math.sign(pair[i][2]-pair[i-3][2])};
}

export function freshOpenFrame(frame, symbol, boundary, now) {
  if(frame?.source!=='OANDA' || frame.instrument!==map[symbol]?.instrument ||
      !Array.isArray(frame.closed) || frame.closed.length<3000 || frame.open?.time!==boundary ||
      !positive(frame.open.price)||!validTime(frame.open.receivedAt)||
      frame.open.receivedAt<boundary*1000||now<frame.open.receivedAt||now-boundary*1000>WINDOW)
    return false;
  return validPrefix(frame.closed,boundary);
}

function validBar(b){
  return validTime(b?.time)&&b.time%STEP===0&&b.complete===true&&
    [b.low,b.high,b.open,b.close].every(positive)&&b.low<=Math.min(b.open,b.close)&&
    b.high>=Math.max(b.open,b.close)&&Number.isFinite(b.volume)&&b.volume>=0;
}
function validPrefix(bars,edge){
  return Array.isArray(bars)&&bars.length>=3000&&bars.at(-1)?.time===edge-STEP&&
    bars.every((b,i)=>validBar(b)&&b.time<edge&&(!i||bars[i-1].time<b.time));
}

function scan(frame, symbol, edge, closed = frame.closed){
  const opening={time:edge,open:frame.open.price,high:frame.open.price,low:frame.open.price,close:frame.open.price};
  // This is synchronous. Restore the existing paper engine config before returning or throwing.
  const g1=OBS_RR.g1,g3=OBS_RR.g3;
  try{
    if(symbol==='xau')OBS_RR.g1=OBS_RR.g3=6;
    return obsidianTrades({'5m':closed,live5:opening},{from:edge,market:symbol,v3:true})
      .filter(x=>x.t===edge&&map[symbol].rules.includes(x.kind.replace(/^obsidian-/,'')));
  }finally{OBS_RR.g1=g1;OBS_RR.g3=g3;}
}

export function baseDecision(row,bars,model){
  const r=row.record, clock=r.log?.[0]?.t;
  if(!validTime(clock)||clock>row.t||row.t-clock>STEP)return 'stale-setup';
  const gold=row.market==='gold', h=hour(row.t);
  if(!gold&&(h>=20||(row.rule==='f1'&&h===6)||(row.rule==='l8'&&h===9)))return 'closed-rule-window';
  const book=model?.base[row.market];
  if(book?.through!==row.t||!Array.isArray(book.closed20)||book.closed20.length!==20||
      book.closed20.some((x,i)=>!Number.isFinite(x?.net)||!validTime(x.end)||x.end>=row.t||
        (i&&book.closed20[i-1].end>x.end))||!Array.isArray(book.occupiedSides)||
      book.occupiedSides.some(d=>d!==1&&d!==-1))return 'base-history-not-ready';
  if(book.occupiedSides.includes(row.direction))return 'base-side-busy';
  const f=indicators(bars,new Set([clock])).get(clock);
  if(!f)return 'missing-indicators';
  let vix={};
  if(!gold){
    if(!(model.vix instanceof Map))return 'vix-not-ready';
    vix=prior(model.vix)(clock);
    if(vix['252_75']===undefined)return 'vix-not-ready';
  }
  const test=rules(gold,f,vix,row.direction,Math.abs(r.entry-r.stop))[gold?'stoch_21_90':'base'];
  return test===true?null:test===false?'base-filter':'base-data-not-ready';
}

function contextDecision(row,bars,model){
  const gold=row.market==='gold', clock=row.record.log[0].t;
  if(gold&&hour(row.t)===6)return 'closed-rule-window';
  if(model.base[row.market].closed20.reduce((s,x)=>s+x.net,0)<0)return 'rolling-market-loss';
  const i=bars.findLastIndex(x=>x.time+M5===clock), structure=baseStructure(bars,i,row.direction);
  if(!structure)return 'missing-structure';
  const time=london.format(row.t*1000);
  if((time>='07:30'&&time<'08:30')||structure.ratio>2.5||structure.swept>=2)return 'context-veto';
  const ctx=gold?{}:dailyNasdaq(model.nasdaqSpx,clock,row.direction);
  if(!ctx)return 'daily-feed-not-ready';
  if(!gold&&ctx.own>0&&ctx.other<0)return 'daily-conflict';
  return null;
}

const unavailable=new Set(['base-history-not-ready','missing-structure','missing-indicators','daily-feed-not-ready',
  'vix-not-ready','base-data-not-ready']);
function ticks(p,unit){const n=Math.round(p/unit);return Number.isSafeInteger(n)&&n>0?n:null;}

// Inputs are internal server snapshots. Never accept these structures from a client or the
// historical trade ledger. The broker and paper state builders have separate provenance checks.
export function evaluateFreshMarketOpen({frames, openingHistory, overlayHistory, bigForTime, model, contract, now}={}){
  if(!validTime(now))return block('state-not-ready');
  const edge=Math.floor(now/300_000)*STEP;
  return evaluateAtEdge({frames,openingHistory,overlayHistory,bigForTime,model,contract,edge,
    frameEligible:(frame,s)=>freshOpenFrame(frame,s,edge,now)});
}

function evaluateAtEdge({frames,openingHistory,overlayHistory,bigForTime,model,contract,edge,frameEligible}){
  if(model?.revision!==COMBINED_REVISION||!model.base)return block('state-not-ready');
  if(model.paper?.through!==edge || model.paper.open!==false)return block('paper-book-not-flat');
  if(model.paper.lastClose!=null&&(!validTime(model.paper.lastClose.t)||model.paper.lastClose.t>edge||
      !Object.values(map).some(x=>x.market===model.paper.lastClose.market)||![1,-1].includes(model.paper.lastClose.direction)))
    return block('paper-book-not-ready');
  for(const s of Object.keys(map))if(!frameEligible(frames?.[s],s))return block('opening-feed-not-ready');
  try{
    const bars={};
    for(const s of Object.keys(map)){
      const window=frames[s].closed, prior=openingHistory?.[s]??window;
      if(!Array.isArray(prior)||prior.length<window.length||prior.length>100000||
        !validPrefix(prior,edge)||
        window.some((b,i)=>['time','open','high','low','close','volume'].some(k=>prior[prior.length-window.length+i]?.[k]!==b[k])))
        return block('opening-history-not-verified');
      bars[s]=prior;
    }
    const admitted=[];
    for(const s of Object.keys(map))for(const r of scan(frames[s],s,edge,bars[s])){
      const rule=r.kind.replace(/^obsidian-/,'');
      if(limits.has(rule))return block('pending-limit-unsupported');
      if(r.status!=='open'||![1,-1].includes(r.side)||![r.entry,r.stop,r.target].every(positive))
        return block('market-intent-invalid');
      const row={record:r,t:edge,rule,id:r.id,market:map[s].market,direction:r.side};
      const reason=baseDecision(row,bars[s],model);
      if(unavailable.has(reason))return block(reason);
      if(!reason)admitted.push(row);
    }
    const seen=new Set(), rows=[];
    for(const row of admitted.sort((a,b)=>a.id<b.id?-1:a.id>b.id?1:0)){
      const slot=row.market+':'+row.direction;
      if(seen.has(slot))continue;
      seen.add(slot);
      const symbol=row.record.market;
      const reason=contextDecision(row,bars[symbol],model);
      if(unavailable.has(reason))return block(reason);
      if(!reason)rows.push(row);
    }
    if(!rows.length)return {state:'no-signal'};
    if(!overlayHistory||typeof bigForTime!=='function')return block('overlay-feed-not-ready');
    // Bind the overlay stream to the exact completed bars that induced the raw signal.
    for(const [s,k] of Object.entries(map)){
      const prefix=overlayHistory[k.market], candles=bars[s];
      if(!Array.isArray(prefix)||prefix.length<candles.length||
          candles.some((b,i)=>[b.time,b.close,b.high,b.low,b.volume].some((v,j)=>prefix[prefix.length-candles.length+i]?.[j]!==v)))
        return block('overlay-feed-not-ready');
    }
    const facts=combinedFacts(rows,overlayHistory,bigForTime);
    if(rows.some(x=>!facts.get(x)?.ready))return block('overlay-feed-not-ready');
    const last=model.paper.lastClose;
    rows.sort((a,b)=>a.market.localeCompare(b.market)||a.id.localeCompare(b.id));
    const choice=rows.find(x=>!combinedReason(x,{gap:last?edge-last.t:Infinity,
      same:last?.market===x.market,repeat:last?.direction===x.direction},facts.get(x)));
    if(!choice)return {state:'no-signal'};
    const r=choice.record, unit=contract?.[r.market]?.tickSize;
    if(!positive(unit))return block('symbol-units-not-ready');
    const [entry,stop,target]=[r.entry,r.stop,r.target].map(x=>ticks(x,unit));
    if(!entry||!stop||!target||r.side*(entry-stop)<=0||r.side*(target-entry)<=0)return block('invalid-tick-brackets');
    return {state:'candidate',tickSize:unit,until:Number.isSafeInteger(r.until)?r.until*1000:null,signal:{revision:COMBINED_REVISION,origin:'verified-incremental',
      id:choice.id,kind:'market',createdAt:edge*1000,expiresAt:edge*1000+WINDOW,market:r.market,side:r.side===1?'buy':'sell',entry,stop,target}};
  }catch{return block('source-validation-failed');}
}

// Research-only: use authenticated internal market snapshots, not historical
// trade records or client input. The completed candle's open seeds normal
// signal discovery; its high/low can only veto an already selected candidate.
// This entry point never returns an orderable signal or imports a transport.
export function evaluateClosedMarketShadow({frames,openingHistory,overlayHistory,bigForTime,model,
  contract,quotes,demoPreview,edge,now}={}){
  const skip=reason=>({state:'skip',reason,ordersSent:0});
  if(!validTime(edge)||edge%STEP||!validTime(now)||now<edge*1000+STEP*1000||
    now-edge*1000>900_000)return skip('outside-closed-candle-window');
  const onClose={};
  let observedAt=0;
  for(const [s,k] of Object.entries(map)){
    const f=frames?.[s], b=f?.completed;
    if(f?.source!=='OANDA'||f.instrument!==k.instrument||!validBar(b)||b.time!==edge||
       !validTime(f.observedAt)||f.observedAt<edge*1000+STEP*1000||f.observedAt>now||
       !Array.isArray(f.closed)||f.closed.length>100000||!validPrefix(f.closed,edge))
      return skip('paired-completed-candles-unverified');
    observedAt=Math.max(observedAt,f.observedAt);
    onClose[s]={closed:f.closed,open:{price:b.open}};
  }
  const decision=evaluateAtEdge({frames:onClose,openingHistory,overlayHistory,bigForTime,model,
    contract,edge,frameEligible:(f,s)=>f===onClose[s]});
  if(decision.state!=='candidate')return {...decision,ordersSent:0};
  const {market:symbol,side,kind,entry,stop,target}=decision.signal;
  const market=map[symbol]?.market;
  if(!market)return skip('unknown-paper-market');
  // Only the first completed candle is verified here. If another candle
  // has since closed, refuse rather than infer its protection path.
  if(now>=edge*1000+2*STEP*1000)return skip('intervening-candles-unverified');
  const b=frames[symbol].completed;
  const low=Math.floor(b.low/decision.tickSize),high=Math.ceil(b.high/decision.tickSize);
  if(side==='buy'?low<=stop||high>=target:high>=stop||low<=target)
    return skip('first-candle-touched-protection');
  const candidate={market,side,kind,entry,stop,target,tickSize:decision.tickSize,
    openedAt:edge*1000,completedThrough:(edge+STEP)*1000,observedAt};
  if(demoPreview)return reviewClosedDemoCandidate({selection:demoPreview.selection,candidate,
    contract:demoPreview.contracts?.[symbol],snapshot:demoPreview.snapshots?.[symbol],now});
  return compareLegacyEntry({candidate,quote:quotes?.[market],now});
}

// Library entry point for the demo integration. Not registered with a production route or job.
// The broker adapter must verify the exact demo account and report the symbol's normalized tick size.
export async function runCombinedDemoOpen(input, {broker,journal,readSettings,clock}){
  const result=evaluateFreshMarketOpen({...input,now:clock()});
  if(result.state!=='candidate')return result;
  if(clock()>result.signal.expiresAt)return block('opening-window-expired');
  const demo={
    snapshot: async (account,market)=>{
      const s=await broker.snapshot(account,market);
      if(s?.tickSize!==result.tickSize)throw Error('Broker price scale changed');
      return s;
    },
    submitProtectedMarket: o=>broker.submitProtectedMarket(o),
  };
  return runDemoTick({signal:result.signal,broker:demo,journal,readSettings,clock});
}

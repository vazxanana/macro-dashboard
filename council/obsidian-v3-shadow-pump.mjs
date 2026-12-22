// A bounded, read-only operator-hosted V3 service. It has no broker or order
// transport. All times are absolute UTC milliseconds; missed edges are never replayed.
import {makeOandaOpeningFeed} from './obsidian-v3-oanda-open.mjs';
import {makeCausalModelLoader} from '../research/edge/obsidian-paper-v2/v3-causal-book.mjs';
import {evaluateFreshMarketOpen} from '../research/edge/obsidian-paper-v2/v3-combined-market-open.mjs';
import {REVISION} from './obsidian-v3-demo-guard.mjs';

import {V3_DEMO_TIMING,DEMO_CONFIRMATION_RESERVE_MS} from './obsidian-v3-timing.mjs';
import {observeOpening} from './obsidian-v3-opening.mjs';

const STEP=300000, WINDOW=V3_DEMO_TIMING.openingMs, EARLY_SAMPLE=150, RECOVER=18000, CONNECT_LEAD=3200;
const clockValid=t=>Number.isSafeInteger(t)&&t>0;
const sleepMs=ms=>new Promise(resolve=>setTimeout(resolve,ms));

export async function runTimedShadow({seed,readCandles,readContext,clock=Date.now,sleep=sleepMs,
  maxOpenings=3,report,signal,startAt,prewarm=false,preconnect,deliver}={}){
  if(typeof report!=='function'||typeof sleep!=='function'||typeof clock!=='function'||
    preconnect!=null&&typeof preconnect!=='function'||
    deliver!=null&&typeof deliver!=='function'||
    !Number.isInteger(maxOpenings)||maxOpenings<1||maxOpenings>288)throw Error('invalid shadow process inputs');
  const feed=makeOandaOpeningFeed({readCandles,clock});
  const load=makeCausalModelLoader({seed,readContext,clock});
  const now=clock();
  if(!clockValid(now)||startAt!=null&&(!clockValid(startAt)||startAt%STEP||startAt<=now||startAt-now>STEP*2))
    throw Error('invalid shadow start');
  if(prewarm){
    const t=clock(), warmed=await load.prewarm();
    await report({phase:'closed-candle-startup',state:warmed.state,reason:warmed.reason??null,
      elapsedMs:clock()-t,ordersSent:0});
    if(warmed.state!=='prewarmed')return {state:'blocked',reason:warmed.reason,opened:0,ordersSent:0};
  }
  if(signal?.aborted)return {state:'stopped',opened:0,ordersSent:0};
  const first=startAt??(Math.floor((clock()+18000)/STEP)+1)*STEP;
  const wait=async until=>{
    while(!signal?.aborted&&clock()<until){await sleep(Math.min(1000,until-clock()));}
  };
  const feedStart=clock();
  if(feedStart%STEP<=WINDOW)await wait(feedStart-feedStart%STEP+WINDOW+1);
  if(signal?.aborted)return {state:'stopped',opened:0,ordersSent:0};
  let primed=await feed.prime(),opened=0;
  for(let n=0;n<maxOpenings;n++){
    const edge=first+n*STEP;
    if(signal?.aborted)break;
    // A cold or lost overlap gets a fresh prime before the next opening, never
    // inside its ten-second window. Retrospective openings remain unavailable.
    if(primed.state!=='primed'&&clock()<edge-RECOVER){
      const t=clock();
      if(t%STEP<=WINDOW)await wait(t-t%STEP+WINDOW+1);
      if(signal?.aborted)break;
      if(clock()<edge-RECOVER)primed=await feed.prime();
    }
    let transportWarm=null;
    if(preconnect&&primed.state==='primed'&&clock()<=edge-CONNECT_LEAD){
      await wait(edge-CONNECT_LEAD);
      if(signal?.aborted)break;
      if(clock()<=edge-2000){
        try{transportWarm=await preconnect();}catch{transportWarm=false;}
      }
    }
    await wait(edge+EARLY_SAMPLE);
    if(signal?.aborted)break;
    const sampledAt=clock();
    let feedMs=null,modelMs=null,priceMs=null,retried=false;
    let paper=null;
    let result={state:'blocked',reason:primed.reason??'opening-window-expired',feedDetail:primed.feedDetail};
    if(primed.state==='primed'&&sampledAt>=edge&&sampledAt-edge<=WINDOW){
      const seen=await observeOpening({feed,clock,sleep,signal,onPending:load.prepare}), obs=seen.result;
      if(signal?.aborted)break;
      retried=seen.retried;
      feedMs=clock()-sampledAt;
      result=obs;
      if(obs.state==='observed'){
        opened++;
        priceMs=Math.max(...Object.values(obs.frames).map(f=>f.open.receivedAt))-edge;   // the later of the two first prices
        const modelStarted=clock();
        const model=await load({revision:REVISION,frames:obs.frames});
        if(model.state==='completed-book')paper=model.paperBook??null;
        result=model.state==='completed-book'
          ?evaluateFreshMarketOpen({...model,frames:obs.frames,now:clock()}):model;
        modelMs=clock()-modelStarted;
      }else if(['candle-feed-unverified','feed-not-primed'].includes(obs.reason)){
        primed={state:'blocked',reason:obs.reason,feedDetail:obs.feedDetail};
      }
    }
    const delayMs=clock()-edge;
    // The demo job hands the outcome on here (council/obsidian-v3-demo-job.mjs); the read-only proof has no such step.
    let delivery;
    if(deliver)try{delivery=await deliver({edge,result,paper,priceMs});}catch{delivery={state:'not-delivered'};}
    const confirmationBudgetMs=Math.max(0,WINDOW-delayMs);
    await report({edge,state:result.state==='candidate'?'shadow-signal':result.state,
      reason:result.reason??null,feedDetail:result.feedDetail??null,market:result.state==='candidate'?result.signal.market:null,
      delayMs,priceMs,feedMs,modelMs,retried,transportWarm,confirmationBudgetMs,confirmationBudgetSufficient:confirmationBudgetMs>=DEMO_CONFIRMATION_RESERVE_MS,
      ...(deliver?{delivery}:{ordersSent:0})});
  }
  return {state:signal?.aborted?'stopped':'complete',opened,ordersSent:0};
}

// One way to wait for a new five-minute candle, shared by the shadow loop and the demo supervisor. No order code here.
// A candle exists only from its first tick: usually within a second or so of the opening, on a quiet market much later. Look at
// once, let the model work ahead on the closed candles, then look again and again at a short pace, but only while a read that
// starts now still leaves the model its time and the whole broker-confirmation reserve. (Until 22 Dec 2026 the second look waited
// for 1.95 s, about 0.8 s after the price was there, and the last one was at 3.4 s: 15 % of the openings were never seen.)
import {V3_DEMO_TIMING,DEMO_CONFIRMATION_RESERVE_MS} from './obsidian-v3-timing.mjs';
const STEP=300000, WINDOW=V3_DEMO_TIMING.openingMs;
export const OPENING_POLL_MS=200, OPENING_SLOW_POLL_MS=400, OPENING_SLOW_AFTER_MS=5000, MODEL_ALLOWANCE_MS=600;
// With the book rebuilt during the wait, 0.4 to 0.7 s of model work is left. A look that turns out too late costs nothing:
// the demo runner checks the full broker reserve again before it opens a connection and skips the trade without it.
export const OPENING_LAST_READ=WINDOW-DEMO_CONFIRMATION_RESERVE_MS-MODEL_ALLOWANCE_MS;
const sleepMs=ms=>new Promise(resolve=>setTimeout(resolve,ms));

export async function observeOpening({feed,clock=Date.now,sleep=sleepMs,signal,onPending}={}){
  const edge=Math.floor(clock()/STEP)*STEP;
  const wait=async until=>{while(!signal?.aborted&&clock()<until)await sleep(Math.min(1000,until-clock()));};
  const read=async()=>{
    const at=clock();
    return at>=edge&&at-edge<=WINDOW?await feed.observe():{state:'blocked',reason:'opening-window-expired'};
  };
  const missing=r=>r.reason==='opening-not-observed', transient=r=>r.reason==='candle-feed-temporarily-unavailable';
  let asked=clock(), result=await read(), spare=1, seen=null, retried=false;
  // The wait is time the model can use: it may work ahead on the candles already closed (never needed, so never fatal), and
  // again when a last tick changed them.
  const ahead=async()=>{
    if(!onPending)return;
    try{const p=feed.pending?.();if(!p)return;
      const now=JSON.stringify(Object.values(p.closed||{}).map(b=>b?.at?.(-1)));
      if(now===seen)return;
      seen=now;await onPending(p);}catch{}
  };
  // Only a candle that is not published yet is asked for again, and one failed read; any other answer is final for this opening.
  while(missing(result)||(transient(result)&&spare-->0)){
    if(missing(result))await ahead();
    const pace=transient(result)?clock()-asked+100:clock()-edge<OPENING_SLOW_AFTER_MS?OPENING_POLL_MS:OPENING_SLOW_POLL_MS;
    const at=Math.max(clock(),asked+pace);
    if(at-edge>OPENING_LAST_READ)break;
    await wait(at);
    retried=true;
    if(signal?.aborted)break;
    asked=clock();
    result=await read();
  }
  return {result,retried};
}
// The same feed, whose observe() waits for the candle: for callers that look at one opening once.
export const patientFeed=(feed,{clock,sleep,onPending}={})=>({prime:()=>feed.prime(),
  observe:async()=>(await observeOpening({feed,clock,sleep,onPending})).result});

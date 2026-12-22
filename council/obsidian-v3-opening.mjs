// One way to wait for a new five-minute candle, shared by the shadow loop and the demo supervisor. No order code here.
// A candle exists only from its first tick, and Nasdaq's first tick is often a little after two seconds. A single look threw
// those openings away (2 to 4 of every 6 in the proofs of 21 Dec 2026). Keep looking at a steady pace, but only while a read
// that starts now still leaves the model its time and the whole broker-confirmation reserve.
import {V3_DEMO_TIMING,DEMO_CONFIRMATION_RESERVE_MS} from './obsidian-v3-timing.mjs';
const STEP=300000, WINDOW=V3_DEMO_TIMING.openingMs;
export const OPENING_RETRY_OFFSET=1950, OPENING_POLL_MS=350, MODEL_ALLOWANCE_MS=600;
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
  let result=await read();
  const elapsed=clock()-edge;
  const noCandle=result.reason==='opening-not-observed'&&elapsed<3600;
  // A transport failure gets exactly one short retry; the original deadline never moves.
  const transient=result.reason==='candle-feed-temporarily-unavailable'&&elapsed<=4100;
  if(!noCandle&&!transient)return {result,retried:false};
  // The wait is time the model can use: it may work ahead on the candles already closed (never needed, so never fatal).
  if(noCandle&&onPending)try{const p=feed.pending?.();if(p)await onPending(p);}catch{}
  await wait(noCandle?edge+OPENING_RETRY_OFFSET:clock()+100);
  if(signal?.aborted)return {result,retried:true};
  result=await read();
  // Only a candle that is not published yet is asked for again; any other answer is final for this opening.
  for(let next=edge+OPENING_RETRY_OFFSET+OPENING_POLL_MS;noCandle&&result.reason==='opening-not-observed';next+=OPENING_POLL_MS){
    const at=Math.max(next,clock());
    if(at-edge>OPENING_LAST_READ)break;
    await wait(at);
    if(signal?.aborted)break;
    result=await read();
  }
  return {result,retried:true};
}
// The same feed, whose observe() waits for the candle: for callers that look at one opening once.
export const patientFeed=(feed,{clock,sleep,onPending}={})=>({prime:()=>feed.prime(),
  observe:async()=>(await observeOpening({feed,clock,sleep,onPending})).result});

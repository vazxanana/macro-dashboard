// Paper-only comparison with original Obsidian's delayed-entry mechanic.
// This module cannot open a broker connection, manage an account, or send an order.
const STEP=300_000, MAX_AGE=900_000, MAX_DRIFT_R=.5, MAX_QUOTE_AGE=2_000;
const pos=x=>Number.isSafeInteger(x)&&x>0;
const block=reason=>({state:'skip',reason,ordersSent:0});

export function compareLegacyEntry({candidate,quote,now}={}){
  if(!pos(now)||candidate?.kind!=='market'||!['gold','nasdaq'].includes(candidate.market)||
     !['buy','sell'].includes(candidate.side)||!pos(candidate.openedAt)||candidate.openedAt%STEP||
     !pos(candidate.observedAt)||!pos(candidate.completedThrough)||candidate.completedThrough%STEP||
     candidate.completedThrough<candidate.openedAt+STEP||
     candidate.observedAt<candidate.completedThrough||candidate.observedAt>now||
     ![candidate.entry,candidate.stop,candidate.target].every(pos))return block('unverified-closed-candle-candidate');
  if(now-candidate.openedAt>MAX_AGE)return block('expired');
  if(!quote||quote.market!==candidate.market||!pos(quote.at)||quote.at<candidate.observedAt||
     quote.at>now||now-quote.at>MAX_QUOTE_AGE||![quote.bid,quote.ask].every(pos)||quote.bid>quote.ask)
    return block('invalid-or-stale-quote');
  const direction=candidate.side==='buy'?1:-1;
  const risk=direction*(candidate.entry-candidate.stop);
  const target=direction*(candidate.target-candidate.entry);
  if(risk<=0||target<=0)return block('invalid-brackets');
  const touch=direction>0?quote.ask:quote.bid;
  if(direction*(touch-candidate.stop)<=0||direction*(candidate.target-touch)<=0)
    return block('benchmark-bracket-already-crossed');
  const moveR=direction*(touch-candidate.entry)/risk;
  if(Math.abs(moveR)>MAX_DRIFT_R)return block('outside-original-price-tolerance');
  const stop=touch-direction*risk,takeProfit=touch+direction*target;
  if(!pos(stop)||!pos(takeProfit))return block('invalid-rebased-brackets');
  return {state:'paper-comparison',observedDelayMs:now-candidate.openedAt,moveR,
    paper:{entry:touch,stop,takeProfit},ordersSent:0};
}

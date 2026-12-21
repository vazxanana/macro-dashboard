// Fixed public market feed, no broker/account requests and no execution.
import {pathToFileURL} from 'node:url';
import {setTimeout as sleep} from 'node:timers/promises';
import {cloudMarketReader,readCloudBootstrap} from './obsidian-v3-cloud-shadow.mjs';
import {buildCompletedV3Book} from '../research/edge/obsidian-paper-v2/v3-causal-book.mjs';
import {evaluateClosedMarketShadow} from '../research/edge/obsidian-paper-v2/v3-combined-market-open.mjs';

const STEP=300, PAIR={xau:'XAU_USD',nas100:'NAS100_USD'};
const UNIT={xau:{tickSize:0.000001},nas100:{tickSize:0.000001}}; // diagnostics only
const row=x=>({time:Date.parse(x?.time)/1000,complete:x?.complete,volume:x?.volume,
  ...Object.fromEntries(Object.entries({o:'open',h:'high',l:'low',c:'close'}).map(([k,v])=>[v,Number(x?.mid?.[k])]))});
const positive=v=>Number.isFinite(v)&&v>0;
const valid=b=>b?.complete===true&&Number.isSafeInteger(b.time)&&b.time>0&&b.time%STEP===0&&
  Number.isSafeInteger(b.volume)&&b.volume>=0&&[b.open,b.high,b.low,b.close].every(positive)&&
  b.low<=Math.min(b.open,b.close)&&b.high>=Math.max(b.open,b.close);
const fields=['time','complete','open','high','low','close','volume'];
export function stitchCompleted(seed,feed,edge){
  if(!Array.isArray(seed)||!valid(seed.at(-1))||!Array.isArray(feed)||feed.length>20||seed.at(-1).time>edge||
     !Number.isSafeInteger(edge)||edge<=0||edge%STEP)return null;
  const tip=seed.at(-1).time;
  const arrived=feed.filter(b=>b?.complete===true&&Date.parse(b.time)/1000<=edge).map(row);
  if(arrived.some((b,i)=>!valid(b)||(i&&b.time<=arrived[i-1].time))||arrived.at(-1)?.time!==edge)return null;
  const prior=new Map(seed.slice(-20).map(b=>[b.time,b]));
  const known=arrived.filter(b=>b.time<=tip);
  if(known.at(-1)?.time!==tip||known.some(b=>!fields.every(k=>prior.get(b.time)?.[k]===b[k])))return null;
  const add=arrived.filter(b=>b.time>tip);
  if(add.some((b,i)=>b.time!==tip+(i+1)*STEP))return null;
  return [...seed,...add];
}

export async function forwardClosedShadow({seed,readContext,read=cloudMarketReader(),clock=Date.now,pause=sleep,
  report,count=2}={}){
  if(!Number.isInteger(count)||count<1||count>3||typeof report!=='function')throw Error('invalid proof arguments');
  const first=Math.floor(clock()/(STEP*1000))*STEP;
  let history=seed,ready=0,observed=0;
  for(let n=0;n<count;n++){
    const edge=first+n*STEP, close=(edge+STEP)*1000, deadline=close+30_000;
    const pairs=Object.entries(PAIR);
    let joined, observedAt;
    for(const offset of [4000,9000,16000,23000]){
      const schedule=close+offset;
      if(clock()>deadline)break;
      if(clock()<schedule)await pause(schedule-clock());
      try{
        const results=await Promise.all(pairs.map(async ([s,instrument])=>{
          const feed=await read(instrument,20);
          return [s,feed?.instrument===instrument&&feed?.granularity==='M5'
            ?stitchCompleted(history[s],feed.candles,edge):null];
        }));
        observedAt=clock();
        if(observedAt>=close&&observedAt<=deadline&&results.every(([,v])=>v)){
          joined=Object.fromEntries(results);break;
        }
      }catch{}
    }
    if(!joined){await report({edge,state:'blocked',reason:'paired-close-not-observed',ordersSent:0});continue;}
    observed++;
    history=joined;
    const prefix=Object.fromEntries(pairs.map(([s])=>[s,history[s].slice(0,-1)]));
    const book=buildCompletedV3Book({history:prefix,...readContext({through:edge})});
    if(book.state!=='completed-book'){
      await report({edge,state:'blocked',reason:book.reason,ordersSent:0});continue;
    }
    const frames=Object.fromEntries(pairs.map(([s,instrument])=>[s,{
      source:'OANDA',instrument,closed:prefix[s].slice(-3300),completed:history[s].at(-1),observedAt}]));
    // No broker quote: the shadow can count evaluations, never simulated fills.
    const result=evaluateClosedMarketShadow({...book,frames,contract:UNIT,edge,now:clock()});
    const evaluated=result.state==='no-signal'||['paper-book-not-flat','pending-limit-unsupported',
      'first-candle-touched-protection','invalid-or-stale-quote'].includes(result.reason);
    if(evaluated)ready++;
    await report({edge,state:result.state,reason:result.reason??null,publicationMs:observedAt-close,
      evaluated,ordersSent:0});
  }
  return {state:'complete',expected:count,observed,evaluated:ready,ordersSent:0};
}

if(process.argv[1]&&pathToFileURL(process.argv[1]).href===import.meta.url){
  const report=x=>console.log(JSON.stringify(x));
  try{
    const options=await readCloudBootstrap(process.argv[2]);
    const result=await forwardClosedShadow({...options,report});
    report(result);
    if(result.evaluated!==result.expected)process.exitCode=2;
  }catch{console.error('Closed-candle proof failed before evaluation');process.exitCode=2;}
}

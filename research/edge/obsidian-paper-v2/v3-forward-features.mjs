import {bigTrades} from '../../../council/edge-desks-2.mjs';
import {vote} from './intraday.mjs';
import {aggregate,features} from './oscillators.mjs';
import {snapshots} from './ema-review.mjs';
import {reading} from './vwap.mjs';
import {calculate} from './trend-volume.mjs';
import {forwardV3,V3_PAPER_REVISION} from './v3-policy.mjs';

const M5=300;
function closed(input,edge) {
  if(!Array.isArray(input))return null;
  const src=[];
  for(const b of input){
    if(!Number.isSafeInteger(b?.time)||b.time%M5!==0)return null;
    if(b.time+M5>edge||b.complete!==true)continue;
    const p=src.at(-1);
    if(p&&p.time>=b.time||![b.open,b.close,b.high,b.low,b.volume].every(Number.isFinite)||
        b.low<=0||b.high<Math.max(b.open,b.close)||b.low>Math.min(b.open,b.close)||b.volume<0)return null;
    src.push(b);
  }
  return src;
}

// Reuse the research calculations rather than reconstructing the entry filters in a broker adapter.
// This does not generate the upstream V3 opportunity book; pass only rows from that verified book.
export function forwardFeatures(group, candles, edge) {
  if(!Array.isArray(group)||!Number.isSafeInteger(edge)||group.some(x=>!x||!Number.isSafeInteger(x.t)||![1,-1].includes(x.direction)))return null;
  const facts=new Map(),readThrough={};
  for(const [market,key] of [['gold','xau'],['nasdaq','nas100']]){
    const bars=closed(candles?.[key],edge);
    if(!bars?.length)return null;
    readThrough[key]=bars.at(-1).time+M5;
    const src=bars.map(b=>[b.time,b.close,b.high,b.low,b.volume]), rows=group.filter(x=>x.market===market && x.t<=edge).sort((a,b)=>a.t-b.t);
    if(!rows.length)continue;
    const h1=snapshots(aggregate(src,60),rows.map(x=>x.t),60), m15=aggregate(src,15),m5=calculate(src,rows,5);
    const big=market==='nasdaq'?bigTrades({'5m':bars},{from:rows[0].t-3600,market:key}).map(x=>[x.t,x.side]).sort((a,b)=>a[0]-b[0]):[];
    let i=-1,j=-1;
    for(const x of rows){
      while(i+1<src.length&&src[i+1][0]+M5<=x.t)i++;
      while(j+1<m15.length&&m15[j+1][0]+900<=x.t)j++;
      const trend=h1.get(x.t), stat=i>=0&&m5.get(x),osc=j>=40?features(m15,j,x.direction):null;
      if(!trend||!stat||!osc)continue;
      const coherent=src[i][0]+M5===x.t&&trend.end<=x.t&&x.t-trend.end<3600&&x.t-(m15[j][0]+900)<900;
      facts.set(x,{readyThrough:coherent?x.t:null,ema:trend.sign*x.direction<0&&trend.age<(market==='nasdaq'?3:10),
        band:market==='nasdaq'&&osc.z20>=2&&osc.rsi>=15,big:market==='nasdaq'&&x.direction*vote(big,x.t,3600)<0,48:[reading(src,i,x.t,48,x.direction)],5:stat});
    }
  }
  return {facts,readThrough};
}

export function evaluateForwardV3(group, candles, context) {
  const {now,releaseRevision}=context||{};
  if(releaseRevision!==V3_PAPER_REVISION)return {state:'release-mismatch',intents:[]};
  if(!Number.isSafeInteger(now))return {state:'not-ready',intents:[]};
  const end=Math.floor(now/M5)*M5, features=forwardFeatures(group,candles,end);
  if(!features)return {state:'not-ready',intents:[]};
  return forwardV3(group,features.facts,{...context,readThrough:features.readThrough});
}

// Causal release overlays only. Pure with respect to the supplied, completed candle rows.
// Math mirrors the frozen 043c34464cc5 combined release (61d79b5a), not the earlier volume/ADX model.
import {aggregate,attach,features as osc} from './oscillators.mjs';
import {session,reading} from './vwap.mjs';
import {snapshots} from './ema-review.mjs';
import {calculate} from './trend-volume.mjs';
import {vote} from './intraday.mjs';
import {v3Reason} from './v3-policy.mjs';

export const COMBINED_REVISION='043c34464cc5';

function band(bars,rows,minutes,n=20,hourPeriod=50) {
  const map=new Map(), mids=[];
  let i=-1,upper,lower,mid,higher,trend=0,atr=0,f;
  for(const x of [...rows].sort((a,b)=>a.t-b.t)){
    while(i+1<bars.length && bars[i+1][0]+minutes*60<=x.t){
      const [,c,h,l]=bars[++i],p=i?bars[i-1][1]:c;
      const ema=(old,value)=>i?old+2/(n+1)*(value-old):value;
      upper=ema(upper,h);lower=ema(lower,l);mid=ema(mid,c);
      higher=i?higher+2/(hourPeriod+1)*(c-higher):c;
      mids.push(mid);
      atr+=(Math.max(h,p)-Math.min(l,p)-atr)/Math.min(i+1,14);
      if(i<50)continue;
      const old=trend;
      if(c>upper&&mid>mids[i-3])trend=1;
      else if(c<lower&&mid<mids[i-3])trend=-1;
      else if((trend===1&&c<lower)||(trend===-1&&c>upper))trend=0;
      f={c,h,l,trend,old,upper,lower,mid,atr,higher};
    }
    if(i<50||x.t-bars[i][0]>=minutes*120)continue;
    const {c,h,l,old,upper:u,lower:b}=f,s=x.direction;
    let path=0;
    for(let j=i-n+1;j<=i;j++)path+=Math.abs(bars[j][1]-bars[j-1][1]);
    const er=path?Math.abs(c-bars[i-n][1])/path:0;
    const pull=old===trend&&trend!==0&&(trend>0?l<=u&&c>u:h>=b&&c<b);
    const closePos=h>l?s*((c-l)/(h-l)-0.5):0;
    map.set(x,{er,trend:s*trend,pull:pull?s*trend:0,htf:s*Math.sign(c-higher),
      inside:c<=u&&c>=b,stretch:atr?s*(c-mid)/atr:0,closePos,
      failed:s>0?h>u&&c<u:l<b&&c>b});
  }
  return map;
}

function first(bars,t){
  let lo=0,hi=bars.length;
  while(lo<hi){
    const mid=(lo+hi)>>1;
    if(bars[mid][0]<t)lo=mid+1;else hi=mid;
  }
  return lo;
}
function levels(bars,t,side,key,minutes,lookback=6){
  const end=first(bars,t),last=bars[end-1];
  if(!last||last[0]+300!==t)return null;
  let a=session(t,key),b=a+minutes*60;
  if(minutes===0){
    b=a;
    for(let k=0;k<5;k++){
      a=session(b-1,key);
      if(first(bars,b)-first(bars,a)>=180)break;
      b=a;
    }
  }else if(t<=b||t-a>8*3600)return null;
  const left=first(bars,a),right=first(bars,b);
  if(right>=end || right-left<(minutes?minutes/5:180))return null;
  let hi=-Infinity,lo=Infinity;
  for(let i=left;i<right;i++){hi=Math.max(hi,bars[i][2]);lo=Math.min(lo,bars[i][3]);}
  if(hi<=lo)return null;
  const pos=p=>side*(p-(hi+lo)/2)/(hi-lo);
  const z=pos(last[1]), prior=pos(bars[end-2][1]);
  let swept=false,opposite=false;
  for(let j=Math.max(right,end-lookback);j<end;j++){
    swept ||= side>0?bars[j][2]>hi:bars[j][3]<lo;
    opposite ||= side>0?bars[j][3]<lo:bars[j][2]>hi;
  }
  return {z,prior,swept,opposite};
}

function flags(b,i,d,n,v,settings={}){
  const zone=b.slice(i-n,i);
  const [,c,h,l]=b[i],prior=b[i-1][1];
  const roof=Math.max(...zone.map(x=>x[2])),floor=Math.min(...zone.map(x=>x[3]));
  const f=osc(b,i,d);
  if(h<=l||roof<=floor)return [];
  const pos=d*((c-l)/(h-l)-.5);
  const a={
    fail:d===1?h>roof&&c<roof:l<floor&&c>floor,
    reclaim:d===1?l<floor&&c>floor:h>roof&&c<roof,
    breakout:d===1?c>roof:c<floor,
    inside:h<=b[i-1][2]&&l>=b[i-1][3],
    outside:h>b[i-1][2]&&l<b[i-1][3],
    weak:pos<((settings.tail??.25)-.5)&&d*(c-prior)<0
  };
  const filters={hot:f.k14>(settings.hot??30),cold:f.k14< -30,turn:f.turn14,bb:f.z20>1.5,
    mid:Math.abs(f.z20)<(settings.mid??.75),against:f.rsi<(settings.rsi??0),with:f.rsi>=0,far:v?.z>(settings.far??1.5),wrong:v?.z<(settings.wrong??0)};
  const out=[];
  for(const [k,yes] of Object.entries(a))if(yes){
    if(n!==12&&['inside','outside','weak'].includes(k))continue;
    for(const [name,ok] of Object.entries(filters))if(ok)out.push(k+'-'+n+'-'+name);
  }
  return out;
}

function mask(a,b,gold){
  if(gold)return b?.z>1?4:0;
  return (a?.opposite&&a.z> -0.5?1:0)|(b?.z>0.5&&b.prior<=0.5?2:0);
}

const CHECKS={
  gold:[[5,12,'fail-12-mid'],[60,12,'inside-12-far'],[5,12,'weak-12-wrong'],
    [15,7,'fail-7-mid',25],[60,20,'fail-20-hot',25]],
  nasdaq:[[15,12,'weak-12-against'],[60,6,'fail-6-turn'],[15,12,'weak-12-hot',25]],
};
const marketKeys=['gold','nasdaq'];
// Both raw and aggregated candle arrays are already ordered by timestamp.
function exactIndex(bars,t){
  let i=first(bars,t);
  if(bars[i]?.[0]!==t)return undefined;
  while(bars[i+1]?.[0]===t)i++; // retain the previous Map's last occurrence
  return i;
}
export function combinedFacts(group, feeds, bigForTime) {
  const result=new Map();
  for(const market of marketKeys){
    const src=feeds[market], rows=group.filter(x=>x.market===market);
    if(!rows.length)continue;
    const gold=market==='gold', frames={};
    for(const n of [5,15,60]){
      frames[n]=aggregate(src,n);
    }
    const frameAt=(n,t)=>{
      const span=n*60;
      return exactIndex(frames[n],Math.floor(t/span)*span-span);
    };
    const trend=snapshots(frames[60], rows.map(x=>x.t),60);
    const m5=calculate(src,rows,5);
    const individual=attach(frames[15],rows,15);
    const b15=gold?band(frames[15],rows,15,16):null;
    const b60=gold?band(frames[60],rows,60,20,70):null;
    for(const x of rows){
      const trendAt=trend.get(x.t), volume=m5.get(x), o=individual.get(x), i=exactIndex(src,x.t-300);
      const v=reading(src,i??-1,x.t,48,x.direction);
      const big=gold?[]:bigForTime(x.t);
      const framesReady=[5,15,60].every(n=>frameAt(n,x.t)>=50);
      const baseline={ema:trendAt.sign*x.direction<0&&trendAt.age<(gold?10:3),
        band:!gold&&o.z20>=2&&o.rsi>=15,big:!gold&&x.direction*vote(big??[],x.t,3600)<0,48:[v],5:volume};
      let extra=mask(levels(src,x.t,x.direction,'NY',15),levels(src,x.t,x.direction,'NY',30),gold)
        ?'ny-opening-range':null;
      if(gold&&b15.get(x)?.failed&&b60.get(x)?.htf<0)extra??='gold-band';
      for(const [n,lookback,k,hot] of CHECKS[market]){
        const b=frames[n],j=frameAt(n,x.t);
        if(j>=50&&flags(b,j,x.direction,lookback,v,hot?{hot}:{}).includes(k))extra??=k;
      }
      result.set(x,{baseline,extra,ready:i!=null && framesReady && trendAt.end<=x.t &&
        x.t-trendAt.end<3600 && !!volume && (gold?!!v:!!big && Number.isFinite(volume.rv))});
    }
  }
  return result;
}

export function combinedReason(row,state,facts) {
  return v3Reason(row,state,facts.baseline)||facts.extra||null;
}

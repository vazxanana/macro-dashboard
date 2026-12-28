// Research only. All prices and quantities below belong to this venue.
import {quant,levelResponse} from '../assets/aureum-twin.mjs';
export const contracts={xau:'XAUUSDT',xag:'XAGUSDT',nas100:'QQQUSDT'};

export function snapshot(trades,book,now){
  const end=Math.floor(now/60000)*60000, start=end-60000;
  if(!Array.isArray(trades)||!trades.length||trades[0].T>=start||
     trades.at(-1).T<end||trades.at(-1).T>now+2000||
     !Number.isSafeInteger(book?.T)||book.T<now-10000||book.T>now+2000)return null;
  let buy=0,sell=0;
  for(const [i,t] of trades.entries()){
    if(!Number.isSafeInteger(t.T)||!Number.isSafeInteger(t.a)||typeof t.m!=='boolean'||
      !Number.isFinite(+t.q)||!(+t.q>0)||i&&(t.a!==trades[i-1].a+1||t.T<trades[i-1].T))return null;
    if(t.T>=start&&t.T<end){
      if(t.m)sell+=+t.q;else buy+=+t.q;
    }
  }
  const bid=+book.bids?.[0]?.[0],ask=+book.asks?.[0]?.[0];
  if(!(bid>0&&ask>bid&&Number.isFinite(ask)&&buy+sell>0))return null;
  return {start,buy,sell,delta:buy-sell,bookTime:book.T,bid,ask};
}

// Rows are [UTC seconds, total base volume, taker buy volume, venue close].
export function pressure(index,time,side){
  const rows=Array.from({length:21},(_,i)=>index.get(time-60*(20-i)));
  if(rows.some(r=>!r||!r.slice(1,4).every(Number.isFinite)||!(r[1]>0&&r[2]>=0&&r[2]<=r[1]&&r[3]>0)))return null;
  const [,total,buy,close]=rows[20],delta=2*buy/total-1;
  const ratio=total/quant(rows.slice(0,20).map(r=>r[1]),.5);
  // Opposing aggressive volume failed to move even the proxy's close further.
  return {delta,ratio,stalled:side*delta<=-.2&&ratio>=1.5&&side*(close-rows[19][3])>=0};
}

export function study(bars,index,cut,cost=0){
  if(!Number.isFinite(cost)||cost<0)throw Error('Invalid cost');
  const groups={};
  for(let i=21;i+6<bars.length;i++){
    const t=bars[i].time;
    const r=levelResponse(bars.slice(i-21,i+1),t+60);
    if(r?.state!=='waiting'||bars.slice(i+1,i+7).some((b,j)=>b.time!==t+60*(j+1)||b.complete===false)||
       t<cut&&t+420>cut)continue;
    const p=pressure(index,t,r.side);
    // Allow one minute for data delivery. Five-minute hold, no overlapping positions.
    const move=r.side*(bars[i+6].close-bars[i+2].open)-cost;
    for(const name of ['all',!p?'missing':p.stalled?'stall':'other']){
      const key=(t<cut?'early ':'later ')+name;
      (groups[key]??=[]).push(move);
    }
    i+=5;
  }
  return Object.fromEntries(Object.entries(groups).map(([name,v])=>[name,[v.length,v.filter(x=>x>0).length,+(v.reduce((a,b)=>a+b,0)/v.length).toFixed(5)]]));
}

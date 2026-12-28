// Fixed, read-only proxy for the owner's private paper study.
const session = require('./_session');
const endpoint='https://fapi.binance.com/fapi/v1/klines?symbol=QQQUSDT&interval=1m&limit=65';
function summarize(data,time) {
  if(!Array.isArray(data)||!Number.isSafeInteger(time)||time%300!==240)return null;
  const bars=data.filter(r=>Array.isArray(r)&&r[0]<=time*1000).slice(-61);
  if(bars.length!==61)return null;
  const v=[],q=[];
  for(const [i,r] of bars.entries()){
    if(r[0]!==1000*(time+(i-60)*60)||r[6]!==r[0]+59999||
      !Number.isFinite(+r[4])||!(+r[4]>0)||!Number.isFinite(+r[5])||!(+r[5]>0)||
      r[9]==null||r[9]===''||!(+r[9]>=0&&+r[9]<=+r[5]))return null;
    v.push(+r[5]);q.push(2*(+r[9])-(+r[5]));
  }
  const median=a=>{a.sort((a,b)=>a-b);return (a[14]+a[15])/2;};
  const sum=a=>a.reduce((a,b)=>a+b,0);
  const recent=sum(v.slice(-30));
  const pressure=sum(q.slice(-30))/recent;
  const dir=Math.sign(pressure);
  if(Math.abs(pressure)<.18||dir*q[60]/v[60]>-.18||
     v[60]<1.25*median(v.slice(30,60))||recent<45*median(v.slice(1,31))||
     dir*(+bars[60][4]-bars[59][4])<0)return {time,dir:0};
  return {time,dir};
}
let cached;
async function handler(req,res){
  res.setHeader('Cache-Control','private, no-store');
  if(req.method!=='GET')return res.status(405).json({});
  if(!await session.isOwnerSession(req))return res.status(403).json({});
  const now=Math.floor(Date.now()/1000);
  const time=Math.floor(now/300)*300-60;
  const date=new Date(time*1000);
  if(now-time>=120||date.getUTCHours()>=20||[0,6].includes(date.getUTCDay()))return res.status(204).end();
  if(cached?.time===time)return res.status(200).json(cached);
  try{
    const r=await fetch(endpoint,{redirect:'error',signal:AbortSignal.timeout(6000)});
    const summary=r.ok?summarize(await r.json(),time):null;
    if(summary){cached=summary;return res.status(200).json(summary);}
  }catch{}
  return res.status(503).json({});
}
module.exports=handler;
module.exports.summarize=summarize;

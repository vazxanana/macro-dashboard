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
// Only these closed UTC windows can request a second venue. No user-supplied URLs.
const windows={
  75:['xag','XAGUSDT',60,-1],
  315:['xau','XAUUSDT',15,1],
  1035:['nas100','QQQUSDT',15,1]
};
function clockSummary(data,time){
  const rule=windows[(time%86400)/60+1];
  if(!rule||!Number.isSafeInteger(time)||!Array.isArray(data))return null;
  const [key,,n,style]=rule;
  const w=data.filter(r=>Array.isArray(r)&&r[0]<=time*1000).slice(-121);
  if(w.length!==121)return null;
  let v=0,prev=0,d=0;
  for(const [i,r] of w.entries()){
    if(r[0]!==1000*(time+(i-120)*60)||r[6]!==r[0]+59999||
       !(+r[5]>0)||!Number.isFinite(+r[5])||r[9]==null||r[9]===''||
       !(+r[9]>=0&&+r[9]<=+r[5]))return null;
    if(i>120-n){v+=+r[5];d+=2*(+r[9])-(+r[5]);}
    else if(i>120-2*n)prev+=+r[5];
  }
  const pass=key==='nas100'?Math.abs(d/v)>=.08:v>1.25*prev&&d!==0;
  return {time,key,side:pass?style*Math.sign(d):0};
}
const venueKeys={xau:'XAUUSDT',xag:'XAGUSDT',nas100:'QQQUSDT'};
const recentBooks=new Map(),requests=new Map();
function venueMetrics(data,depth,time,now,previous){
  const rows=Array.isArray(data)?data.filter(r=>Array.isArray(r)&&r[0]<=time*1000).slice(-61):[];
  if(rows.length!==61||rows.some((r,i)=>r[0]!==1000*(time+(i-60)*60)||r[6]!==r[0]+59999||
    !(+r[4]>0)||!Number.isFinite(+r[4])||!(+r[5]>0)||!Number.isFinite(+r[5])||
    r[9]==null||r[9]===''||!(+r[9]>=0&&+r[9]<=+r[5])))return null;
  const delta=rows.map(r=>2*r[9]-r[5]);
  const path=[0];
  for(const x of delta.slice(-15))path.push(path.at(-1)+x);
  const sum=xs=>xs.reduce((a,b)=>a+b,0);
  const ratios=[1,5,15].map(n=>sum(delta.slice(-n))/sum(rows.slice(-n).map(r=>+r[5])));
  const normal=rows.slice(-31,-1).map(r=>+r[5]).sort((a,b)=>a-b);
  const stalled=Math.abs(ratios[0])>=.2&&+rows[60][5]>=.75*(normal[14]+normal[15])&&
    (rows[60][4]-rows[59][4])*ratios[0]<=0;
  let imbalance=null,shift=null;
  const side=xs=>Array.isArray(xs)&&xs.length>=10&&xs.slice(0,10).every(r=>Array.isArray(r)&&+r[0]>0&&+r[1]>0&&Number.isFinite(+r[1]))?
    sum(xs.slice(0,10).map(r=>+r[1])):null;
  const bids=side(depth?.bids),asks=side(depth?.asks);
  if(bids&&asks&&Number.isSafeInteger(depth.T)&&depth.T<=now+2000&&now-depth.T<=10000&&+depth.bids[0][0]<+depth.asks[0][0]){
    imbalance=(bids-asks)/(bids+asks);
    if(previous?.time===time-60&&Number.isFinite(previous.imbalance))shift=imbalance-previous.imbalance;
  }
  return {time,path,ratios,stalled,imbalance,shift};
}
async function venueRead(key,now){
  if(typeof key!=='string'||!Object.hasOwn(venueKeys,key))return null;
  const time=Math.floor(now/60)*60-60;
  const last=recentBooks.get(key);
  if(last?.time===time)return last;
  if(requests.has(key))return requests.get(key);
  const get=async path=>{
    const res=await fetch('https://fapi.binance.com/fapi/v1/'+path+venueKeys[key],
      {signal:AbortSignal.timeout(5000),redirect:'error'});
    return res.ok?res.json():null;
  };
  const task=Promise.all([get('klines?interval=1m&limit=65&symbol='),get('depth?limit=20&symbol=').catch(()=>null)])
    .then(([bars,book])=>{
      const metrics=venueMetrics(bars,book,time,Date.now(),last);
      if(metrics)recentBooks.set(key,metrics);
      return metrics;
    }).finally(()=>requests.delete(key));
  requests.set(key,task);
  return task;
}

const cached={};
async function handler(req,res){
  res.setHeader('Cache-Control','private, no-store');
  if(req.method!=='GET')return res.status(405).json({});
  if(!await session.isOwnerSession(req))return res.status(403).json({});
  const now=Math.floor(Date.now()/1000);
  if(req.query?.study==='venue'){
    try{
      const data=await venueRead(req.query.market,now);
      if(data)return res.status(200).json(data);
    }catch{}
    return res.status(503).json({});
  }
  const time=Math.floor(now/300)*300-60;
  const date=new Date(time*1000);
  if(now-time>=120||date.getUTCHours()>=20||[0,6].includes(date.getUTCDay()))return res.status(204).end();
  const scheduled=req.query?.study==='clock';
  const rule=scheduled?windows[(time%86400)/60+1]:null;
  if(scheduled&&!rule)return res.status(204).end();
  const slot=scheduled?'clock':'regular';
  if(cached[slot]?.time===time)return res.status(200).json(cached[slot]);
  try{
    const url=rule?'https://fapi.binance.com/fapi/v1/klines?symbol='+rule[1]+'&interval=1m&limit=125':endpoint;
    const r=await fetch(url,{redirect:'error',signal:AbortSignal.timeout(6000)});
    const data=r.ok?await r.json():null;
    const summary=rule?clockSummary(data,time):summarize(data,time);
    if(summary&&rule?.[0]==='nas100')summary.dir=summarize(data,time)?.dir||0;
    if(summary){cached[slot]=summary;return res.status(200).json(summary);}
  }catch{}
  return res.status(503).json({});
}
module.exports=handler;
module.exports.summarize=summarize;

module.exports.clockSummary=clockSummary;

module.exports.venueMetrics=venueMetrics;

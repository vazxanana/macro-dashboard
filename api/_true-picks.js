// Owner-only paper signals for the four True Obsidian rules selected for X.
// No account, execution transport, order credentials or mutations to the replay.
'use strict';
const DAY=86400, START=Date.UTC(2027,0,1)/1000;
const dayKey=t=>new Date(t*1000).toISOString().slice(0,10);
const weekday=t=>new Date(t*1000).getUTCDay();
const business=t=>weekday(t)>0 && weekday(t)<6;
const clocks={};
function clock(day,minute,tz='America/New_York'){
  const fmt=clocks[tz] ||= new Intl.DateTimeFormat('en-GB',{timeZone:tz,hour:'2-digit',hourCycle:'h23'});
  return day+60*minute+(12-Number(fmt.format(new Date((day+43200)*1000))))*3600;
}
function smi(bars){
  let a,b,c,d,values=[];
  for(let i=13;i<bars.length;i++){
    const q=bars.slice(i-13,i+1), hi=Math.max(...q.map(x=>x.high)),lo=Math.min(...q.map(x=>x.low));
    const m=2*bars[i].close-hi-lo;
    a=((a??m)+m)/2;b=((b??(hi-lo))+hi-lo)/2;
    if(i<15)continue;
    c=((c??a)+a)/2;d=((d??b)+b)/2;values.push(c/Math.max(d,1e-10));
  }
  const v=values.at(-1);
  return Math.abs(v)>=.35 && v*(v-values.at(-3))<0 ? -Math.sign(v):0;
}
function adx(bars){
  let p=0,m=0,a;
  for(let i=1;i<bars.length;i++){
    const up=bars[i].high-bars[i-1].high,dn=bars[i-1].low-bars[i].low;
    p=(13*p+(up>0 && up>dn?up:0))/14;m=(13*m+(dn>0 && dn>up?dn:0))/14;
    if(i<13 || !p && !m)continue;
    const dx=100*Math.abs(p-m)/(p+m);a=((a??dx)*13+dx)/14;
  }
  return a;
}
function vol(bars,t){
  const slice=bars.filter(x=>x.time<t).slice(-12);
  return slice.length===12?slice.reduce((s,x)=>s+Math.log(x.high/x.low),0):NaN;
}
function fee(bars,day,minute,rate,tz){
  const now=vol(bars,clock(day,minute,tz)),past=[];
  for(let i=1;i<=32 && past.length<20;i++)if(business(day-i*DAY))past.push(vol(bars,clock(day-i*DAY,minute,tz)));
  const v=past.filter(Number.isFinite).sort((a,b)=>a-b),n=v.length;
  const med=n>=5?(v[Math.floor(n/2)]+v[Math.floor((n-1)/2)])/2:0;
  return rate*(1+(med>0 && Number.isFinite(now)?Math.min(4,Math.max(1,now/med)):1));
}
function breakout(map,start,n,offset,limit){
  const range=Array.from({length:n},(_,i)=>map.get(start+i*300));
  const signal=map.get(start+offset*300);
  if(!signal || range.some(b=>!b))return 0;
  const h=Math.max(...range.map(b=>b.high)),l=Math.min(...range.map(b=>b.low));
  const z=h>l?(2*signal.open-h-l)/(h-l):0;
  return Math.abs(z)>limit?Math.sign(z):0;
}
function btcSignal(bars){
  let base=0,quote=0,side=0,exit=96;
  for(let i=0;i<bars.length && i<94;i++){
    const b=bars[i];base+=b.volume;quote+=b.quote;
    const deviation=quote?b.close*base/quote-1:0;
    if(i===32 && Math.abs(deviation)>=.005)side=Math.sign(deviation);
    if(i>=36 && side && deviation*side<=0){exit=i+3;break;}
  }
  return {side,exit};
}
function signals(day,now,gold,nas,btc,hourly,short=false){
  const ny=m=>clock(day,m),uk=m=>clock(day,m,'Europe/London');
  const maps={xau:new Map(gold.map(b=>[b.time,b])),nas100:new Map(nas.map(b=>[b.time,b]))};
  const yesterday=day-(weekday(day)===1?3:1)*DAY;
  const ad=adx(hourly.filter(b=>b.time+3600<=clock(yesterday,960)));
  const scale=ad<15?.5:1;
  const rows=[];
  function trade(rule,market,t,end,side,size,charge){
    if(!side || now<t)return;
    const data=maps[market],entry=data.get(t)?.open;
    if(!entry)return;
    const exit=now>=end?data.get(end)?.open:null;
    const last=exit || [...data.values()].filter(b=>b.time>=t && b.time<=now).at(-1)?.close;
    const weight=size*scale*100, pct=weight*(side*(last/entry-1)-charge);
    const r={rule,market,t,side,entry,weight,id:'true-'+market+'-'+t+'-'+rule.split(' ')[0],sourceTrue:true,
      status:exit?'time':'open',exitType:'time',exit:exit||null,endT:exit?end:null,until:end,net:exit?pct:null,floatPct:exit?null:pct};
    rows.push(r);
  }
  trade('Gold SMI','xau',ny(220),ny(480),smi(gold.filter(b=>b.time<ny(210)).slice(-160)),1,fee(gold,day,215,.0003));
  const london=breakout(maps.xau,uk(480),12,12,.5);
  const a=maps.xau.get(uk(550))?.open,b=maps.xau.get(uk(710))?.open;
  const skip=london && a && b && 2.4*(london*(b/a-1)-fee(gold,day,545,.0002,'Europe/London'))>=.005;
  if(!skip)trade('New York reversal','xau',ny(605),ny(650),-breakout(maps.xau,ny(580),3,3,.4),1.2,fee(gold,day,600,.0002));
  const opening=breakout(maps.nas100,ny(570),12,15,2);
  trade('Opening breakout','nas100',ny(655),ny(short?725:960),opening,2,fee(nas,day,650,.0001));
  const signal=btcSignal(btc);
  trade('BTC VWAP','nas100',ny(655),ny(480+5*signal.exit),signal.side,opening?1:2,fee(nas,day,650,.00024));
  return rows;
}
function nearHoliday(day){
  for(const dt of [-DAY,0,DAY]){
    const date=new Date((day+dt)*1000),m=date.getUTCMonth()+1,d=date.getUTCDate(),w=date.getUTCDay();
    if(w===1 && (((m===1||m===2)&&d>=15&&d<=21)||(m===5&&d>=25)||(m===9&&d<=7)||(m===10&&d>=8&&d<=14)))return true;
    if(m===11 && w===4 && d>=22 && d<=28)return true;
    for(const [month,num] of [[1,1],[6,19],[7,4],[11,11],[12,25]]){
      const t=Date.UTC(date.getUTCFullYear(),month-1,num)/1000;
      if(t+(weekday(t)===6?-DAY:weekday(t)===0?DAY:0)===day+dt)return true;
    }
  }
  return false;
}
async function readSession(day,now,env,fetcher){
  const through=Math.min(now,day+DAY-1);
  const origin=env.OANDA_ENV==='live'?'https://api-fxtrade.oanda.com':'https://api-fxpractice.oanda.com';
  async function quote(symbol,timeframe,start,end){
    const args=new URLSearchParams({price:'M',granularity:timeframe,from:String(start),to:String(end)});
    const r=await fetcher(origin+'/v3/instruments/'+symbol+'/candles?'+args,{headers:{Authorization:'Bearer '+env.OANDA_TOKEN,'Accept-Datetime-Format':'UNIX'},signal:AbortSignal.timeout(12000)});
    if(!r.ok)throw Error('Candle feed unavailable');
    return (await r.json()).candles.filter(x=>x.mid).map(x=>({time:Math.floor(+x.time),open:+x.mid.o,high:+x.mid.h,low:+x.mid.l,close:+x.mid.c}));
  }
  const prices=async sym=>(await Promise.all([quote(sym,'M5',day-32*DAY,day-16*DAY),quote(sym,'M5',day-16*DAY,day),quote(sym,'M5',day,through)])).flat();
  const [gold,nas,hourly]=await Promise.all([prices('XAU_USD'),prices('NAS100_USD'),quote('XAU_USD','H1',day-32*DAY,day)]);
  const btc=[];
  let missing=false;
  if(through>=clock(day,655) && nas.some(b=>b.time===clock(day,655))){
    const start=clock(day,480);
    try {
      const r=await fetcher('https://data-api.binance.vision/api/v3/klines?symbol=BTCUSDT&interval=5m&startTime='+start*1000+'&endTime='+Math.min(through,clock(day,960))*1000+'&limit=96',{signal:AbortSignal.timeout(8000)});
      if(!r.ok)throw Error();
      for(const b of await r.json()){
        if(b[0]/1000!==start+btc.length*300)throw Error();
        if(b[6]<through*1000)btc.push({close:+b[4],volume:+b[5],quote:+b[7]});
      }
      if(btc.length<Math.min(94,Math.floor((through-start)/300)))throw Error();
    }catch{missing=true;btc.length=0;}
  }
  const rows=signals(day,through,gold,nas,btc,hourly,nearHoliday(day));
  return {rows,missing};
}
// Rebuild missed sessions on demand. Only settled paper snapshots are cached.
// The existing full-book pause applies through year end, then the four X picks
// start an independent monthly 9% pause and never alter V5's research archive.
async function track({db,env,fetcher,now=Math.floor(Date.now()/1000),session=readSession}){
  const at=new Date(now*1000).toISOString();
  if(now<START)return {at,records:[],paused:true,reason:'December target reached',resume:'2027-01-01'};
  if(!db)throw Error('Paper history unavailable');
  await db.prepare('CREATE TABLE IF NOT EXISTS obsidian_x_picks (day INTEGER PRIMARY KEY, doc TEXT NOT NULL)').run();
  const saved=(await db.prepare('SELECT day,doc FROM obsidian_x_picks ORDER BY day').all()).results||[];
  const known=new Map(saved.map(x=>[x.day,JSON.parse(x.doc)]));
  let month='',factor=1,paused=false,count=0,catchingUp=false,missing=false;
  const records=[];
  for(let day=START;day<=now;day+=DAY){
    const key=dayKey(day);
    if(key.slice(0,7)!==month){month=key.slice(0,7);factor=1;paused=false;}
    if(paused || !business(day) || now<clock(day,220))continue;
    let batch=known.get(day);
    if(!batch){
      if(count++>=4){catchingUp=true;break;}
      batch=await session(day,now,env,fetcher);
      if(day+DAY<=now && !batch.missing && !batch.rows.some(r=>r.status==='open')){
        await db.prepare('INSERT OR IGNORE INTO obsidian_x_picks (day,doc) VALUES (?,?)').bind(day,JSON.stringify(batch)).run();
      }
    }
    records.push(...batch.rows);
    if(batch.missing || (day+DAY<=now && batch.rows.some(r=>r.status==='open'))){missing=true;break;}
    factor*=1+batch.rows.reduce((sum,r)=>sum+(r.net||0),0)/100;
    paused=factor>=1.09;
  }
  return {at,records,paused,catchingUp,missing};
}
module.exports={track,signals,clock,nearHoliday};

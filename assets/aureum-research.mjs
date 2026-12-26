// All timestamps are UTC seconds. Analysis excludes unfinished bars.
export const mean = xs => xs.length ? xs.reduce((a,b)=>a+b,0)/xs.length : null
export const sd = xs => {
  const m=mean(xs)
  return xs.length>1?Math.sqrt(xs.reduce((s,x)=>s+(x-m)**2,0)/(xs.length-1)):null
}
export function groups(rows,key,value){
  const buckets=new Map()
  for(const row of rows){
    const k=key(row),v=value(row)
    if(!Number.isFinite(v))continue
    if(!buckets.has(k))buckets.set(k,[])
    buckets.get(k).push(v)
  }
  return [...buckets].map(([name,x])=>({name,n:x.length,avg:mean(x),positive:x.filter(v=>v>0).length/x.length*100,total:x.reduce((a,b)=>a+b,0)}))
}
export function bars(input,step,now=Date.now()/1000){
  if(!Array.isArray(input))return []
  const seen=new Map()
  for(const b of input){
    if(!b||![b.time,b.open,b.high,b.low,b.close].every(Number.isFinite)||b.time<=0||b.time+step>now||
       b.low<=0||b.low>Math.min(b.open,b.close)||b.high<Math.max(b.open,b.close))continue
    seen.set(b.time,b)
  }
  return [...seen.values()].sort((a,b)=>a.time-b.time)
}
export function aligned(a,b){
  const index=new Map(b.map(c=>[c.time,c.close]))
  return a.filter(c=>index.has(c.time)).map(c=>({time:c.time,x:c.close,y:index.get(c.time)}))
}
export function corr(a,b,step=3600){
  const z=aligned(a,b),x=[],y=[]
  for(let i=1;i<z.length;i++){
    if(z[i].time-z[i-1].time!==step)continue
    x.push(Math.log(z[i].x/z[i-1].x))
    y.push(Math.log(z[i].y/z[i-1].y))
  }
  const mx=mean(x),my=mean(y),den=sd(x)*sd(y)*(x.length-1)
  return {n:x.length,r:x.length>=20&&den?Math.max(-1,Math.min(1,x.reduce((v,k,i)=>v+(k-mx)*(y[i]-my),0)/den)):null}
}
export function measure(c){
  if(c.length<51)return null
  const last=c.at(-1),prev=c.at(-2)
  const change=(a,b)=>(a/b-1)*100
  const returns=c.slice(-51).slice(1).map((b,i)=>change(b.close,c.at(i-51).close))
  const ref=returns.slice(0,-1),vol=sd(ref)
  const z=vol?(returns.at(-1)-mean(ref))/vol:null
  const delta=returns.slice(-14),gain=delta.reduce((v,n)=>v+Math.max(0,n),0),loss=delta.reduce((v,n)=>v-Math.min(0,n),0)
  const avg=n=>mean(c.slice(-n).map(b=>b.close))
  const spread=change(avg(12),avg(48))
  const regime=Math.abs(spread)<=vol?'Range':spread>0?'Uptrend':'Downtrend'
  return {last,change:change(last.close,prev.close),vol,z,regime,rsi:gain+loss?gain*100/(gain+loss):50,
    gap:change(last.open,prev.close),body:Math.abs(last.close-last.open),upper:last.high-Math.max(last.open,last.close),lower:Math.min(last.open,last.close)-last.low}
}
export function season(c,kind){
  const label=b=>new Date(b.time*1000).toISOString()
  return groups(c,b=>kind==='month'?label(b).slice(5,7):kind==='weekday'?['Sun','Mon','Tue','Wed','Thu','Fri','Sat'][new Date(b.time*1000).getUTCDay()]:
    kind==='session'?['00–07','08–15','16–23'][Math.floor(+label(b).slice(11,13)/8)]:label(b).slice(11,13),
    b=>(b.close/b.open-1)*100).sort((a,b)=>b.avg-a.avg)
}
export function similar(c,len=12){
  const returns=c.map(b=>Math.log(b.close/b.open))
  const latest=returns.slice(-len)
  const candidates=[]
  for(let i=0;i+len+3<=returns.length-len;i++){
    const dist=Math.sqrt(mean(latest.map((n,k)=>(n-returns[i+k])**2)))
    const end=i+len-1
    candidates.push({time:c[end].time,dist:dist*100,after:(c[end+3].close/c[end].close-1)*100})
  }
  return candidates.sort((a,b)=>a.dist-b.dist).slice(0,5)
}
export function drawdowns(trades,risk){
  let equity=100,peak=100,dd=0,streak=0,longest=0,recovery=0,under=0
  const path=[100]
  for(const t of trades){
    equity=Math.max(0,equity*(1+t.r*risk/100))
    peak=Math.max(equity,peak)
    dd=Math.max(dd,(1-equity/peak)*100)
    under=equity<peak?under+1:0
    recovery=Math.max(recovery,under)
    streak=t.r<0?streak+1:0
    longest=Math.max(longest,streak)
    path.push(equity)
  }
  return {net:equity-100,dd,longest,recovery,path}
}
export function simulate(ts,risk,seed=127){
  if(!ts.length)return null
  const next=()=>((seed=Math.imul(1664525,seed)+1013904223>>>0)/4294967296)
  const sims=Array.from({length:500},()=>drawdowns(Array.from({length:100},()=>ts[Math.floor(next()*ts.length)]),risk))
  const net=sims.map(x=>x.net).sort((a,b)=>a-b)
  return {q05:net[24],q50:net[249],q95:net[474],ruin:sims.filter(x=>x.dd>=50).length/5,breach:sims.filter(x=>x.dd>=10).length/5}
}
export function recovery(loss){
  return loss>=0&&loss<100?100*loss/(100-loss):null
}
export function parseLedger(text){
  const rows=text.trim().split(/\r?\n/)
  if(rows.length>5001)throw Error('Limit the import to 5,000 closed trades.')
  if(rows.shift()?.trim().toLowerCase()!=='utc,symbol,strategy,r,minutes,rule')throw Error('Use the six column headings shown below.')
  return rows.map((row,i)=>{
    const [utc,symbol,strategy,r,minutes,rule,...rest]=row.split(',').map(x=>x.trim())
    const time=Date.parse(utc)
    if(rest.length||!/^\d{4}-\d\d-\d\dT\d\d:\d\dZ$/.test(utc)||!Number.isFinite(time)||new Date(time).toISOString().slice(0,16)!==utc.slice(0,16)||
      !/^[a-z0-9.\/_-]{1,16}$/i.test(symbol)||!/^[\w .-]{1,40}$/.test(strategy)||!r||!Number.isFinite(+r)||Math.abs(+r)>100||
      !minutes||!Number.isFinite(+minutes)||+minutes<0||!['yes','no'].includes(rule))throw Error('Check CSV row '+(i+2)+'. Use UTC, numeric R and minutes, then yes or no.')
    return {utc,time,symbol,strategy,r:+r,minutes:+minutes,rule}
  }).sort((a,b)=>a.time-b.time)
}
// Cross at the close, enter next open. Stops take precedence inside ambiguous bars.
// Splits are flat at each boundary. Warm-up includes preceding candles only.
export function replay(c,p,from=0,to=c.length){
  const {fast,slow,stop,target,fee,side,window,be}=p
  if(![fast,slow,stop,target,fee,be].every(Number.isFinite)||fast>=slow||fast<2||slow<3||stop<=0||target<=0||fee<0||be<0)throw Error('Check the two EMA periods and positive risk inputs.')
  let f,s,trade=null,signal=0,atr=[]
  const result=[]
  for(let i=0;i<to;i++){
    const b=c[i],prev=c[i-1]?.close??b.open,hour=new Date(b.time*1000).getUTCHours()
    if(i>=from&&signal&&!trade&&(window==='all'||Math.floor(hour/8)===Number(window))&&(!side||side===signal)){
      const distance=mean(atr)*stop
      if(distance>0)trade={direction:signal,entry:b.open,start:b.time,distance,sl:b.open-signal*distance,tp:b.open+signal*distance*target}
    }
    if(trade){
      const {direction:d,entry,distance,sl,tp,start}=trade
      const hitSL=d===1?b.low<=sl:b.high>=sl,hitTP=d===1?b.high>=tp:b.low<=tp
      if(hitSL||hitTP||i===to-1){
        const exit=hitSL?(d*(b.open-sl)<0?b.open:sl):hitTP?tp:b.close
        const r=((exit-entry)*d-entry*fee/10000)/distance
        result.push({start,time:b.time,entry,exit,d,r,reason:hitSL?'Stop':hitTP?'Target':'End'})
        trade=null
      }else if(be&&(d===1?b.high-entry:entry-b.low)>=be*distance)trade.sl=entry
    }
    const prior=f-s
    f=i?f+(b.close-f)*2/(fast+1):b.close
    s=i?s+(b.close-s)*2/(slow+1):b.close
    atr.push(Math.max(b.high-b.low,Math.abs(prev-b.high),Math.abs(prev-b.low)))
    if(atr.length>14)atr.shift()
    signal=i+1>=Math.max(14,slow)?prior<=0&&f>s?1:prior>=0&&f<s?-1:0:0
  }
  return result
}
export function walk(c,p){
  const splits=[.5,.625,.75,.875,1].map(x=>Math.floor(x*c.length))
  return splits.slice(1).map((end,i)=>{
    const start=splits[i]
    const pick=[1,2,3,4,5,6,7,8].map(target=>{
      const trades=replay(c,{...p,target},0,start)
      return {target,trades,score:drawdowns(trades,p.risk).net}
    }).filter(x=>x.trades.length>=5).sort((a,b)=>b.score-a.score)[0]
    return {start,end,target:pick?.target,rows:pick?replay(c,{...p,target:pick.target},start,end):[]}
  })
}


// Index each trade at its actual position in the observed sequence.
export function performance(ts,risk){
 const {path}=drawdowns(ts,risk)
 const stats=new Map(),months=new Map(),days=new Map()
 let peak=100,run=0
 for(const [i,t] of ts.entries()){
  const d=t.utc.slice(0,10),m=d.slice(0,7),before=path[i],after=path[i+1]
  peak=Math.max(peak,after)
  const day=days.get(d)||{date:d,n:0,ok:0,dd:0,initial:before}
  day.n++
  day.ok+=Number(t.rule==='yes')
  day.dd=Math.max(day.dd,100*(1-after/peak))
  day.net=day.initial?100*(after/day.initial-1):null
  days.set(d,day)
  const month=months.get(m)||{date:m,n:0,initial:before}
  month.n++
  month.net=month.initial?100*(after/month.initial-1):null
  months.set(m,month)
  const s=stats.get(t.strategy)||{name:t.strategy,contribution:0,rows:[]}
  s.contribution+=after-before
  s.rows.push(t)
  stats.set(t.strategy,s)
  run+=after-before
 }
 const ranks=[...stats.values()].map(s=>{
   const a=drawdowns(s.rows,risk),rs=s.rows.map(t=>t.r),n=s.rows.length
   const gain=rs.reduce((v,r)=>v+Math.max(0,r),0),loss=rs.reduce((v,r)=>v-Math.min(0,r),0)
   return {name:s.name,n,dd:a.dd,net:a.net,contribution:s.contribution,pf:loss?gain/loss:null,
    recent:n>=20?mean(rs.slice(-10))-mean(rs.slice(-20,-10)):null}
 }).sort((a,b)=>b.contribution-a.contribution)
 return {ranks,days:[...days.values()],months:[...months.values()],run}
}
export function evaluation(ts,{risk,daily,total,target,count}){
 const {path}=drawdowns(ts,risk)
 let date='',base=100,n=0,complete=null
 for(const [i,t] of ts.entries()){
  if(date!==t.utc.slice(0,10)){date=t.utc.slice(0,10);base=path[i];n=0}
  n++
  const balance=path[i+1]
  const reason=balance<=100-total?'Total loss limit':balance<=base*(1-daily/100)?'Daily loss limit':n>count?'Trade count exceeded':balance>=100+target?'Target reached':''
  if(reason){complete={date,reason,trade:i+1,balance};break}
 }
 return complete
}
export function openings(c,hour){
 const days=new Map()
 for(const b of c){
  const u=new Date(b.time*1000).toISOString()
  const k=u.slice(0,10)
  if(!days.has(k))days.set(k,[])
  days.get(k).push(b)
 }
 const rows=[]
 for(const [date,b] of days){
  const start=b.findIndex(x=>new Date(x.time*1000).getUTCHours()===hour&&x.time%3600===0)
  if(start<0||start+4>=b.length||b[start+4].time-b[start].time!==14400)continue
  const first=b[start],after=b.slice(start+1,start+5)
  rows.push({date,range:100*(first.high-first.low)/first.open,above:after.some(x=>x.high>first.high),below:after.some(x=>x.low<first.low),move:100*(after.at(-1).close/first.close-1)})
 }
 return rows
}

export function surprise(actual,forecast){
 const read=x=>String(x??'').trim().replace(/,/g,'').match(/^([+-]?(?:\d+(?:\.\d+)?|\.\d+))\s*(%|K|M|B|T)?$/i)
 const a=read(actual),f=read(forecast)
 if(!a||!f||a[2]?.toUpperCase()!==f[2]?.toUpperCase())return null
 return {value:Number(a[1])-Number(f[1]),unit:a[2]==='%'?'pp':a[2]||''}
}
// Require all intervening minute bars. Never substitute a later price for a missing window.
export function eventMoves(history,at){
 const m=new Map(history.map(b=>[b.time,b.close]))
 const base=m.get(at-60),out={}
 let contiguous=Number.isFinite(base)
 for(let i=1;i<=60;i++){
   const close=m.get(at+(i-1)*60)
   contiguous=contiguous&&Number.isFinite(close)
   if([1,5,15,30,60].includes(i))out[i]=contiguous?100*(close/base-1):null
 }
 return out
}
export function fxStrength(data,period=24){
 const pairs=Object.entries(data).filter(([sym,c])=>/^(eurusd|gbpusd|usdjpy|audusd|usdcad)$/.test(sym)&&c.length>period)
 if(pairs.length<2)return []
 const maps=pairs.map(([,rows])=>new Map(rows.map(b=>[b.time,b.close])))
 const times=[...maps[0].keys()].filter(t=>maps.every(m=>m.has(t)))
 const start=times.at(-period-1),end=times.at(-1)
 if(start==null)return []
 const base=pairs.map(([k],i)=>({name:k.replace('usd','').toUpperCase(),v:(k.startsWith('usd')?-1:1)*100*Math.log(maps[i].get(end)/maps[i].get(start))}))
 base.push({name:'USD',v:0})
 const centre=mean(base.map(x=>x.v))
 return base.map(x=>({...x,v:x.v-centre,start,end})).sort((a,b)=>b.v-a.v)
}

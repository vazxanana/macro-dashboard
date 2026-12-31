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
export function simulate(ts,risk,seed=127,threshold=50){
  if(!ts.length)return null
  const next=()=>((seed=Math.imul(1664525,seed)+1013904223>>>0)/4294967296)
  const sims=Array.from({length:500},()=>drawdowns(Array.from({length:100},()=>ts[Math.floor(next()*ts.length)]),risk))
  const net=sims.map(x=>x.net).sort((a,b)=>a-b)
  return {q05:net[24],q50:net[249],q95:net[474],ruin:sims.filter(x=>x.dd>=threshold).length/5,breach:sims.filter(x=>x.dd>=10).length/5}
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

export function reviewLedger(text){
 const rows=text.trim().split(/\r?\n/)
 const basic='utc,symbol,strategy,r,minutes,rule'
 if(rows[0]?.trim().toLowerCase()===basic)return parseLedger(text)
 if(rows.shift()?.trim().toLowerCase()!==basic+',mood,confidence,mae,mfe,entrydelay')throw Error('Use the basic or extended headings shown.')
 if(rows.length>5000)throw Error('Limit the import to 5,000 trades.')
 return rows.map((line,i)=>{
  const a=line.split(',').map(v=>v.trim())
  const [mood,confidence,mae,mfe,entrydelay]=a.slice(6)
  if(a.length!==11||!/^[a-z -]{1,28}$/i.test(mood)||[confidence,mae,mfe,entrydelay].some(s=>!s||!Number.isFinite(+s)||+s<0)||+confidence>100)throw Error('Check mood, confidence, excursions and delay in row '+(i+2))
  const t=parseLedger(basic+'\n'+a.slice(0,6).join(','))[0]
  return {...t,mood:mood.toLowerCase(),confidence:+confidence,mae:+mae,mfe:+mfe,entrydelay:+entrydelay}
 }).sort((a,b)=>a.time-b.time)
}
export function recoveryPeriods(rows,risk){
 const path=drawdowns(rows,risk).path,periods=[]
 let top=100,episode=null
 for(const [i,t] of rows.entries()){
  const v=path[i+1]
  if(v>=top){
   if(episode){episode.end=t.utc;episode.n=i-episode.i+1;periods.push(episode);episode=null}
   top=v
  }else{
   if(!episode)episode={i,start:t.utc,low:t.utc,max:0}
   const dd=100*(1-v/top)
   if(dd>episode.max){episode.max=dd;episode.low=t.utc}
  }
 }
 if(episode)periods.push({...episode,n:rows.length-episode.i})
 return periods
}
export function limits(rows,{risk,daily,cap,cooldown,stop}){
 const path=drawdowns(rows,risk).path
 const warnings=[]
 let day='',opens=0,dayStart=100,next=0,hit=false,peak=100,maxed=false
 for(const [i,t] of rows.entries()){
  const date=t.utc.slice(0,10),v=path[i+1]
  if(date!==day){day=date;opens=0;dayStart=path[i];hit=false}
  opens++
  const reason=[]
  const dd=100*(1-v/peak)
  if(!hit&&v<=dayStart*(1-daily/100)){reason.push('Daily loss');hit=true}
  if(!maxed&&dd>=stop-1e-9){reason.push('Drawdown limit');maxed=true}
  if(v>=peak){peak=v;maxed=false}
  if(opens>cap)reason.push('Excess trades')
  const entered=t.time-t.minutes*60000
  if(next&&entered>=next&&entered<next+cooldown*60000)reason.push('Inside cooldown')
  if(t.r<0)next=t.time
  if(reason.length)warnings.push({i,reason,dd,utc:t.utc,symbol:t.symbol})
 }
 return warnings
}
export function behaviour(rows,risk){
 const planned=rows.filter(t=>t.rule==='yes')
 const result=drawdowns(rows,risk)
 const off=rows.filter(t=>t.rule==='no')
 const byDay=new Map()
 const tagged=rows.map((t,i)=>{
   const key=t.utc.slice(0,10)
   const order=(byDay.get(key)||0)+1
   byDay.set(key,order)
   const elapsed=i?(t.time-rows[i-1].time)/60000-t.minutes:-1
   const fast=i>0&&rows[i-1].r<0&&elapsed>=0&&elapsed<=15&&t.rule==='no'
   return {...t,order,fast}
 })
 const labelled=rows.filter(t=>t.mood)
 const wins=labelled.filter(t=>t.r>0)
 const calibration=labelled.length?mean(labelled.map(t=>t.confidence))-100*wins.length/labelled.length:null
 return {planned,off,tagged,calibration,fast:tagged.filter(t=>t.fast),mirrored:drawdowns(planned,risk),
  difference:drawdowns(planned,risk).net-result.net,offR:off.reduce((v,t)=>v+t.r,0)}
}
export function stability(c,p){
 const mid=Math.floor(c.length/2)
 const stops=[.8,1,1.2].map(m=>m*p.stop)
 return stops.flatMap(stop=>[-1,0,1].map(delta=>{
  const target=Math.max(.5,p.target+delta)
  const rows=replay(c,{...p,stop,target},0,mid)
  return {target,stop,n:rows.length,...drawdowns(rows,p.risk)}
 }))
}

export const fundsHeader='utc,account,broker,id,currency,fx,type,amount,commission,swap,balance'
export function statement(text,base){
 const lines=text.trim().split(/\r?\n/)
 if(!/^[A-Z]{3}$/.test(base)||lines.shift()?.trim()!==fundsHeader||!lines.length||lines.length>5000)throw Error('Use the exact headings and 1–5,000 records with a three-letter reporting currency.')
 const seen=new Set(),accounts=new Map(),brokers=new Map(),entries=[],path=[0]
 let trading=0,capital=0,inflow=0,outflow=0,commission=0,swap=0
 for(const [i,line] of lines.entries()){
  const a=line.split(',').map(s=>s.trim())
  const [utc,account,broker,id,currency,rate,type,amt,fee,carry,close]=a
  const fail=t=>{throw Error('Line '+(i+2)+' · '+t)}
  if(a.length!==11||![account,broker,id].every(s=>/^[a-zA-Z0-9][\w .-]{0,39}$/.test(s))||!/^[A-Z]{3}$/.test(currency))fail('Use alphanumeric aliases and a three-letter currency.')
  if(!/^\d{4}-\d\d-\d\dT\d\d:\d\dZ$/.test(utc)||!Number.isFinite(Date.parse(utc))||new Date(utc).toISOString().slice(0,16)!==utc.slice(0,16)||i&&utc<entries.at(-1).utc)fail('Use chronological UTC timestamps.')
  if(![rate,amt,fee,carry,close].every(x=>/^[+-]?(?:\d+\.?\d*|\.\d+)$/.test(x)&&Math.abs(+x)<=1e12)||+rate<=0||currency===base&&+rate!==1||+fee<0)fail('Check numeric fields. FX must be positive and 1 for the reporting currency.')
  if(!['opening','deposit','withdrawal','trade'].includes(type)||type!=='trade'&&(+fee||+carry||+amt<0))fail('Enter positive funding amounts, zero funding costs and signed gross trade P&L.')
  const ref=account+'#'+id
  if(seen.has(ref))fail('Duplicate transaction ID for '+account)
  seen.add(ref)
  const acct=accounts.get(account)||{account,broker,currency,close:0,net:0,mismatch:0}
  if(acct.broker!==broker||acct.currency!==currency)fail('An alias cannot change broker or currency.')
  if(accounts.has(account)===(type==='opening'))fail('Start each account with exactly one opening row.')
  const trade=type==='trade',value=type==='withdrawal'?-Number(amt):Number(amt),net=value-fee+Number(carry)
  const diff=Number(close)-(acct.close+net),converted=net*rate
  if(Math.abs(diff)>.005)acct.mismatch++
  Object.assign(acct,{utc,close:+close,fx:+rate})
  accounts.set(account,acct)
  const br=brokers.get(broker)||{broker,n:0,gross:0,fees:0,swap:0,net:0}
  if(trade){
    trading+=converted;acct.net+=converted
    br.n++;br.gross+=value*rate;br.fees+=fee*rate;br.swap+=carry*rate;br.net+=converted
    commission+=fee*rate;swap+=carry*rate
  }else{
    capital+=converted
    if(type==='withdrawal')outflow-=converted
    if(type==='deposit')inflow+=converted
  }
  brokers.set(broker,br)
  path.push(trading)
  entries.push({utc,account,broker,id,currency,type,value,fee:+fee,carry:+carry,rate:+rate,close:+close,diff,converted})
 }
 const totals=[...accounts.values()]
 const balance=totals.reduce((n,a)=>n+a.close*a.fx,0)
 return {accounts:totals,brokers:[...brokers.values()],balance,entries,path,trading,capital,inflow,outflow,commission,swap,base}
}
export function recordsCSV(report){
 const fields=['utc','account','broker','id','currency','type','value','fee','carry','rate','close','diff','converted']
 return [fields.slice(0,-1).join(',')+',converted_'+report.base,...report.entries.map(row=>fields.map(key=>row[key]).join(','))].join('\r\n')
}

// Descriptive relationship only. Fit prior matched closes and reserve the latest pair.
export function goldModel(cache){
 const yields=new Map((cache?.fred?.DFII10||[]).filter(r=>Array.isArray(r)&&Number.isFinite(r[1])))
 const pairs=new Map()
 for(const row of cache?.daily?.days?.xau||[]){
  if(!Array.isArray(row)||!Number.isFinite(row[0])||row[0]<=0||row[0]>=1e11||!Number.isFinite(row[4])||row[4]<=0)continue
  const date=new Date(row[0]*1000).toISOString().slice(0,10)
  if(yields.has(date))pairs.set(date,{date,gold:row[4],real:yields.get(date)})
 }
 const both=[...pairs.values()].sort((a,b)=>a.date.localeCompare(b.date)).slice(-121)
 if(both.length<31)return null
 const current=both.pop(),past=both.at(-1)
 const x=mean(both.map(r=>r.real)),y=mean(both.map(r=>r.gold))
 const variance=both.reduce((s,r)=>s+(r.real-x)**2,0)
 if(variance<1e-10)return null
 const beta=both.reduce((s,r)=>s+(r.real-x)*(r.gold-y),0)/variance
 const fitted=y+(current.real-x)*beta
 const residual=sd(both.map(r=>r.gold-y-beta*(r.real-x)))
 return {current,past,n:both.length,from:both[0].date,beta,fitted,difference:current.gold-fitted,residual,change:100*(current.gold/past.gold-1),bp:100*(current.real-past.real)}
}

// Candidate selection sees training bars only. Each strategy may have one position at a time.
export function compareRules(c,p){
 const mid=Math.floor(c.length/2),train=c.slice(0,mid)
 const options=[],seen=new Set()
 for(const fast of new Set([p.fast,6,12,24]))for(const slow of new Set([p.slow,20,48,90]))for(const target of new Set([p.target,1,2,3,4])){
   if(fast>=slow)continue
   const params={...p,fast,slow,target}
   const runs=replay(train,params)
   const sig=runs.map(t=>[t.start,t.d,t.time,t.r.toFixed(6)].join(':')).join('|')
   if(seen.has(sig))continue
   seen.add(sig)
   const stats=drawdowns(runs,p.risk)
   const score=stats.net-Math.max(0,stats.dd)
   options.push({params,n:runs.length,score,net:stats.net,dd:stats.dd})
 }
 const valid=options.filter(t=>t.n>=5).sort((a,b)=>b.score-a.score)
 const contender=valid.find(x=>x!==options[0])
 const chosen=[options[0],contender].filter(Boolean)
 const evaluated=chosen.map(x=>{
  const rows=replay(c,x.params,mid)
  return {...x,rows,test:drawdowns(rows,p.risk),long:rows.filter(t=>t.d===1).length}
 })
 const compare=contender?similarity(evaluated[0].rows,evaluated[1].rows):null
 return {evaluated,unique:options.length,valid:valid.length,compare,mid}
}
export function similarity(a,b){
 const keys=t=>t.map(x=>x.start+'/'+x.d)
 const x=new Set(keys(a)),y=new Set(keys(b))
 const shared=[...x].filter(k=>y.has(k)).length
 const union=new Set([...x,...y]).size
 return union?shared/union*100:null
}
// Mix two independent sleeves, with separate capital and no rebalancing.
export function allocation(a,b,risk){
 const stream=(a,b)=>{
   const events=[...a.map(t=>({...t,i:0})),...b.map(t=>({...t,i:1}))].sort((a,b)=>a.time-b.time)
   const series=new Map(),v=[1,1]
   for(const e of events){v[e.i]*=Math.max(0,1+e.r*risk/100);series.set(e.time,[...v])}
   return [...series.values()]
 }
 const xs=stream(a,b)
 if(!a.length||!b.length)return []
 return Array.from({length:11},(_,i)=>{
  const share=i/10
  let peak=1,dd=0,value=1
  for(const [x,y] of xs){
   value=share*x+(1-share)*y
   peak=Math.max(peak,value)
   dd=Math.max(dd,100*(1-value/peak))
  }
  return {share:100*share,dd,net:(value-1)*100}
 })
}
export function portfolios(c,p,set){
 if(set.evaluated.length!==2)return null
 const train=set.evaluated.map(x=>replay(c,x.params,0,set.mid))
 const before=allocation(train[0],train[1],p.risk)
 const after=allocation(set.evaluated[0].rows,set.evaluated[1].rows,p.risk)
 const selected=before.reduce((best,x,i)=>x.net-x.dd>before[best].net-before[best].dd?i:best,0)
 return {before,after,selected}
}

export const executionHeader='utc,symbol,side,units,quote_to_usd,bid,ask,fill,stop,latency_ms,available_units'
export function auditFills(text){
 const lines=text.trim().split(/\r?\n/)
 if(lines.shift()?.trim()!==executionHeader||!lines.length||lines.length>500)throw Error('Use the exact headings and 1–500 rows.')
 return lines.map((line,i)=>{
  const parts=line.split(',').map(s=>s.trim())
  const [utc,symbol,side]=parts
  const nums=parts.slice(3).map(x=>x===''?NaN:Number(x))
  const [units,fx,bid,ask,fill,stop,latency,depth]=nums
  const sign=side==='buy'?1:-1
  if(parts.length!==11||!/^\d{4}-\d\d-\d\dT\d\d:\d\dZ$/.test(utc)||!Number.isFinite(Date.parse(utc))||new Date(utc).toISOString().slice(0,16)!==utc.slice(0,16)||!/^[a-zA-Z0-9]{2,12}$/.test(symbol)||!['buy','sell'].includes(side)||nums.some(x=>!Number.isFinite(x)||x<0||x>1e12)||Math.min(units,fx,bid,fill,stop)<=0||ask<bid||(fill-stop)*sign<=0)throw Error('Check row '+(i+2)+' including time, symbol, prices and stop direction.')
  const ref=sign>0?ask:bid,notional=units*fill*fx
  return {utc,symbol:symbol.toLowerCase(),side,sign,units,fx,bid,ask,ref,fill,stop,latency,depth,
   spread:(ask-bid)*20000/(ask+bid),slippage:sign*(fill/ref-1)*10000,slipCash:(fill-ref)*sign*units*fx,
   notional:sign*notional,risk:Math.abs(fill-stop)*units*fx,unfilled:Math.max(0,units-depth)}
 })
}
export function portfolioRisk(rows,equity){
 const symbols=new Map(),currencies=new Map()
 const add=(obj,k,v)=>obj.set(k,(obj.get(k)||0)+v)
 let risk=0,gross=0
 for(const t of rows){
  const r=symbols.get(t.symbol)||{k:t.symbol,risk:0,net:0,gross:0}
  r.net+=t.notional;r.gross+=Math.abs(t.notional);r.risk+=t.risk
  symbols.set(t.symbol,r)
  if(/^(?:eur|gbp|usd|cad|aud|jpy|nzd|chf){2}$/.test(t.symbol)){
   add(currencies,t.symbol.slice(0,3),t.notional)
   add(currencies,t.symbol.slice(3),-t.notional)
  }
  risk+=t.risk;gross+=Math.abs(t.notional)
 }
 return {symbols:[...symbols.values()],currencies:[...currencies.entries()],risk,gross,usage:risk/equity*100}
}
export function dependencies(records){
 const byDay=new Map()
 for(const t of records){
  const d=t.utc.slice(0,10)
  if(!byDay.has(d))byDay.set(d,new Map())
  const day=byDay.get(d)
  day.set(t.strategy,(day.get(t.strategy)||0)+t.r)
 }
 const strategies=[...new Set(records.map(t=>t.strategy))].slice(0,20)
 const pairs=[]
 for(let i=0;i<strategies.length;i++)for(const b of strategies.slice(i+1)){
  const a=strategies[i],days=[...byDay.values()].filter(d=>d.has(a)&&d.has(b))
  if(!days.length)continue
  const x=days.map(d=>d.get(a)),y=days.map(d=>d.get(b)),mx=mean(x),my=mean(y)
  const den=sd(x)*sd(y)*(days.length-1)
  const correlation=den&&days.length>=10?x.reduce((s,v,j)=>s+(v-mx)*(y[j]-my),0)/den:null
  pairs.push({a,b,n:days.length,correlation,bothLost:days.filter(d=>d.get(a)<0&&d.get(b)<0).length})
 }
 return pairs
}

export function breed(c,p){
 const split=Math.floor(c.length*.6),seen=new Set(),pool=[],log=[]
 function add(params){
   if(params.fast>=params.slow||params.fast<2)return
   const id=[params.fast,params.slow,params.stop,params.target,params.be].join('/')
   if(seen.has(id))return
   seen.add(id)
   const rows=replay(c,params,0,split)
   if(rows.length<5)return
   const stats=drawdowns(rows,p.risk)
   pool.push({params,n:rows.length,score:stats.net-stats.dd})
 }
 for(const fast of [p.fast,4,9,20])for(const slow of [p.slow,21,50,90])for(const target of [p.target,1,3])add({...p,fast,slow,target})
 for(let g=0;g<3;g++){
  const parents=pool.sort((a,b)=>b.score-a.score).slice(0,4)
  if(parents.length<2)break
  for(const a of parents)for(const b of parents){
   if(a===b)continue
   add({...a.params,slow:b.params.slow,target:b.params.target,stop:[1,1.5,2][g]})
   add({...a.params,fast:Math.max(2,a.params.fast+[1,-2,3][g]),target:b.params.target,be:[1,0,1.5][g]})
  }
  pool.sort((a,b)=>b.score-a.score)
  log.push({tried:seen.size,...pool[0]})
 }
 const winner=log.at(-1)
 if(!winner)return {log,split}
 const test=replay(c,winner.params,split)
 return {log,split,test,stats:drawdowns(test,p.risk),stress:drawdowns(replay(c,{...winner.params,fee:winner.params.fee*2},split),p.risk)}
}

export function forwardResult(trial,bars,step,now){
 const start=trial.start
 const future=bars.filter(x=>x.time>=start&&x.time+step<=now)
 if(future.length<100)return {count:future.length}
 const sample=future.slice(0,100)
 if(sample[0].time!==start||sample.some((x,i)=>i&&x.time!==sample[i-1].time+step))return {gap:true}
 const {p,history}=trial
 const bridge=bars.filter(b=>b.time>history.at(-1).time&&b.time<start)
 if(bridge.length!==1||bridge[0].time!==start-step||history.at(-1).time!==start-2*step)return {gap:true}
 const rows=replay(history.concat(bridge,sample),p,history.length+1)
 return {count:100,end:sample.at(-1).time+step,rows,stats:drawdowns(rows,p.risk)}
}

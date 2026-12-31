import test from 'node:test'
import assert from 'node:assert/strict'
import {bars,corr,measure,recovery,simulate,drawdowns,replay,walk,season,similar,parseLedger} from '../assets/aureum-research.mjs'
const rows=Array.from({length:500},(_,i)=>{
 const open=100+Math.sin(i/4),close=100+Math.sin((i+1)/4)
 return {time:1700000000+3600*i,open,close,high:Math.max(open,close)+.25,low:Math.min(open,close)-.25}
})
const settings={fast:3,slow:8,window:'all',side:0,stop:1,target:2,be:0,risk:1,fee:0}
test('closed candles, validation, duplicate times and no future observations',()=>{
 assert.deepEqual(bars([...rows,null,{...rows[0],low:-2},rows[0]],3600,rows[2].time),rows.slice(0,2))
 assert.equal(measure(rows.slice(0,49)),null)
 assert.equal(measure(rows).last,rows.at(-1))
 assert.equal(season(rows,'hour').length,24)
 assert.ok(similar(rows).every(x=>x.time<=rows.at(-16).time))
})
test('correlation uses aligned consecutive returns',()=>{
 assert.ok(corr(rows,rows).r>.999)
 assert.equal(corr(rows,rows.slice(0,19)).r,null)
 assert.equal(corr(rows,rows.filter((_,i)=>i%2)).n,0)
})
test('replay uses next open, stops first, costs and bounded folds',()=>{
 const trades=replay(rows,settings)
 assert.ok(trades.length>10)
 const i=rows.findIndex(x=>x.time===trades[0].start)
 const xs=rows.slice(0,i+1)
 xs[i]={...xs[i],high:200,low:1}
 assert.equal(replay(xs,settings)[0].reason,'Stop')
 assert.ok(replay(xs,{...settings,fee:2})[0].r < -1)
 assert.equal(replay(xs,settings)[0].entry,rows[i].open)
 const folds=walk(rows,settings)
 assert.equal(folds.length,4)
 assert.ok(folds.every(f=>f.rows.length&&f.rows.every(t=>t.start>=rows[f.start].time&&t.time<=rows[f.end-1].time)))
 assert.deepEqual(folds[0],walk(rows.map((b,j)=>j>=313?{...b,close:30}:b),settings)[0])
})
test('closed drawdowns, bootstraps, recovery and ledger parsing',()=>{
 const t=parseLedger('utc,symbol,strategy,r,minutes,rule\n2026-01-01T02:00Z,xau,A,-1,10,no\n2026-01-01T01:00Z,xau,B,-1,20,yes')
 assert.equal(t[0].strategy,'B')
 assert.throws(()=>parseLedger('utc,symbol,strategy,r,minutes,rule\n2026-02-30T00:00Z,xau,A,2,5,yes'))
 assert.equal(drawdowns(t,10).longest,2)
 assert.ok(Math.abs(drawdowns(t,10).dd-19)<1e-8)
 assert.equal(simulate(t,1).ruin,100)
 assert.equal(recovery(20),25)
 assert.equal(recovery(100),null)
})
import {performance,evaluation,openings} from '../assets/aureum-research.mjs'
test('evaluation stops at first breach and attribution matches compounded return',()=>{
 const t=parseLedger('utc,symbol,strategy,r,minutes,rule\n2026-01-01T15:00Z,Gold,A,1,45,yes\n2026-01-01T16:00Z,Silver,B,-2,60,no\n2026-02-01T16:00Z,Silver,B,3,60,no')
 const p=performance(t,1)
 assert.ok(Math.abs(p.ranks.reduce((x,y)=>x+y.contribution,0)-drawdowns(t,1).net)<1e-8)
 assert.equal(p.days[0].ok,1)
 assert.equal(p.months.length,2)
 assert.ok(Math.abs(p.months[1].net-3)<1e-6)
 assert.equal(evaluation(t,{risk:1,daily:1,total:10,count:5,target:8}).reason,'Daily loss limit')
 assert.equal(evaluation(t,{risk:1,daily:5,total:10,count:1,target:8}).trade,2)
})
test('opening range rejects incomplete windows',()=>{
 const t=rows.slice(0,5).map((b,i)=>({...b,time:Date.UTC(2026,0,2,14+i)/1000}))
 assert.equal(openings(t,14).length,1)
 assert.equal(openings(t.slice(0,4),14).length,0)
})
import {fxStrength,surprise,eventMoves} from '../assets/aureum-research.mjs'
test('macro surprises require consistent units and actual observations',()=>{
 assert.equal(surprise('','0.1%'),null)
 assert.equal(surprise('1M','500K'),null)
 assert.deepEqual(surprise('3%','2.5%'),{value:.5,unit:'pp'})
})
test('event reactions require a continuous minute sample including prior close',()=>{
 const t=rows.slice(0,61).map((b,i)=>({...b,time:60*i}))
 assert.ok(Number.isFinite(eventMoves(t,60)[60]))
 const gap=eventMoves(t.filter((_,i)=>i!==5),60)
 assert.equal(gap[15],null)
 assert.ok(Number.isFinite(gap[1]))
 assert.equal(eventMoves(t.slice(1),60)[1],null)
})
test('currency baskets use inverse quote direction and a common timestamp',()=>{
 const data=rows.map((r,i)=>({...r,close:100+i}))
 const fx=fxStrength({eurusd:data,usdjpy:data.slice(1,-1)})
 assert.deepEqual(fx.map(x=>x.name),['EUR','USD','JPY'])
 assert.equal(fx[0].end,data.at(-2).time)
 assert.equal(fx[0].v,-fx.at(-1).v)
})
import {reviewLedger,limits,recoveryPeriods,behaviour,stability} from '../assets/aureum-research.mjs'
test('historical limits, day rollover and return to prior high',()=>{
 const trades=reviewLedger('utc,symbol,strategy,r,minutes,rule\n2026-01-01T15:00Z,Gold,A,-1,45,yes\n2026-01-01T15:20Z,Silver,B,-2,10,no\n2026-01-02T16:00Z,Silver,B,4,60,yes')
 assert.equal(behaviour(trades,1).fast.length,1)
 const events=limits(trades,{risk:1,daily:1,stop:2,cap:1,cooldown:15})
 assert.deepEqual(events.map(e=>e.reason),[['Daily loss'],['Drawdown limit','Excess trades','Inside cooldown']])
 assert.equal(recoveryPeriods(trades,1)[0].end,trades[2].utc)
 assert.equal(recoveryPeriods(trades.slice(0,2),1)[0].end,undefined)
 assert.equal(stability(rows,settings).length,9)
})
test('self-report parsing validates limits, confidence and sign',()=>{
 const head='utc,symbol,strategy,r,minutes,rule,mood,confidence,mae,mfe,entrydelay\n2026-01-01T15:00Z,Gold,A,-1,45,yes,calm,'
 assert.throws(()=>reviewLedger(head+'101,1,1,0'))
 assert.throws(()=>reviewLedger(head+'90,-1,1,0'))
 assert.equal(behaviour(reviewLedger(head+'60,1,1,0'),1).calibration,60)
})
import {fundsHeader,statement,recordsCSV} from '../assets/aureum-research.mjs'
test('paper records isolate trading from withdrawals, flag mismatches and reject duplicate identifiers',()=>{
 const open=fundsHeader+'\n2026-01-01T15:00Z,A,Test,1,GBP,1.3,opening,100,0,0,100'
 const trade='\n2026-01-01T16:00Z,A,Test,2,GBP,1.2,trade,20,5,-1,114'
 const withdraw='\n2026-01-01T16:00Z,A,Test,3,GBP,1.2,withdrawal,10,0,0,105'
 const r=statement(open+trade+withdraw,'USD')
 assert.equal(r.outflow,12)
 assert.equal(r.trading,16.8)
 assert.equal(r.accounts[0].mismatch,1)
 assert.equal(recordsCSV(r).split('\n').length,4)
 assert.throws(()=>statement(open+trade+trade,'USD'),/Duplicate/)
 assert.throws(()=>statement(open.replace('Test','=x'),'USD'))
 assert.throws(()=>statement(open,'GBP'))
})
import {compareRules,portfolios,allocation,similarity,goldModel} from '../assets/aureum-research.mjs'
test('selection ignores second-half prices and allocations respect separate sleeves',()=>{
 const x=compareRules(rows,settings)
 const y=compareRules(rows.map((t,i)=>i<250?t:{...t,open:85,high:90,low:80,close:88}),settings)
 assert.equal(x.evaluated.length,2)
 assert.deepEqual(x.evaluated.map(t=>t.params),y.evaluated.map(t=>t.params))
 const p=portfolios(rows,settings,x)
 assert.equal(p.before.length,11)
 assert.equal(p.selected,portfolios(rows,settings,y).selected)
 const samples=allocation([{time:1,r:1}],[{time:1,r:-1}],1)
 assert.equal(samples[5].dd,0)
 assert.equal(samples[5].net,0)
 assert.equal(similarity([{start:1,d:1}],[{start:1,d:-1}]),0)
})
test('gold model rejects a constant independent series',()=>{
 const days=Array.from({length:35},(_,i)=>1700000000+86400*i)
 assert.equal(goldModel({fred:{DFII10:days.map(t=>[new Date(t*1000).toISOString().slice(0,10),2])},daily:{days:{xau:days.map(t=>[t,0,0,0,100])}}}),null)
})
import {executionHeader,auditFills,portfolioRisk,dependencies} from '../assets/aureum-research.mjs'
test('paper fill direction, executable price, signed legs and risk',()=>{
 const csv=executionHeader+'\n2026-01-01T10:00Z,eurusd,sell,10000,1,1.20,1.21,1.19,1.22,50,3000'
 const rows=auditFills(csv)
 assert.equal(rows[0].unfilled,7000)
 assert.ok(Math.abs(rows[0].slipCash-100)<1e-8)
 const b=portfolioRisk(rows,10000)
 assert.ok(Math.abs(b.usage-3)<1e-8)
 assert.deepEqual(b.currencies,[['eur',-11900],['usd',11900]])
 assert.throws(()=>auditFills(csv.replace('1.22','1.18')))
})
test('strategy dependency only counts overlapping days',()=>{
 const rows=Array.from({length:12},(_,i)=>['A','B'].map((strategy,k)=>({utc:'2026-01-'+String(i+1).padStart(2,'0'),strategy,r:(i-5)*(k?-1:1)}))).flat()
 const [x]=dependencies(rows.slice(1))
 assert.equal(x.n,11)
 assert.equal(x.bothLost,0)
 assert.ok(x.correlation<-.9999)
})

import {breed,forwardResult} from '../assets/aureum-research.mjs'
test('evolution never selects with later sample prices',()=>{
 const a=breed(rows,settings)
 assert.equal(a.log.length,3)
 const b=breed(rows.map((x,i)=>i<a.split?x:{...x,high:x.high+30}),settings)
 assert.deepEqual(a.log,b.log)
 assert.ok(a.log.every(r=>r.n>=5))
})
test('forward rules release exactly 100 complete consecutive bars and refuse gaps',()=>{
 const trial={p:settings,history:rows.slice(0,199),start:rows[200].time}
 const at=i=>rows[i].time
 assert.deepEqual(forwardResult(trial,rows,3600,at(299)),{count:99})
 const result=forwardResult(trial,rows,3600,at(300))
 assert.deepEqual(result.rows,replay(rows,settings,200,300))
 assert.deepEqual(result,forwardResult(trial,rows,3600,at(400)))
 assert.deepEqual(forwardResult(trial,rows.filter((_,i)=>i!==205),3600,at(400)),{gap:true})
})

'use strict'
const accounts=require('./_accounts.js')
const DAY=86400000
const visits='CREATE TABLE IF NOT EXISTS desk_visits(day INTEGER,region TEXT,hits INTEGER NOT NULL,PRIMARY KEY(day,region))'
const stages='CREATE TABLE IF NOT EXISTS desk_funnel(id INTEGER PRIMARY KEY AUTOINCREMENT,day INTEGER NOT NULL,stage INTEGER NOT NULL)'
const day=now=>Math.floor(now/DAY)
async function visit(db,country,now=Date.now()){
 if(!db)return
 try{
  // Namespace country codes to avoid treating old AS, AF, NA and SA totals as countries.
  const region=typeof country==='string'&&/^[A-Z]{2}$/.test(country)&&country!=='XX'?'country:'+country:'unknown'
  await db.prepare(visits).run()
  await db.prepare('INSERT INTO desk_visits VALUES(?,?,1) ON CONFLICT(day,region) DO UPDATE SET hits=hits+1').bind(day(now),region).run()
  await db.prepare('DELETE FROM desk_visits WHERE day<?').bind(day(now)-29).run()
 }catch{} // Never block a page load.
}
async function stage(db,record,value,now){
 if(!db||!record||!Number.isFinite(record.at)||day(record.at)<day(now)-29)return
 try{
  await db.prepare(stages).run()
  if(value===1){
   const row=await db.prepare('INSERT INTO desk_funnel(day,stage) VALUES(?,1) RETURNING id').bind(day(record.at)).first()
   record.cohortRow=row.id
  }else if(Number.isSafeInteger(record.cohortRow)&&[2,3].includes(value)){
   await db.prepare('UPDATE desk_funnel SET stage=? WHERE id=? AND day=? AND stage<?').bind(value,record.cohortRow,day(record.at),value).run()
  }
  await db.prepare('DELETE FROM desk_funnel WHERE day<?').bind(day(now)-29).run()
 }catch{} // Account actions take priority over optional reporting.
}
async function report(db,deps,now=Date.now()){
 const since=day(now)-29,until=day(now)
 const data={now,since:since*DAY,visits:null,funnel:null,members:null,billing:null}
 await Promise.allSettled([
  (async()=>{
   await db.prepare(visits).run()
   await db.prepare('DELETE FROM desk_visits WHERE day<?').bind(since).run()
   const rows=(await db.prepare('SELECT region,sum(hits) AS hits FROM desk_visits WHERE day BETWEEN ? AND ? GROUP BY region ORDER BY hits DESC').bind(since,until).all()).results
   data.visits={total:rows.reduce((a,r)=>a+r.hits,0),regions:rows.filter(r=>r.region.startsWith('country:')&&r.hits>=10).map(r=>({region:r.region.slice(8),hits:r.hits}))}
  })(),
  (async()=>{
   await db.prepare(stages).run()
   await db.prepare('DELETE FROM desk_funnel WHERE day<?').bind(since).run()
   data.funnel=await db.prepare('SELECT count(*) AS requests,count(CASE WHEN stage>=2 THEN 1 END) AS verified,count(CASE WHEN stage=3 THEN 1 END) AS approved FROM desk_funnel WHERE day BETWEEN ? AND ?').bind(since,until).first()
  })(),
  (async()=>{
   const list=Object.values(await accounts.userList(deps)).filter(u=>u&&!u.disabled)
   data.members={viewers:list.filter(u=>u.role==='viewer').length,reviewers:list.filter(u=>u.role==='reviewer').length}
  })()
 ])
 return data
}
function countEntry(request,path,status){
 const h=request.headers
 return request.method==='GET'&&['/market-structure.html','/index.html','/'].includes(path)
  &&h.get('sec-fetch-dest')==='document'&&!h.get('purpose')&&!h.get('sec-purpose')
  &&h.get('dnt')!=='1'&&h.get('sec-gpc')!=='1'&&[200,304].includes(status)
}
// No account, location or visit history is stored with these short-lived tab tokens.
async function presence(db,tab,leaving=false,now=Date.now()){
 await db.prepare('CREATE TABLE IF NOT EXISTS desk_online(tab TEXT PRIMARY KEY,seen INTEGER NOT NULL)').run()
 await db.prepare('DELETE FROM desk_online WHERE seen<=?').bind(now-90000).run()
 if(!tab)return (await db.prepare('SELECT count(*) AS active FROM desk_online WHERE seen>?').bind(now-90000).first()).active
 if(leaving)await db.prepare('DELETE FROM desk_online WHERE tab=?').bind(tab).run()
 else await db.prepare('INSERT INTO desk_online VALUES(?,?) ON CONFLICT(tab) DO UPDATE SET seen=max(seen,excluded.seen)').bind(tab,now).run()
}
module.exports={visit,stage,report,countEntry,presence}

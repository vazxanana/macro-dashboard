'use strict'
const session=require('./_session.js')
const topics=['feedback','survey','cancellation','sentiment','benchmark']
const symbols=['xau','xag','nas100','spx500','eurusd','btc']
const schema=`CREATE TABLE IF NOT EXISTS suite_response (
 member TEXT NOT NULL, topic TEXT NOT NULL, market TEXT NOT NULL,
 score REAL NOT NULL, note TEXT NOT NULL, changed INTEGER NOT NULL,
 PRIMARY KEY(member,topic,market))`
const day=86400000
async function handle(req,res,deps={}){
 res.setHeader('Cache-Control','private, no-store')
 const fail=(status,error)=>res.status(status).json({error})
 try{
  if(!['GET','POST'].includes(req.method))return fail(405,'Unsupported method')
  if(req.method==='POST'&&!(deps.sameOrigin||session.sameOrigin)(req))return fail(403,'Request rejected')
  const env=deps.env||process.env
  const user=await (deps.who||((r)=>session.fromRequest(r,env,session.defaultDeps(env))))(req)
  if(!user?.u||!['viewer','reviewer','owner'].includes(user.role))return fail(403,'Sign in as a member')
  const db=deps.db
  if(db&&!(await require('./suite-ops.js').policy(db)).community)return fail(503,'Paused for maintenance.')
  if(!db)return fail(503,'Response storage unavailable')
  const now=Date.now()
  let b
  if(req.method==='POST'){
   try{b=typeof req.body==='string'?JSON.parse(req.body):req.body}catch{return fail(400,'Invalid input')}
   if(!b||!topics.includes(b.topic)||!['save','remove'].includes(b.action))return fail(400,'Choose a response')
   const group=['sentiment','benchmark'].includes(b.topic)
   if(group?!symbols.includes(b.market):b.market!=='')return fail(400,'Check market')
   if(b.action==='save'){
    if(b.consent!==true||typeof b.note!=='string'||b.note.length>600||!Number.isFinite(b.score))return fail(400,'Check consent and response')
    if(group&&b.note!==''||!group&&!b.note.trim())return fail(400,'Check message')
    if(b.topic==='sentiment'&&![-1,0,1].includes(b.score)||b.topic==='benchmark'&&Math.abs(b.score)>100||b.topic==='survey'&&![1,2,3,4,5].includes(b.score)||['feedback','cancellation'].includes(b.topic)&&b.score!==0)return fail(400,'Check value')
   }
  }
  await db.prepare(schema).run()
  if(b){
   const key=[user.u,b.topic,b.market]
   if(b.action==='remove')await db.prepare('DELETE FROM suite_response WHERE member=? AND topic=? AND market=?').bind(...key).run()
   else await db.prepare(`INSERT INTO suite_response VALUES (?,?,?,?,?,?) ON CONFLICT(member,topic,market) DO UPDATE SET score=excluded.score,note=excluded.note,changed=excluded.changed`).bind(...key,b.score,b.note.trim(),now).run()
  }
  const query=async(sql,...args)=>(await db.prepare(sql).bind(...args).all()).results
  const mine=await query('SELECT topic,market,score,note,changed FROM suite_response WHERE member=? ORDER BY changed DESC',user.u)
  const groups=await query(`SELECT market,topic,count(*) AS n,round(avg(score),3) AS average,
   sum(CASE WHEN score>0 THEN 1 ELSE 0 END) AS positive,sum(CASE WHEN score<0 THEN 1 ELSE 0 END) AS negative
   FROM suite_response WHERE (topic='sentiment' AND changed>=?) OR (topic='benchmark' AND changed>=?)
   GROUP BY market,topic HAVING count(*)>=5`,now-day,now-7*day)
  const inbox=user.role==='owner'?await query(`SELECT topic,score,note,changed FROM suite_response WHERE topic IN ('feedback','survey','cancellation') AND changed>=? ORDER BY changed DESC LIMIT 100`,now-90*day):undefined
  return res.status(200).json({mine,groups,inbox})
 }catch{return fail(503,'Responses unavailable. Refresh to check the latest saved state.')}
}
module.exports=(req,res)=>handle(req,res)
module.exports.handle=handle

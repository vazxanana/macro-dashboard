'use strict'
const session=require('./_session.js')
const schema=`CREATE TABLE IF NOT EXISTS suite_events(
 id INTEGER PRIMARY KEY AUTOINCREMENT, who TEXT NOT NULL, kind TEXT NOT NULL, stamp INTEGER NOT NULL, detail TEXT NOT NULL)`
async function recordLogin(db,acct,method,stamp){
 if(!db||!acct?.u||!['viewer','owner','reviewer'].includes(acct.role))return
 try{
  await db.prepare(schema).run()
  const access={role:acct.role}
  for(const [k,v] of Object.entries(acct.perms||{}))if(/^[a-zA-Z0-9_-]{1,48}$/.test(k)&&(typeof v==='boolean'||['read','write','no','yes'].includes(v)))access[k]=v
  await db.prepare("INSERT INTO suite_events(who,kind,stamp,detail) VALUES(?,'login',?,?)").bind(acct.u,stamp,JSON.stringify({method,access})).run()
  await db.prepare("DELETE FROM suite_events WHERE who=? AND kind='login' AND id NOT IN (SELECT id FROM suite_events WHERE who=? AND kind='login' ORDER BY id DESC LIMIT 30)").bind(acct.u,acct.u).run()
 }catch{/* A reporting failure must never block a successful sign-in. */}
}
async function policy(db){
 await db.prepare(schema).run()
 const r=await db.prepare("SELECT id,detail FROM suite_events WHERE kind='policy' ORDER BY id DESC LIMIT 1").first()
 return r?{...JSON.parse(r.detail),version:r.id}:{version:0,circles:true,community:true,notice:''}
}
async function handle(req,res,d={}){
 res.setHeader('Cache-Control','private, no-store')
 const fail=(status,error)=>res.status(status).json({error})
 try{
  if(!['GET','POST'].includes(req.method))return fail(405,'Unsupported method')
  if(req.method==='POST'&&!(d.sameOrigin||session.sameOrigin)(req))return fail(403,'Request rejected')
  if(req.query?.pulse==='1'){
   const h=req.headers||{}
   if(req.method!=='POST'||!h.origin||h['sec-fetch-site']!=='same-origin'||h.dnt==='1'||h['sec-gpc']==='1')return fail(403,'Request rejected')
   const b=req.body
   if(typeof b?.tab!=='string'||!/^[a-f0-9]{32}$/.test(b.tab)||typeof b.leave!=='boolean')return fail(400,'Invalid tab')
   const guard=require('./_guard.js')
   if(guard.hit('desk-pulse',guard.ipOf(req),240,60000))return fail(429,'Too many updates')
   await require('./_desk-analytics.js').presence(d.db,b.tab,b.leave)
   return res.status(200).json({ok:true})
  }
  const env=d.env||process.env
  const acct=await (d.who||((r)=>session.fromRequest(r,env,session.defaultDeps(env))))(req)
  if(!acct?.u||!['owner','viewer','reviewer'].includes(acct.role))return fail(403,'Sign in as a member')
  const db=d.db,owner=acct.role==='owner'
  if(!db)return fail(503,'Activity unavailable')
  if(req.query?.online==='1'){
   if(!owner||req.method!=='GET')return fail(403,'Owner only')
   return res.status(200).json({active:await require('./_desk-analytics.js').presence(db)})
  }
  if(req.query?.analytics==='1'){
   if(!owner||req.method!=='GET')return fail(403,'Owner only')
   return res.status(200).json(await require('./_desk-analytics.js').report(db,d.deps||session.defaultDeps(env)))
  }
  let rules=await policy(db)
  if(req.method==='POST'){
   if(!owner)return fail(403,'Owner only')
   let b
   try{b=typeof req.body==='string'?JSON.parse(req.body):req.body}catch{return fail(400,'Invalid input')}
   if(!b||typeof b.circles!=='boolean'||typeof b.community!=='boolean'||typeof b.notice!=='string'||b.notice.length>240||!Number.isSafeInteger(b.version))return fail(400,'Check controls')
   const detail=JSON.stringify({circles:b.circles,community:b.community,notice:b.notice.trim()})
   const result=await db.prepare(`INSERT INTO suite_events(who,kind,stamp,detail) SELECT ?,'policy',?,? WHERE ?=(SELECT COALESCE(max(id),0) FROM suite_events WHERE kind='policy')`).bind(acct.u,Date.now(),detail,b.version).run()
   if(!result.meta.changes)return fail(409,'Settings changed. Refresh first.')
   rules=await policy(db)
  }
  const logins=(await db.prepare("SELECT id,stamp,detail FROM suite_events WHERE kind='login' AND who=? ORDER BY id DESC LIMIT 30").bind(acct.u).all()).results.map(x=>({id:x.id,stamp:x.stamp,...JSON.parse(x.detail)}))
  const audit=owner&&req.query?.detail==='1'?(await db.prepare("SELECT who,stamp,detail FROM suite_events WHERE kind='policy' ORDER BY id DESC LIMIT 100").all()).results.map(x=>({who:x.who,stamp:x.stamp,...JSON.parse(x.detail)})):undefined
  return res.status(200).json({rules,logins,audit})
 }catch{return fail(503,'Activity unavailable')}
}
module.exports=(req,res)=>handle(req,res)
Object.assign(module.exports,{recordLogin,handle,policy})

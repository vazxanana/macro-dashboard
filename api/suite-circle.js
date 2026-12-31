'use strict'
const session=require('./_session.js')
const {randomUUID}=require('node:crypto')
const table=`CREATE TABLE IF NOT EXISTS suite_circle (
 id TEXT PRIMARY KEY, title TEXT NOT NULL, members TEXT NOT NULL, revision INTEGER NOT NULL, content TEXT NOT NULL)`
const text=(v,n)=>typeof v==='string'&&v.trim().length>0&&v.length<=n
function boardOK(b){
 if(!b||typeof b.caption!=='string'||b.caption.length>150||!Array.isArray(b.strokes)||b.strokes.length>200)return false
 if(b.background!==null&&(!Array.isArray(b.background)||!b.background.length||b.background.length>90||b.background.some(t=>!t||!['open','high','low','close'].every(k=>Number.isFinite(t[k])&&t[k]>0))))return false
 return b.strokes.every(s=>s&&['white','gold','cyan','coral'].includes(s.tone)&&[2,3,6,12].includes(s.width)&&Array.isArray(s.pts)&&s.pts.length>0&&s.pts.every(p=>Array.isArray(p)&&p.length===2&&p.every(v=>Number.isFinite(v)&&Math.abs(v)<5000)))
}
async function handle(req,res,d={}){
 res.setHeader('Cache-Control','private, no-store')
 const fail=(status,error)=>res.status(status).json({error})
 try{
  if(!['GET','POST'].includes(req.method))return fail(405,'Unsupported method')
  if(req.method==='POST'&&!(d.sameOrigin||session.sameOrigin)(req))return fail(403,'Request rejected')
  const env=d.env||process.env
  const user=await (d.who||((r)=>session.fromRequest(r,env,session.defaultDeps(env))))(req)
  if(!['owner','reviewer','viewer'].includes(user?.role)||!/^[a-z0-9-]{1,24}$/.test(user.u))return fail(403,'Sign in as a member')
  const db=d.db,owner=user.role==='owner',u=user.u,now=Date.now()
  if(db&&!(await require('./suite-ops.js').policy(db)).circles)return fail(503,'Paused for maintenance.')
  if(!db)return fail(503,'Workspace unavailable')
  const stmt=(sql,...args)=>db.prepare(sql).bind(...args)
  await db.prepare(table).run()
  const scope=owner?'1=1':"instr(members, ?) > 0",params=owner?[]:['|'+u+'|']
  const list=async()=>res.status(200).json({rooms:(await stmt('SELECT id,title FROM suite_circle WHERE '+scope+' ORDER BY title',...params).all()).results})
  if(req.method==='GET')return list()
  let b
  try{b=typeof req.body==='string'?JSON.parse(req.body):req.body}catch{return fail(400,'Invalid input')}
  if(!b||JSON.stringify(b).length>120000)return fail(400,'Check input size')
  const {action,id}=b
  if(action==='create'){
   if(!owner)return fail(403,'Owner only')
   if(!text(b.title,60)||!Array.isArray(b.members)||b.members.length>20||b.members.some(m=>typeof m!=='string'||!/^[a-z0-9-]{1,24}$/.test(m)))return fail(400,'Check title and handles')
   const names=[...new Set([u,...b.members])]
   const r=await stmt(`INSERT INTO suite_circle SELECT ?,?,?,1,? WHERE (SELECT COUNT(*) FROM suite_circle)<50`,randomUUID(),b.title.trim(),'|'+names.join('|')+'|',JSON.stringify({posts:[],round:null,board:null})).run()
   if(!r.meta.changes)return fail(409,'Circle limit reached')
   return list()
  }
  if(!text(id,40))return fail(400,'Choose a circle')
  const row=await stmt('SELECT * FROM suite_circle WHERE id=? AND '+scope,id,...params).first()
  if(!row)return fail(404,'Circle unavailable')
  const c=JSON.parse(row.content)
  if(action!=='read'){
   if(row.revision!==b.revision)return fail(409,'Workspace changed. Refresh first.')
   if(action==='delete'&&owner){
    const r=await stmt('DELETE FROM suite_circle WHERE id=? AND revision=?',id,row.revision).run()
    if(!r.meta.changes)return fail(409,'Refresh first.')
    return list()
   }
   const post=c.posts.find(p=>p.id===b.post)
   if(action==='post'&&text(b.note,800)&&['Research','Mentor question','Review'].includes(b.category)){
    if(c.posts.length>=60)return fail(400,'Remove an old post first.')
    c.posts.unshift({id:randomUUID(),by:u,at:now,category:b.category,note:b.note.trim(),votes:[]})
   }else if(action==='remove'&&post&&(owner||post.by===u))c.posts=c.posts.filter(p=>p!==post)
   else if(action==='helpful'&&post&&post.by!==u)post.votes=post.votes.includes(u)?post.votes.filter(x=>x!==u):[...post.votes,u]
   else if(action==='board'&&(b.board===null&&owner||boardOK(b.board)))c.board=b.board===null?null:{...b.board,by:u,at:now}
   else if(action==='round'&&owner&&(!c.round||c.round.settled)&&text(b.question,180)&&Number.isSafeInteger(b.deadline)&&b.deadline>now&&b.deadline<now+30*86400000)c.round={question:b.question,deadline:b.deadline,picks:[],settled:false}
   else if(action==='predict'&&c.round&&c.round.deadline>now&&Number.isInteger(b.prob)&&b.prob>=0&&b.prob<=100){
    c.round.picks=c.round.picks.filter(x=>x.by!==u).concat({by:u,prob:b.prob})
   }else if(action==='settle'&&owner&&c.round&&!c.round.settled&&c.round.deadline<=now&&typeof b.outcome==='boolean'&&text(b.source,180))Object.assign(c.round,{settled:true,outcome:b.outcome,source:b.source})
   else return fail(400,'Action unavailable. Check your role, values and deadline.')
   const result=await stmt('UPDATE suite_circle SET content=?,revision=revision+1 WHERE id=? AND revision=?',JSON.stringify(c),id,row.revision).run()
   if(!result.meta.changes)return fail(409,'Workspace changed. Refresh first.')
   row.revision++
  }
  if(c.round&&!c.round.settled)c.round.picks=c.round.picks.filter(x=>x.by===u)
  for(const p of c.posts){p.count=p.votes.length;p.voted=p.votes.includes(u);delete p.votes}
  return res.status(200).json({id,title:row.title,members:row.members.split('|').filter(Boolean),revision:row.revision,...c})
 }catch{return fail(503,'Circle unavailable. Refresh to check the latest state.')}
}
module.exports=(req,res)=>handle(req,res)
module.exports.handle=handle

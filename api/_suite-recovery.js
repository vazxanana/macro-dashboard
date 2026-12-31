'use strict'
const crypto=require('node:crypto')
const S=require('./_session.js'),A=require('./_accounts.js')
const schema='CREATE TABLE IF NOT EXISTS suite_recovery (member TEXT NOT NULL, digest TEXT NOT NULL, expiry INTEGER NOT NULL, PRIMARY KEY(member,digest))'
const fingerprint=(env,user,hash,code)=>crypto.createHmac('sha256',S.secret(env)).update(JSON.stringify(['aureum/recovery/1',user,hash,code])).digest('hex')

async function replace(db,env,who,now,revoke){
 if(!db)throw Error('Storage unavailable')
 await db.prepare(schema).run()
 const expiry=now+180*86400000
 const codes=revoke?[]:Array.from({length:8},()=> 'AU-R-'+crypto.randomBytes(20).toString('base64url'))
 await db.batch([db.prepare('DELETE FROM suite_recovery WHERE member=?').bind(who.u),
   ...codes.map(code=>db.prepare('INSERT INTO suite_recovery VALUES(?,?,?)').bind(who.u,fingerprint(env,who.u,who.h,code),expiry))])
 return {codes,expiry}
}
async function redeem(db,env,deps,id,code,now){
 if(!db||typeof id!=='string'||typeof code!=='string'||!/^AU-R-[a-zA-Z0-9_-]{27}$/.test(code))return null
 const u=id.trim().toLowerCase()
 if(!A.KEY_RE.test(u))return null
 const account=u==='owner'?null:(await A.userList(deps))[u]
 const h=u==='owner'?await S.ownerHash(deps):account?.hash
 if(!A.isHash(h))return null
 const current=S.account(u,account)
 if(!['owner','reviewer','viewer'].includes(current.role))return null
 await db.prepare(schema).run()
 const used=await db.prepare('DELETE FROM suite_recovery WHERE member=? AND digest=? AND expiry>?').bind(u,fingerprint(env,u,h,code),now).run()
 return used.meta.changes===1?{u,h,account:current}:null
}
module.exports={replace,redeem}

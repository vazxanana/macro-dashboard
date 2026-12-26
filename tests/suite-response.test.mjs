import {test} from 'node:test'
import assert from 'node:assert/strict'
import {DatabaseSync} from 'node:sqlite'
import api from '../api/suite-response.js'

export function mockStore(){
 const sqlite=new DatabaseSync(':memory:')
 return {async batch(statements){return statements.map(s=>s.run())},prepare(sql){
  const stmt=sqlite.prepare(sql)
  let a=[]
  return {bind(...args){a=args;return this},first:()=>stmt.get(...a),run:()=>({meta:stmt.run(...a)}),all:()=>({results:stmt.all(...a)})}
 }}
}
test('member consent, isolation, aggregate threshold, withdrawal and owner-only feedback',async()=>{
 const db=mockStore()
 async function request(u,body,role='viewer',allowed=true){
  const res={setHeader(){},status(code){this.code=code;return this},json(x){return {code:this.code,...x}}}
  return api.handle({method:body?'POST':'GET',body},res,{db,who:()=>({u,role}),sameOrigin:()=>allowed})
 }
 const survey={topic:'survey',market:'',score:4,note:'More filters',consent:true,action:'save'}
 assert.equal((await request('guest',survey,'public')).code,403)
 assert.equal((await request('a',survey,'viewer',false)).code,403)
 assert.equal((await request('a',{...survey,consent:false})).code,400)
 assert.equal((await request('a',survey)).mine.length,1)
 assert.equal((await request('b')).mine.length,0)
 assert.equal((await request('b')).inbox,undefined)
 assert.equal((await request('b',null,'owner')).inbox[0].note,'More filters')
 for(const topic of ['sentiment','benchmark']){
  const vote={...survey,market:'xau',topic,score:1,note:''}
  for(let i=0;i<4;i++)assert.equal((await request('v'+i,vote)).groups.length,0)
  assert.equal((await request('v1',vote)).groups.length,0)
  const group=(await request('v4',{...vote,score:-1})).groups[0]
  assert.equal(group.average,.6)
  assert.equal(group.n,5)
  assert.equal(group.member,undefined)
  assert.equal((await request('v4',{...vote,action:'remove'})).groups.length,0)
 }
 assert.equal((await request('a',{...survey,action:'remove'})).mine.length,0)
})

import circles from '../api/suite-circle.js'
test('circle scopes, concurrent edits, roles, votes, hidden predictions and deadlines',async t=>{
 const db=mockStore()
 t.mock.timers.enable({apis:['Date'],now:1800000000000})
 async function call(u,body){
  const res={setHeader(){},status(code){this.code=code;return this},json(x){return {code:this.code,...x}}}
  return circles.handle({method:body?'POST':'GET',body},res,{db,who:()=>({u,role:u==='owner'?'owner':'viewer'}),sameOrigin:()=>true})
 }
 const create={action:'create',title:'Review',members:['alex','jo']}
 assert.equal((await call('alex',create)).code,403)
 const {rooms:[{id}]}=await call('owner',create)
 assert.equal((await call('al')).rooms.length,0)
 assert.equal((await call('al',{id,action:'read'})).code,404)
 const note={id,action:'post',category:'Mentor question',note:'Review?',revision:1}
 const first=await call('alex',note)
 assert.equal(first.posts[0].by,'alex')
 assert.equal((await call('jo',note)).code,409)
 const vote={id,action:'helpful',post:first.posts[0].id,revision:2}
 assert.equal((await call('alex',vote)).code,400)
 assert.equal((await call('jo',vote)).posts[0].count,1)
 assert.equal((await call('jo',{id,revision:3,action:'board',board:{}})).code,400)
 assert.equal((await call('jo',{id,revision:3,action:'board',board:{strokes:[],caption:'Test',background:null}})).board.by,'jo')
 const round={id,revision:4,action:'round',question:'Up?',deadline:Date.now()+1000}
 assert.equal((await call('jo',round)).code,400)
 assert.equal((await call('owner',round)).revision,5)
 const pick={id,revision:5,action:'predict',prob:75}
 assert.equal((await call('jo',pick)).round.picks[0].prob,75)
 assert.equal((await call('owner',{id,action:'read'})).round.picks.length,0)
 const settle={id,revision:6,action:'settle',outcome:true,source:'Paper close'}
 assert.equal((await call('owner',settle)).code,400)
 t.mock.timers.tick(1001)
 assert.equal((await call('alex',{...pick,revision:6})).code,400)
 assert.equal((await call('owner',settle)).round.picks[0].prob,75)
 assert.equal((await call('jo',{id,revision:7,action:'delete'})).code,400)
 assert.equal((await call('owner',{id,revision:7,action:'delete'})).rooms.length,0)
})

import ops from '../api/suite-ops.js'
test('private activity limits, policy history and enforced maintenance',async()=>{
 const db=mockStore()
 const acct={u:'viewer',role:'viewer',perms:{desk:true,note:'do not log'}}
 const options={db,who:()=>acct,sameOrigin:()=>true}
 const call=async(body,handler=ops)=>{
   const res={setHeader(){},status(code){this.code=code;return this},json(x){return {code:this.code,...x}}}
   return handler.handle({method:body?'POST':'GET',body,query:{detail:'1'}},res,options)
 }
 for(let i=0;i<32;i++)await ops.recordLogin(db,acct,'Password',i)
 await ops.recordLogin(db,{u:'other',role:'viewer'},'Passkey',100)
 const v=await call()
 assert.equal(v.logins.length,30)
 assert.equal(v.logins[0].stamp,31)
 assert.deepEqual(v.logins[0].access,{role:'viewer',desk:true})
 const policy={notice:'Pause',community:false,circles:false,version:0}
 assert.equal((await call(policy)).code,403)
 assert.equal(v.audit,undefined)
 acct.role='owner'
 assert.equal((await call(policy)).audit[0].notice,'Pause')
 assert.equal((await call(policy)).code,409)
 acct.role='viewer'
 assert.equal((await call(null,circles)).code,503)
 assert.equal((await call(null,api)).code,503)
})

import login from '../api/login.js'
import session from '../api/_session.js'
import passwords from '../api/_password.js'
test('recovery is opt-in, password-confirmed, single-use, rotated and time limited',async()=>{
 const db=mockStore()
 const env={SESSION_SECRET:'test-only-local-session-key-1234567'}
 const password='local fixture credential only'
 const member={name:'Trial',role:'viewer',hash:passwords.make(password)}
 const deps={builtIns:{trial:member},blobUsers:async()=>({users:{}})}
 const cookie=session.COOKIE+'='+session.issue(env,'trial',member.hash,session.account('trial',member))
 const call=async(pw,manage,auth=true,now=Date.now())=>{
  const headers={host:'desk.test',origin:'https://desk.test',cookie:auth?cookie:''}
  const res={setHeader(){},status(code){this.code=code;return this},json(x){return {code:this.code,...x}}}
  return login.handle({method:'POST',headers,body:{password:pw,id:'trial',manage}},res,{db,env,deps,now,seen:{get:async()=>({}),put:async()=>{}}})
 }
 assert.equal((await call(password,'generate',false)).code,403)
 assert.equal((await call('wrong','generate')).code,401)
 const first=await call(password,'generate')
 assert.equal(first.codes.length,8)
 const second=await call(password,'generate')
 assert.equal((await call(first.codes[0])).code,401)
 assert.equal((await call(second.codes[0],undefined,false)).account.u,'trial')
 assert.equal((await call(second.codes[0])).code,401)
 assert.equal((await call(second.codes[1],undefined,false,second.expiry+1)).code,401)
 await call(password,'revoke')
 assert.equal((await call(second.codes[2])).code,401)
})

import analytics from '../api/_desk-analytics.js'
test('owner analytics aggregates visits, isolates cohorts, hides small groups and never infers billing',async()=>{
 const db=mockStore(),now=Date.now(),day=86400000
 const deps={builtIns:{old:{role:'viewer'},one:{role:'reviewer'}},blobUsers:async()=>({users:{old:{disabled:true},two:{role:'viewer'}}})}
 for(let i=0;i<12;i++)await analytics.visit(db,'PT',now)
 await analytics.visit(db,'AS',now)
 await analytics.visit(db,'unexpected',now)
 await analytics.visit(db,'PT',now-31*day)
 const a={at:now-day},b={at:now}
 await analytics.stage(db,a,1,a.at)
 await analytics.stage(db,b,1,now)
 await analytics.stage(db,a,2,now)
 await analytics.stage(db,a,3,now)
 await analytics.stage(db,a,2,now)
 await analytics.stage(db,{at:now},3,now)
 await db.prepare("INSERT INTO desk_visits VALUES(?,'NA',24)").bind(Math.floor(now/day)).run()
 const report=await analytics.report(db,deps,now)
 assert.equal(report.visits.total,38)
 assert.equal(report.visits.regions.length,1)
 assert.equal(report.visits.regions[0].hits,12)
 assert.equal(report.visits.regions[0].region,'PT')
 assert.deepEqual({...report.funnel},{requests:2,verified:1,approved:1})
 assert.deepEqual(report.members,{viewers:1,reviewers:1})
 assert.equal(report.billing,null)
 const call=role=>ops.handle({method:'GET',query:{analytics:'1'}},{setHeader(){},status(code){this.code=code;return this},json(value){return {code:this.code,value}}},{db,deps,who:()=>role?{u:role,role}:null})
 for(const role of [null,'reviewer','viewer'])assert.equal((await call(role)).code,403)
 assert.equal((await call('owner')).code,200)
 const later=await analytics.report(db,{builtIns:{},blobUsers:async()=>{throw Error()}},now+31*day)
 assert.equal(later.members,null)
 assert.equal(later.visits.total,0)
 assert.equal(later.funnel.requests,0)
})

test('private entry visits exclude welcome assets, previews, opted-out and failed requests',()=>{
 const eligible=(path,headers={},status=200)=>analytics.countEntry({method:'GET',headers:new Headers({'sec-fetch-dest':'document',...headers})},path,status)
 assert.equal(eligible('/market-structure.html'),true)
 for(const path of ['/welcome/index.html','/welcome/','/welcome/earth.json','/api/signup'])assert.equal(eligible(path),false)
 for(const headers of [{dnt:'1'},{'sec-gpc':'1'},{'sec-fetch-dest':'iframe'},{'sec-purpose':'prefetch'}])assert.equal(eligible('/market-structure.html',headers),false)
 assert.equal(eligible('/index.html',{},503),false)
})

test('visible tab reports count once, expire after 90 seconds and are owner readable only',async()=>{
 const db=mockStore(),now=Date.now(),a='a'.repeat(32),b='b'.repeat(32)
 await analytics.presence(db,a,false,now)
 await analytics.presence(db,a,false,now+30000)
 await analytics.presence(db,b,false,now)
 assert.equal(await analytics.presence(db,null,false,now+89999),2)
 assert.equal(await analytics.presence(db,null,false,now+90000),1)
 assert.equal(await analytics.presence(db,null,false,now+120000),0)
 const request=(role,body,headers={})=>ops.handle({method:body?'POST':'GET',headers:{origin:'https://desk.test',host:'desk.test','sec-fetch-site':'same-origin',...headers},body,query:body?{pulse:'1'}:{online:'1'}},{setHeader(){},status(code){this.code=code;return this},json(value){return {code:this.code,value}}},{db,who:()=>role?{u:role,role}:null})
 const pulse={tab:a,leave:false}
 for(const headers of [{origin:'https://elsewhere.test'},{'sec-fetch-site':'cross-site'},{dnt:'1'},{'sec-gpc':'1'}])assert.equal((await request(null,pulse,headers)).code,403)
 assert.equal((await request(null,{tab:'bad',leave:false})).code,400)
 assert.deepEqual((await request(null,pulse)).value,{ok:true})
 for(const role of [null,'viewer','reviewer'])assert.equal((await request(role)).code,403)
 assert.deepEqual((await request('owner')).value,{active:1})
 await request(null,{...pulse,leave:true})
 assert.deepEqual((await request('owner')).value,{active:0})
})

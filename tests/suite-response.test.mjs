import {test} from 'node:test'
import assert from 'node:assert/strict'
import {DatabaseSync} from 'node:sqlite'
import api from '../api/suite-response.js'

export function mockStore(){
 const sqlite=new DatabaseSync(':memory:')
 return {prepare(sql){
  const stmt=sqlite.prepare(sql)
  let a=[]
  return {bind(...args){a=args;return this},run:()=>stmt.run(...a),all:()=>({results:stmt.all(...a)})}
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

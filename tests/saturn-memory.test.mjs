import test from 'node:test';
import assert from 'node:assert/strict';
import {DatabaseSync} from 'node:sqlite';
import api from '../api/saturn-memory.js';
test('independent clients share a revisioned private account record',async()=>{
 const sqlite=new DatabaseSync(':memory:');
 const db={prepare(sql){const stmt=sqlite.prepare(sql);return {run:()=>stmt.run(),bind(...args){return {all:()=>({results:stmt.all(...args)}),run:()=>({meta:stmt.run(...args)})};}};}};
 async function call(method,body,user='owner'){
   const res={setHeader(){},status(code){this.code=code;return this;},json(value){return [this.code,value];}};
   return api.handle({method,body},res,{db,who:async()=>({u:user}),sameOrigin:()=>true});
 }
 const value={setup:{description:'5-minute silver short',history:['15-minute silver short']},versions:[{number:1,description:'5-minute silver short',outcome:'skipped'}]};
 assert.equal((await call('POST',{market:'silver',revision:0,value}))[0],200);
 assert.deepEqual((await call('GET'))[1].items,[{market:'silver',revision:1,value}]);
 assert.equal((await call('POST',{market:'silver',revision:0,value}))[0],409);
 assert.equal((await call('GET',null,'other'))[0],403);
 sqlite.close();
});

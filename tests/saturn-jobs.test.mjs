import test from 'node:test';
import assert from 'node:assert/strict';
import {DatabaseSync} from 'node:sqlite';
import {requestJobs,tick} from '../cloudflare/src/saturn-jobs.mjs';

test('server runs after disconnect, skips missed intervals and retains notices until acknowledged',async()=>{
 const sql=new DatabaseSync(':memory:');
 function statement(stmt,args=[]){
  return {bind:(...values)=>statement(stmt,values),run:()=>stmt.run(...args),all:()=>({results:stmt.all(...args)})};
 }
 const db={prepare:text=>statement(sql.prepare(text)),batch:async list=>{
  sql.exec('BEGIN');try{list.forEach(op=>op.run());sql.exec('COMMIT');}catch(e){sql.exec('ROLLBACK');throw e;}
 }};
 const call=(body,at=0)=>requestJobs(new Request('https://preview/api/saturn-jobs',body?{method:'POST',body:JSON.stringify(body)}:{}),db,at).then(r=>r.json());
 await call({op:'set',kind:'reminder',market:'silver',minutes:1});
 await call({op:'set',kind:'routine',market:'gold',minutes:2});
 sql.prepare('INSERT INTO saturn_paper_memory VALUES(?,?,?,?)').run('owner','gold',1,JSON.stringify({setup:{description:'Gold retest'},versions:[{outcome:'skipped'}]}));
 await tick(db,300000);
 await tick(db,300000);
 const {notices}=await call();
 assert.equal(notices.length,2);
 assert.match(notices.find(n=>n.id.startsWith('routine')).body,/Gold retest.*reviews: 1/);
 for(const n of notices)await call({op:'ack',id:n.id});
 assert.equal((await call()).notices.length,0);
 await tick(db,360000);
 assert.equal((await call()).notices.length,1);
 await call({op:'cancel',kind:'routine',market:'gold'});
 await tick(db,600000);
 assert.equal((await call()).notices.length,1);
 assert.match((await call({op:'schedule'})).reply,/no scheduled/);
 assert.match((await call({op:'leave',market:'silver',note:'Wait for London close.'})).reply,/saved/i);
 assert.match((await call({op:'read',market:'gold'})).reply,/no handoff/i);
 assert.match((await call({op:'read',market:'silver'})).reply,/Wait for London close/);
 await call({op:'clear',market:'silver'});
 assert.match((await call({op:'read',market:'silver'})).reply,/no handoff/i);
 assert.match((await call({op:'guide',market:'gold'})).reply,/Gold retest.*invalidates/i);
 assert.match((await call({op:'critique',market:'gold'})).reply,/No recorded outcome.*expire/i);
 assert.match((await call({op:'pin-lesson',market:'gold',version:2})).reply,/finish/i);
 sql.prepare('UPDATE saturn_paper_memory SET data=? WHERE market=?').run(JSON.stringify({setup:{description:'Gold retest'},versions:[{number:1,outcome:'skipped',lesson:'Wait for the close.'}]}),'gold');
 assert.match((await call({op:'pin-lesson',market:'gold',version:1})).reply,/version 1.*skipped.*Wait/);
 await call({op:'set',kind:'routine',market:'gold',minutes:1},600000);
 await tick(db,660000);
 assert.ok((await call()).notices.some(n=>n.body.includes('Pinned lesson: Wait for the close.')));
 assert.match((await call({op:'read-lesson',market:'silver'})).reply,/No pinned/);
 await call({op:'unpin-lesson',market:'gold'});
 assert.match((await call({op:'read-lesson',market:'gold'})).reply,/No pinned/);
 sql.close();
});

// The V3 page's newer trades: what the job sends, what the site keeps, and the one file /cdata answers. Offline.
import {test} from 'node:test';
import assert from 'node:assert/strict';
import {DatabaseSync} from 'node:sqlite';
import {createRequire} from 'node:module';
import {paperWindow,savePaper,withPaper,PAPER_DAYS} from '../council/obsidian-v3-paper.mjs';
import {siteLink} from '../council/obsidian-v3-demo-job.mjs';
const O=createRequire(import.meta.url)('../api/_obscut.js');
function d1(){
  const db=new DatabaseSync(':memory:');
  return {prepare(sql){const st=db.prepare(sql);let args=[];
    return {bind(...a){args=a;return this;},async run(){return st.run(...args);},async all(){return {results:st.all(...args)};}};},
    async batch(l){db.exec('BEGIN');try{for(const x of l)await x.run();db.exec('COMMIT');}catch(e){db.exec('ROLLBACK');throw e;}}};
}
const T=Date.UTC(2026,11,22,7)/1000, END=Date.UTC(2026,11,19)/1000-1, DAY=86400;
const rec=(t,R=1,more={})=>({id:'obsidian-g1-s'+t,market:'xau',kind:'obsidian-g1',label:'a rule',side:1,t,entry:100,stop:98,target:106,status:R===null?'open':'target',
  R,endT:R===null?null:t+600,exit:R===null?null:106,float:R===null?.4:null,mfe:1,log:[{t,text:'why'}],marks:[],...more});
const book=(...r)=>r.map(record=>({t:record.t,record}));
const history=()=>new TextEncoder().encode(JSON.stringify({v:3,desk:'obsidian',since:1,at:'2026-12-19T00:00:00Z',through:END,markets:['xau','nas100'],
  records:[{...rec(END-9e4),id:'v3-obsidian-g1-s'+(END-9e4),r0:2}]})).buffer;
const read=async db=>JSON.parse(new TextDecoder().decode(await withPaper(db,history())));

test('new trades follow the saved history, an open one closes, and nothing is counted twice',async()=>{
  const db=d1();
  assert.deepEqual(await read(db),JSON.parse(new TextDecoder().decode(history())));   // nothing new: untouched
  const a=T-2*DAY,b=T-3600,old=END-9e4;
  assert.equal((await savePaper(db,paperWindow(book(rec(old),rec(a),rec(b,null)),T),T*1000)).changed,3);
  let j=await read(db);
  assert.deepEqual(j.records.map(r=>[r.t,r.R]),[[old,1],[a,1],[b,null]]);
  assert.equal(j.records[2].r0,2);assert.equal(j.through,T);assert.equal(j.at,new Date(T*1000).toISOString());assert.equal(j.updates,true);
  assert.equal((await savePaper(db,paperWindow(book(rec(old),rec(a),rec(b,-1)),T+300),(T+300)*1000)).changed,1);
  j=await read(db);assert.equal(j.records.length,3);assert.equal(j.records[2].R,-1);
  // an older message that arrives late changes nothing
  assert.equal((await savePaper(db,paperWindow(book(rec(b,null)),T),(T+301)*1000)).changed,0);
  assert.equal((await read(db)).records[2].R,-1);
});

test('trades older than the window stay, one the book no longer holds goes, one left open at the year end goes',async()=>{
  const db=d1(),a=T-DAY,b=T-7200,later=T+(PAPER_DAYS+1)*DAY;
  await savePaper(db,paperWindow(book(rec(a),rec(b,null)),T),T*1000);
  await savePaper(db,paperWindow([],later),later*1000);
  assert.deepEqual((await read(db)).records.map(r=>r.t),[END-9e4,a]);
  const c=T+3600;await savePaper(d1(),paperWindow(book(rec(c)),c+300),(c+300)*1000);
  const db2=d1();await savePaper(db2,paperWindow(book(rec(a),rec(b)),T),T*1000);await savePaper(db2,paperWindow(book(rec(a)),T+300),(T+300)*1000);
  assert.deepEqual((await read(db2)).records.map(r=>r.t),[END-9e4,a]);
});

test('a malformed, future or stale message is refused whole',async()=>{
  const ok=()=>paperWindow(book(rec(T-600,1,{id:'nas100:obsidian-m1-b1',market:'nas100'})),T);
  assert.equal((await savePaper(d1(),ok(),T*1000)).changed,1);   // a Nasdaq id carries its market
  for(const bad of [{through:T+600},{through:T-3600},{from:0},{rows:'x'},{rows:[{...ok().rows[0],id:'<b>'}]},{rows:[{...ok().rows[0],stop:null}]},
    {rows:[ok().rows[0],ok().rows[0]]},{rows:[{...ok().rows[0],t:T+900}]}]){
    const db=d1();await assert.rejects(savePaper(db,{...ok(),...bad},T*1000));assert.equal((await read(db)).records.length,1);
  }
});

test('a member still reads trades only: no rule, log or marks of a new trade',async()=>{
  const db=d1();await savePaper(db,paperWindow(book(rec(T-600)),T),T*1000);
  const cut=JSON.parse(O.cut(Buffer.from(await withPaper(db,history())),'k'));
  assert.equal(cut.records.length,2);assert.equal(cut.updates,true);assert.doesNotMatch(JSON.stringify(cut),/a rule|why|g1/);
});

test('the job sends the trades last, after the order and the safety pass, and says nothing about them',async()=>{
  const asked=[],line=()=>({async ask(m){asked.push(m.t);return m.t==='open'?{t:'ready',accounts:0,ready:0}:m.t==='keep'?{t:'kept',open:0,closed:0,unfilled:0,failed:0}:m.t==='paper'?{t:'saved'}:{t:'result',results:[]};},close(){}});
  const link=siteLink({line,clock:()=>T*1000-3000});link.preconnect();
  const out=await link.deliver({edge:T*1000,result:{state:'candidate',signal:{},until:null},paper:{through:T,picked:book(rec(T-600))}});
  assert.deepEqual(asked,['open','signal','keep','paper']);assert.equal(out.page,'saved');assert.doesNotMatch(JSON.stringify(out),/xau|100|g1/);
});

import test from 'node:test';
import assert from 'node:assert/strict';
import P from '../assets/saturn-proactive.js';

function fixture(options={}){
 let now=1800000000000,writes=0;
 const key='aureum.saturn.proactive.v1:alice',rows=[
  {market:'xau',kind:'journal',direction:1,at:now-100},
  {market:'xau',kind:'news',direction:-1,at:now-200},
  {market:'xag',kind:'alert',direction:1,at:now-300}
 ];
 const disk=new Map([['ms-acct','{"u":"alice"}'],[key,JSON.stringify({remarkOrder:rows,...options})]]);
 const c=P.create({u:'alice',now:()=>now,desk:{key:k=>k,name:k=>k},world:{alerts:()=>[],lines:()=>[]},
  store:()=>({getItem:k=>disk.get(k),setItem(k,v){writes++;disk.set(k,v);}})});
 const ask=q=>c.heard(q)?.text||'';
 ask('show remark feedback');
 return {ask,rows,writes:()=>writes,read:()=>JSON.parse(disk.get(key)),advance:ms=>now+=ms,
  change:o=>disk.set(key,JSON.stringify({...JSON.parse(disk.get(key)),...o}))};
}
const date=new Date(1800000000000),day=Math.round(Date.UTC(date.getFullYear(),date.getMonth(),date.getDate())/864e5);
const proposal='preview feedback 1 later and 2 earlier and 3 reset';
const first='fewest edits for the first topic',full='fewest edits for the full order';
test('first eligible topic and whole ranking have different minimum edit sets',()=>{
 const f=fixture();f.ask(proposal);
 assert.match(f.ask(full),/Minimum • 2 of 3.*keep feedback 1, 2/s);
 assert.match(f.ask(first),/Minimum • 1 of 3.*keep feedback 2/s);
 assert.match(f.ask('use feedback option one?'),/Would include feedback 2/);
 assert.match(f.ask('use feedback option one'),/2\. xau.*restore the full feedback preview/s);
 assert.match(f.ask('restore the full feedback preview'),/3\. xag/);
 assert.equal(f.writes(),0);
 f.ask(first);f.ask('use feedback option one');
 assert.match(f.ask('apply feedback preview'),/Saved 1/);
 assert.deepEqual(f.read().remarkOrder,f.rows.map((r,i)=>i===1?{...r,direction:1}:r));
 f.ask('undo preference edit');assert.deepEqual(f.read().remarkOrder,f.rows);
});
test('neither of two substitutes is mandatory but at least one is needed',()=>{
 const rows=fixture().rows;rows[2]={...rows[2],market:'xau',direction:-1};
 const f=fixture({remarkOrder:rows});f.ask('preview feedback 1 later and 3 earlier');
 assert.match(f.ask(first),/every minimum option • none.*Option 1 • keep feedback 1.*Option 2 • keep feedback 3/s);
 assert.match(f.ask('choose feedback option two'),/3\. xau/);
 assert.equal(f.writes(),0);
});
test('respect unavailable and already matching topics, invalidate stale choices',()=>{
 const f=fixture({day});f.ask(proposal);
 assert.match(f.ask(first),/No first topic/);assert.match(f.ask(full),/Minimum/);
 const g=fixture();g.ask('preview feedback 3 reset');
 assert.match(g.ask(first),/No edits needed/);
 const h=fixture();h.ask(proposal);h.ask(first);h.change({day});
 assert.match(h.ask('use feedback option 1'),/availability changed/);
 h.ask('apply feedback preview');assert.equal(h.writes(),0);
});
test('narrowing and restoring do not extend the original review',()=>{
 const f=fixture();f.ask(proposal);f.advance(110000);f.ask(first);
 f.ask('use feedback option 1');f.ask('restore full feedback preview');
 f.advance(10000);assert.match(f.ask('apply feedback preview'),/current list/);assert.equal(f.writes(),0);
});

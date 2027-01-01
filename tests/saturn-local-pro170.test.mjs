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
test('filter a proposal by actual first topic, keeping the order of unrelated preferences',()=>{
 const f=fixture();f.ask(proposal);
 assert.match(f.ask('would this change what I hear first?'),/changes from journal to release.*xag .*first eligible topic stays the same/s);
 assert.doesNotMatch(f.ask('narrow feedback preview to markets with a new first topic'),/xag/);
 assert.equal(f.writes(),0);
 assert.match(f.ask('apply feedback preview'),/Saved 2/);
 assert.deepEqual(f.read().remarkOrder[2],f.rows[2]);
 f.ask('undo preference edit');assert.deepEqual(f.read().remarkOrder,f.rows);
});
test('narrow by displayed market, preserve questions and reject stale page references',()=>{
 const f=fixture();f.ask(proposal);
 assert.match(f.ask('limit feedback preview to the market of item three?'),/xau.*xag/s);
 assert.doesNotMatch(f.ask('limit feedback preview to the market of item three'),/xau/);
 assert.match(f.ask('apply feedback preview'),/Saved 1/);
 assert.deepEqual(f.read().remarkOrder,f.rows.slice(0,2));
 const g=fixture();g.ask(proposal);g.ask('limit feedback preview to the market of item nine');g.ask('apply feedback preview');
 assert.equal(g.writes(),0);
});
test('rolling limits, general pauses and daily delivery block invalid first-topic claims',()=>{
 const caps={topicCaps:{news:[1,7]},told:{'news:example':day-1}};
 const f=fixture(caps);
 assert.match(f.ask(proposal),/Next room on .*changes from journal to price alert/s);
 for(const settings of [{quiet:true},{day},{off:{alert:true,journal:true,news:true}}]){
  const g=fixture(settings);
  assert.match(g.ask(proposal),/No topic is available/);
  assert.match(g.ask('limit feedback preview to markets with a new first topic'),/Nothing saved or pending/);
  g.ask('apply feedback preview');assert.equal(g.writes(),0);
 }
 const h=fixture();h.ask(proposal);h.change(caps);
 assert.match(h.ask('apply feedback preview'),/availability changed/);assert.equal(h.writes(),0);
});
test('resume a review with refreshed context and keep the original expiry',()=>{
 const f=fixture();f.ask(proposal);f.ask('pause feedback review');f.advance(110000);f.change({day});
 assert.match(f.ask('resume feedback review'),/Feedback preview only.*already been delivered/s);
 f.advance(10000);f.ask('apply feedback preview');assert.equal(f.writes(),0);
});

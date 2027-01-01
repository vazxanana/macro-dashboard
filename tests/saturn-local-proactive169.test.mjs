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
test('preview the resulting order on each market, correct one part and undo as a group',()=>{
 const f=fixture();
 assert.match(f.ask('preview feedback one later and two earlier and three reset'),/xau • current order.*Proposed order — release.*xag • current order/s);
 f.ask('revise feedback one original');
 f.ask('apply feedback preview？');
 assert.equal(f.writes(),0);
 assert.match(f.ask('apply feedback preview'),/Saved 2 preference changes/);
 assert.deepEqual(f.read().remarkOrder,[f.rows[0],{...f.rows[1],direction:1}]);
 assert.match(f.ask('undo preference edit'),/Restored all 2/);
 assert.deepEqual(f.read().remarkOrder,f.rows);
});
test('paused feedback and disabled topics never get turned on by a trial',()=>{
 const f=fixture({ignoreRemarkOrder:true,first:'news',off:{news:true}});
 assert.match(f.ask('what if I move feedback one later?'),/Feedback paused.*Global priority stays first — release.*Muted or snoozed — release.*qualify — price alert/s);
 f.ask('discard feedback preview');
 f.ask('apply feedback preview');
 assert.equal(f.writes(),0);
});
test('ambiguous replacements disarm earlier proposals',()=>{
 for(const q of ['preview feedback 1 reset and 1 later','revise feedback 4 earlier','preview feedback one later and buy']){
  const f=fixture();f.ask('preview feedback 1 later');f.ask(q);
  f.ask('apply feedback preview');assert.equal(f.writes(),0,q);
 }
});
test('recheck ordering, availability and the original review deadline at confirmation',()=>{
 for(const act of [f=>f.change({remarkOrder:f.rows.slice().reverse()}),f=>f.change({off:{journal:true}}),f=>f.advance(120000)]){
  const f=fixture();f.ask('preview feedback 1 later and 2 earlier');act(f);
  f.ask('apply feedback preview');assert.equal(f.writes(),0);
 }
});

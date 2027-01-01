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
const day=864e5,stamp=1800000000000;
const row=(market,direction,days,kind='journal')=>({market,direction,kind,at:stamp-days*day});
const prefs=[row('xau',-1,0),row('xag',1,1),row('oil',1,2),row('xau',1,3,'news')];
test('compare each other market once and keep review evidence separate from saving',()=>{
 const f=fixture({remarkOrder:[...prefs,row('oil',-1,3),row('btc',-1,31)]});
 assert.match(f.ask('which feedback differs across markets?'),/1\. xau.*2 earlier, 0 later.*Possible exception/);
 assert.match(f.ask('compare feedback one with other markets'),/2 opposing settings across 2 local days.*xag.*oil/s);
 assert.match(f.ask('preview aligning feedback exceptions'),/Feedback preview only.*1\. xau.*later → earlier/s);
 assert.equal(f.writes(),0);
 assert.match(f.ask('apply feedback preview'),/Saved 1 preference change/);
 assert.deepEqual(f.read().remarkOrder,[{...prefs[0],direction:1},...prefs.slice(1)]);
 assert.match(f.ask('undo preference edit'),/restored|undid/i);
 assert.deepEqual(f.read().remarkOrder,prefs);
});
test('one-day clusters, ties and weak majorities never propose edits',()=>{
 for(const [rows,why] of [
  [[prefs[0],prefs[1],row('oil',1,1)],/single day/],
  [[...prefs,row('brent',-1,4),row('nas',-1,4)],/Even split/],
  [[...prefs,row('brent',-1,4),row('nas',-1,4),row('btc',1,5)],/below two thirds/]
 ]){
  const f=fixture({remarkOrder:rows});
  assert.match(f.ask('preview aligning feedback 1'),why);
  assert.match(f.ask('apply feedback preview'),/No current feedback preview/);
  assert.equal(f.writes(),0);
 }
});
test('use evidence beyond the page without touching off-page settings',()=>{
 const rows=[prefs[0],...Array.from({length:5},(_,i)=>row('m'+i,1,i,'alert')),prefs[1],prefs[2]];
 const f=fixture({remarkOrder:rows,first:'journal'});
 assert.match(f.ask('compare feedback 7'),/this page/);
 assert.match(f.ask('preview aligning feedback one'),/global first topic.*Feedback preview only/s);
 assert.match(f.ask('preview aligning feedback exceptions'),/existing feedback preview/);
 f.change({remarkOrder:rows.slice(0,-1)});
 assert.match(f.ask('apply feedback preview'),/current list/);
 assert.equal(f.writes(),0);
});
test('cross-market review does not renew a preference or the review deadline',()=>{
 const f=fixture({remarkOrder:prefs,ignoreRemarkOrder:true});
 f.advance(119000);
 assert.match(f.ask('explain feedback one across other markets'),/Feedback is paused/);
 f.advance(1000);
 assert.match(f.ask('preview aligning feedback one'),/current list/);
 assert.equal(f.writes(),0);
});

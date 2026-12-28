import {test} from 'node:test';
import assert from 'node:assert/strict';
import {historyPage} from './helpers/setupHistory55.mjs';
test('exclude shared follow-up candles across both sides, resize, restore and navigate',async()=>{
 const p=historyPage();
 await p.ask('compare both retests');
 assert.match((await p.ask('exclude overlaps')).text,/Demand.*Higher 4, lower 4.*Pending 1.*Supply.*unchanged 6.*Excluded 5/);
 assert.match((await p.ask('what about after ten bars')).text,/Demand.*Higher 2.*Pending 1.*Supply.*lower 3.*Pending 1.*Excluded 11/);
 assert.match((await p.ask('include overlaps')).text,/Higher 5.*lower 9.*Windows may overlap/);
 await p.ask('exclude overlaps');
 assert.match((await p.ask('older retest')).text,/5 completed candles ago/);
});
test('independent chronological selection with exact boundary allowed',async()=>{
 const p=historyPage(),hits=await p.expected(100);
 await p.ask('count retests');
 await p.ask('exclude overlaps');
 for(const n of [1,3,5,10,20,50]){
  const seen=new Set();
  let kept=0,pending=0;
  for(const {index} of hits){
   if(index+n>199){pending++;continue;}
   const ids=Array.from({length:n},(_,i)=>index+1+i);
   if(ids.some(x=>seen.has(x)))continue;
   ids.forEach(x=>seen.add(x));
   kept++;
  }
  const text=(await p.ask('what about after '+n+' bars')).text;
  assert.match(text,new RegExp('across '+kept+' retest.*Pending '+pending+'[.].*Excluded '+(hits.length-kept-pending)+' '));
 }
});
test('single command history uses one chart snapshot per request',async()=>{
 const p=historyPage();let reads=0;
 p.cx.bars=()=>{reads++;return p.bars;};
 const cases=[
 ['Saturn, could you please count supply retests over the last twenty bars?',/2 supply retests/],
 ['compare the last two demand retests',/14 candles apart/],
 ['show the latest retest',/latest completed/],
 ['show the previous supply retest',/5 completed candles ago/],
 ['what happened after the previous demand retest over the next six candles',/After 6 candles.*demand retest close of 9/],
 ['what happened after the latest retest',/Only 0 completed/],
 ['compare demand versus supply retests after ten bars',/After 10 candles.*Demand.*Supply/],
 ['compare supply and demand retests in the last 1 candle',/Pending 1.*Supply.*Pending 0/],
 ['compare both retests over the last 200 candles',/151 of 200 requested/],
 ['compare both retests after 51 bars',/1 to 50/],
 ['compare both retests over the last 201 bars',/1 to 200/]
 ];
 for(const [q,re] of cases){
  reads=0;assert.match((await p.ask(q)).text,re,q);assert.equal(reads,1,q);
 }
});

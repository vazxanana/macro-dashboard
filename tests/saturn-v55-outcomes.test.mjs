import {test} from 'node:test';
import assert from 'node:assert/strict';
import {historyPage} from './helpers/setupHistory55.mjs';

for(const [side,i,wick,edge,beyond] of [
 ['supply',194,{high:18},15,16],
 ['demand',185,{low:2},5,4]
]){
 test(side+' wick and boundary close hold until first strict breach, even if price recovers',async()=>{
  const p=historyPage();
  Object.assign(p.bars[i+1],wick);
  Object.assign(p.bars[i+2],wick,{close:edge});
  Object.assign(p.bars[i+3],wick,{close:beyond});
  await p.ask('show a trade opportunity');
  assert.match((await p.ask('show the previous '+side+' retest')).text,new RegExp((199-i)+' completed'));
  assert.match((await p.ask('what did price do over the next two bars')).text,/zone held on closes/);
  assert.match((await p.ask('did the zone hold')).text,/After 2 candles.*zone held/);
  assert.match((await p.ask('what about after five candles')).text,new RegExp('first close beyond the zone was candle 3 at '+beyond));
  assert.match((await p.ask('how often did the zone break')).text,/After 5 candles.*broke [1-9]/);
 });
}
test('same sample supports horizon changes and resets aggregate mode on navigation',async()=>{
 const p=historyPage();
 await p.ask('show a trade opportunity');
 await p.ask('has this happened before');
 assert.match((await p.ask('what happened next')).text,/closed at 10, \+1 price unit .*High 11, low 9.*20:13:20/);
 assert.match((await p.ask('compare outcomes')).text,/Higher 5, lower 5, unchanged 0.*Median close change 0 /);
 assert.match((await p.ask('what about after one candle')).text,/Median close change \+0.5 /);
 await p.ask('older retest');
 assert.match((await p.ask('what happened next')).text,/After 1 candle, price closed/);
});
test('no closed follow-up available',async()=>{
 const p=historyPage();
 await p.ask('show a trade opportunity');
 await p.ask('count retests in the last 1 candle');
 assert.match((await p.ask('summarize retests')).text,/No matches.*Pending 1/);
 assert.match((await p.ask('what happened next')).text,/Only 0.*need 5 more/);
});

import {test} from 'node:test';
import assert from 'node:assert/strict';
import {historyPage} from './helpers/setupHistory55.mjs';

function totals(bars,hits,horizon){
 const closed=bars.slice(0,-1);
 let higher=0,lower=0,unchanged=0,pending=0;
 for(const {index} of hits){
  const after=closed[index+horizon];
  if(!after)pending++;
  else if(after.close>closed[index].close)higher++;
  else if(after.close<closed[index].close)lower++;
  else unchanged++;
 }
 return {higher,lower,unchanged,pending};
}
async function check(p,hits,horizon,words){
 const q='How often did price close higher after '+words+'?';
 const result=await p.ask(q);
 const {higher,lower,unchanged,pending}=totals(p.bars,hits,horizon);
 assert.ok(result.ok,q+' '+result.text);
 assert.ok(result.text.includes('Higher '+higher+', lower '+lower+', unchanged '+unchanged),result.text);
 assert.match(result.text,new RegExp('Pending '+pending+'(?![0-9])'));
}
for(const side of ['', 'supply','demand']){
 test((side||'all')+' outcomes compare each completed close against its own retest',async()=>{
  const p=historyPage();
  const hits=(await p.expected(100)).filter(hit=>!side||hit.side===side);
  assert.ok((await p.ask('show a trade opportunity')).ok);
  assert.ok((await p.ask('count '+(side?side+' ':'')+'retests over the last 100 candles')).ok);
  for(const [n,words] of [[1,'one candle'],[5,'five candles'],[20,'twenty candles'],[50,'fifty candles']])
   await check(p,hits,n,words);
  assert.equal(p.layers.length,0);
 });
}
test('A moving live candle cannot resolve the latest retest',async()=>{
 const p=historyPage(),hits=await p.expected(100);
 assert.equal(hits.at(-1).index,p.bars.length-2);
 assert.ok((await p.ask('show a trade opportunity')).ok);
 assert.ok((await p.ask('count retests')).ok);
 Object.assign(p.bars.at(-1),{high:99,close:99});
 await check(p,hits,1,'1 candle');
 Object.assign(p.bars.at(-1),{low:1,close:1});
 await check(p,hits,1,'1 candle');
});

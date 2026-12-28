import {test} from 'node:test';
import assert from 'node:assert/strict';
import {historyPage} from './helpers/setupHistory55.mjs';

async function pair(){
 const p=historyPage();
 const ask=async q=>{
  const result=await p.ask(q);
  assert.equal(result.ok,true,q+' — '+result.text);
  return result.text;
 };
 await ask('highlight the previous two supply retests');
 await ask('approve drawing');
 const overlay=p.layers[0];
 Object.assign(p.bars.at(-1),{high:999,low:1,close:999});
 return {...p,ask,overlay};
}

function verifyWindow(p,text,n){
 let cursor=0;
 for(const [marker,index] of [[2,194],[1,182]]){
  const window=p.bars.slice(index+1,index+n+1);
  const delta=window.at(-1).close-p.bars[index].close;
  const high=Math.max(...window.map(b=>b.high)),low=Math.min(...window.map(b=>b.low));
  const chunk=text.slice(cursor);
  const match=new RegExp('Marker '+marker+'\\b[^]*?high '+high+'\\b[^]*?low '+low+'\\b','i').exec(chunk);
  assert.ok(match,text);
  assert.doesNotMatch(match[0].slice(8),/marker [12]\b/i);
  assert.match(match[0],new RegExp('(?:change |[(])'+(delta>0?'[+]':'')+delta+'\\b','i'));
  cursor+=match.index+match[0].length;
 }
 assert.doesNotMatch(text,/999/);
 assert.equal(p.layers.length,1);
 assert.equal(p.layers[0],p.overlay);
}

test('reversed marker comparison preserves order and reruns the same pair on a horizon change',async()=>{
 const p=await pair();
 const first=await p.ask('compare markers two and one after one candle');
 assert.match(first,/Marker 1 moved 1 price unit more/i);
 verifyWindow(p,first,1);
 const later=await p.ask('what about after five candles');
 assert.match(later,/tie|equal|same|neither/i);
 verifyWindow(p,later,5);
});

test('first and other refer to the requested order even after changing horizon',async()=>{
 const p=await pair();
 await p.ask('compare markers two and one after one candle');
 await p.ask('what about after five candles');
 await p.ask('explain the first one');
 assert.match(await p.ask('why did it qualify'),/supply.*high 13.*bearish.*10/i);
 await p.ask('explain the other one');
 assert.match(await p.ask('why did it qualify'),/supply.*high 15.*bearish.*11/i);
 assert.equal(p.layers.length,1);
 assert.equal(p.layers[0],p.overlay);
});

async function four(){
 const p=historyPage(),scale=p.cx.chart.timeScale(),writes=[];
 let view={from:21,to:190};
 scale.getVisibleLogicalRange=()=>({...view});
 scale.setVisibleLogicalRange=v=>{view=v;writes.push(v);};
 await p.ask('highlight the previous four retests');
 await p.ask('approve drawing');
 return {...p,writes};
}
test('a nonadjacent subset excludes bigger moves elsewhere and restores the original view',async()=>{
 const p=await four();
 const summary=await p.ask('compare markers four and two after two candles');
 assert.match(summary.text,/Marker 2 moved 2 price units more.*Marker 4.*change 0.*Marker 2.*change -2/);
 assert.doesNotMatch(summary.text,/Marker [13]/);
 assert.match((await p.ask('zoom to the smaller move')).text,/marker 4/);
 assert.match((await p.ask('zoom to the other one')).text,/marker 2/);
 assert.equal((await p.ask('restore my chart view')).ok,true);
 assert.deepEqual(p.writes,[{from:187,to:200},{from:175,to:189},{from:21,to:190}]);
});
test('opposite signed close changes tie on distance and still allow an explicit selection',async()=>{
 const p=await four();
 const summary=await p.ask('compare markers two and three after two candles');
 assert.match(summary.text,/same distance.*change -2.*change [+]2/);
 assert.equal((await p.ask('zoom to the bigger move')).ok,false);
 assert.deepEqual(p.writes,[]);
 assert.match((await p.ask('zoom to the second one')).text,/marker 3/);
 assert.deepEqual(p.writes,[{from:178,to:192}]);
});
test('one finished window does not substitute for an unfinished window',async()=>{
 const p=await four();
 const summary=await p.ask('compare markers four and two after ten candles');
 assert.match(summary.text,/Marker 4.*pending, need 5 more candles.*Marker 2.*close change/);
 assert.equal((await p.ask('zoom to the smaller move')).ok,false);
 assert.deepEqual(p.writes,[]);
});

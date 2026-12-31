import {test} from 'node:test';
import assert from 'node:assert/strict';
import {historyPage} from './helpers/setupHistory55.mjs';

async function open(p){
 const result=await p.ask('show a trade opportunity');
 assert.ok(result.ok,result.text);
}
function checkHit(p,result,hit){
 const ago=p.bars.length-2-hit.index;
 const age=ago?ago+' completed candle'+(ago===1?'':'s')+' ago':'on the latest completed candle';
 const stamp=new Date(hit.time*1000).toISOString().slice(0,19).replace('T',' ');
 assert.ok(result.ok,result.text);
 assert.ok(result.text.includes(hit.side+' retest '+age+', '+stamp+' chart time.'),result.text);
 assert.ok(result.text.includes('close '+p.bars[hit.index].close+'.'),result.text);
}
async function walk(p,hits){
 // A count selects its newest match without describing it. Walk back and then forward.
 assert.match((await p.ask('newer')).text,/No newer retest/);
 for(let i=hits.length-2;i>=0;i--)checkHit(p,await p.ask('older'),hits[i]);
 assert.match((await p.ask('older')).text,/No older retest/);
 for(let i=1;i<hits.length;i++)checkHit(p,await p.ask('newer'),hits[i]);
 assert.match((await p.ask('newer')).text,/No newer retest/);
 assert.equal(p.layers.length,0);
}
test('All eligible prefixes agree with the independent scanner in both directions',async()=>{
 const p=historyPage(),hits=await p.expected();
 assert.equal(hits.length,30);
 await open(p);
 const summary=await p.ask('Count retests over the last 200 candles');
 assert.match(summary.text,/30 retests\. Checked 151 of 200 requested completed candles\. Demand 15, supply 15\./);
 await walk(p,hits);
});
for(const side of ['supply','demand']){
 test(side+' filter preserves the matching timestamps and ordering',async()=>{
  const p=historyPage(),hits=(await p.expected(100)).filter(hit=>hit.side===side);
  await open(p);
  const summary=await p.ask('count '+side+' retests over the last 100 candles');
  assert.ok(summary.text.includes(hits.length+' '+side+' retests. Checked 100 completed candles.'),summary.text);
  await walk(p,hits);
 });
}
test('No lookahead from later breaks or the forming candle',async()=>{
 const p=historyPage();
 const original=(await p.expected()).find(hit=>hit.index===194);
 Object.assign(p.bars[195],{high:19,close:18});
 Object.assign(p.bars[200],{high:99,low:1,close:99});
 const hits=await p.expected(20);
 assert.deepEqual(hits.find(hit=>hit.index===194),original);
 await open(p);
 const summary=await p.ask('Count retests in the last 20 bars');
 assert.ok(summary.text.includes(hits.length+' retests.'),summary.text);
 Object.assign(p.bars[200],{close:1});
 await walk(p,hits);
});
test('A retest exactly on the requested left boundary is counted once',async()=>{
 const p=historyPage();await open(p);
 for(const n of [1,5,6,20,100,151]){
  const hits=await p.expected(n);
  const result=await p.ask('Count retests over the last '+n+' candles');
  assert.ok(result.text.startsWith(hits.length+' retest'+(hits.length===1?'':'s')+'. Checked '+n+' completed candle'+(n===1?'':'s')+'.'),result.text);
 }
});

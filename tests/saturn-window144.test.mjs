import test from 'node:test';
import assert from 'node:assert/strict';
import tasks from '../assets/pet-tasks.js';
import {historyPage} from './helpers/setupHistory55.mjs';

function fixture(){
 const p=historyPage();p.state.market='nq';p.state.frame='1m';
 p.ask=q=>tasks.run(tasks.directDrawing(q,p.env),p.env);
 p.events=()=>{p.ops.length=0;p.paint();return p.ops.filter(([k])=>k==='fillText').map(([,label])=>label)};
 return p;
}
for(const command of ['plot Fibonacci then draw a trade idea then mark support and resistance',
 'Draw trade idea then plot fib and mark S/R','draw a trade setup with fibonacci and support and resistance']){
 test(command+' runs as one removable drawing',async()=>{
  const p=fixture(),r=await p.ask(command);
  assert.ok(r.ok,r.text);
  assert.match(r.text,/Fibonacci retracement.*Support and resistance/);
  assert.equal(p.layers.length,1);
  assert.ok(p.events().includes('61.8%'));assert.ok(p.events().includes('Retest'));
  assert.ok((await p.ask('remove fibonacci')).ok);
  assert.ok(!p.events().includes('61.8%'));assert.ok(p.events().includes('Retest'));
  assert.ok((await p.ask('undo Saturn drawing')).ok);assert.equal(p.layers.length,0);
 });
}
test('independent study windows use completed candles only',async()=>{
 const p=fixture();p.bars[112].high=21;p.bars.at(-1).high=8000;
 const r=await p.ask('draw trade idea then plot fibonacci over one hundred candles and draw a box around twenty candles');
 assert.ok(r.ok,r.text);assert.match(r.text,/demand 5 to 8.*Fibonacci retracement.*50% at 13 .*100 candles.*Range box.*5 to 15 .*20 candles/);
 assert.doesNotMatch(r.text,/8000/);
});
test('missing chart evidence is called out explicitly',async()=>{
 const p=fixture();
 const r=await p.ask('draw a trade idea then mark fair value gaps and draw a trendline');
 assert.ok(r.ok,r.text);assert.match(r.text,/Fair value gaps unavailable.*trend line/);
 assert.ok(p.events().includes('Retest'));
});
test('short history and invalid compound data never publish an overlay',async()=>{
 for(const alter of [p=>p.bars[115].low=NaN,p=>p.bars.splice(0,125),p=>p.cx.series.attachPrimitive=l=>{p.layers.push(l);p.bars[112].high=18;}]){
  const p=fixture();alter(p);
  const r=await p.ask('draw trade idea then plot fib over 100 candles');
  assert.equal(r.ok,false,r.text);assert.equal(p.layers.length,0);
 }
});
test('negation, duplicates and unrelated requests do not enter direct drawing',()=>{
 const p=fixture();
 for(const q of ['do not draw trade idea then plot fibonacci','draw trade idea then plot fibonacci then sell gold',
 'draw trade idea then plot fibonacci and draw fibonacci','draw trade idea and change the account','draw trade idea then plot fibonacci over 301 candles']){
  assert.equal(tasks.directDrawing(q,p.env),undefined,q);
 }
});

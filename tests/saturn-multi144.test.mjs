import test from 'node:test';
import assert from 'node:assert/strict';
import tasks from '../assets/pet-tasks.js';
import {historyPage} from './helpers/setupHistory55.mjs';

for(const [q,recipes] of [
 ['mark supply then draw a box then plot fibonacci',[['supply',50],['box',50],['fib',50]]],
 ['draw the Fib and show supply and demand then overlay resistance and support',[['fib',50],['zones',50],['sr',50]]],
 ['plot highs and lows and add fib then highlight a rectangle around the last thirty bars',[['range',50],['fib',50],['box',30]]],
 ['mark supply then draw support and resistance then plot Fibonacci over one hundred and twenty candles',[['supply',50],['sr',50],['fib',120]]],
 ['Can you plot a fib extension over fifty bars, then draw the trendline?',[['fibExtension',50],['highTrend',50]]],
 ['mark demand, draw a range box for twenty candles, plot Fibonacci retracement over the last 100 candles, and then mark S/R',[['demand',50],['box',20],['fib',100],['sr',50]]]
]){
 test(q+' creates one undoable chart layer with each requested tool',async()=>{
  const p=historyPage(),s=tasks.directDrawing(q,p.env);
  assert.deepEqual(s?.[0]?.recipes?.map(r=>[r.kind,r.count]),recipes);
  const r=await tasks.run(s,p.env);
  assert.ok(r.ok,r.text);
  assert.equal(p.layers.length,1);p.paint();
  if(recipes.some(([kind])=>kind==='fib'))assert.ok(p.ops.some(([op,text])=>op==='fillText'&&text==='61.8%'));
  if(recipes.some(([kind])=>kind==='box'))assert.ok(p.ops.some(([op])=>op==='rect'));
  if(recipes.some(([kind])=>['zones','supply','demand'].includes(kind)))assert.ok(p.ops.some(([op])=>op==='fillRect'));
  assert.ok((await tasks.run(tasks.directDrawing('undo Saturn drawing',p.env),p.env)).ok);
  assert.equal(p.layers.length,0);
 });
}
test('ambiguous, negated, mixed and duplicate multi-tool requests stay inert',()=>{
 const p=historyPage();
 for(const q of ['draw a box then do not plot Fibonacci','plot Fibonacci then sell','mark supply then plot support or Fibonacci',
  'draw Fib then add a Fibonacci retracement','draw a box and plot Fibonacci over three hundred and one bars',
  'draw the range then plot Fibonacci if price rallies','mark demand then plot Fibonacci on ETH',
  'do not draw a box then plot fib','mark supply then draw a box then plot Fibonacci?',
  'draw a box then plot fib then draw the range then mark supply then mark demand then draw the trendline'])
  assert.equal(tasks.directDrawing(q,p.env),undefined,q);
 assert.equal(p.layers.length,0);
});

import test from 'node:test';
import assert from 'node:assert/strict';
import tasks from '../assets/pet-tasks.js';
import {historyPage} from './helpers/setupHistory55.mjs';

for(const q of [
 'Mark supply and demand, then draw the trendline.',
 'mark supply and demand and draw a trend line',
 'Can you mark supply & demand zones and then draw a trendline on my chart?',
 'Saturn, highlight demand and supply, plot the trend line over 50 bars'
]){
 test(q+' paints both zones and the recent swing pair in one undoable layer',async()=>{
  const p=historyPage(),steps=tasks.directDrawing(q,p.env);
  assert.deepEqual(steps[0].recipes.map(r=>r.kind),['zones','highTrend']);
  const r=await tasks.run(steps,p.env);
  assert.ok(r.ok,r.text);assert.doesNotMatch(r.text,/approve drawing/i);
  assert.equal(p.layers.length,1);p.paint();
  assert.deepEqual(p.ops.filter(([op])=>op==='fillRect'||op==='lineTo'),[
   ['fillRect',182,85,318,3],['fillRect',185,92,315,3],['lineTo',194,87]
  ]);
  assert.ok((await tasks.run(tasks.directDrawing('undo Saturn drawing',p.env),p.env)).ok);
  assert.equal(p.layers.length,0);
 });
}
test('a generic trend line adapts to more recent swing lows but an explicit side wins',async()=>{
 const p=historyPage();p.bars[197].low=6;
 const auto=tasks.directDrawing('draw a trendline',p.env);
 assert.equal(auto[0].kind,'lowTrend');
 const r=await tasks.run(auto,p.env);assert.ok(r.ok,r.text);p.paint();
 assert.deepEqual(p.ops.find(([op])=>op==='lineTo'),['lineTo',197,94]);
 const explicit=tasks.directDrawing('draw a rectangle, then draw the trendline through swing highs',p.env);
 assert.deepEqual(explicit[0].recipes.map(r=>r.kind),['box','highTrend']);
});
test('unsupported compounds never attach a partial overlay or run an unrelated command',()=>{
 const p=historyPage();
 for(const suffix of ['then open a trade','and undo Saturn drawing','then draw a trendline over 301 bars','then draw a trendline if price falls','then mark supply and demand']){
  assert.equal(tasks.directDrawing('mark supply and demand, '+suffix,p.env),undefined,suffix);
 }
 p.bars.forEach(bar=>Object.assign(bar,{open:10,close:10,high:11,low:9}));
 assert.equal(tasks.directDrawing('mark supply and demand then draw the trendline',p.env),undefined);
 assert.equal(p.layers.length,0);
});
test('switching panels invalidates the entire group',async()=>{
 const p=historyPage(),steps=tasks.directDrawing('mark supply and demand then draw the trendline',p.env);
 p.state.activeChart=2;
 assert.equal((await tasks.run(steps,p.env)).ok,false);
 assert.equal(p.layers.length,0);
});

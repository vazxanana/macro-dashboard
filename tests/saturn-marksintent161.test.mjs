import test from 'node:test';
import assert from 'node:assert/strict';
import tasks from '../assets/pet-tasks.js';
import {historyPage} from './helpers/setupHistory55.mjs';
const draw=(p,q)=>tasks.run(tasks.directDrawing(q,p.env),p.env);
const parse=tasks.chartMarksIntent;
const list=p=>tasks.chartLocalMarks(p.env);

test('explicit Saturn drawing manager requests tolerate common speech forms',()=>{
 for(const q of ['manage Saturn drawings','show saved Saturn marks','open Saturn drawing manager','Saturn, please open the Saturn marks manager.',
  'show me Saturn’s saved drawings?', 'view my saved Saturn annotations', 'organise Saturn marks','show Saturn drawing controls'])
  assert.deepEqual(parse(q),{action:'status'},q);
});
test('other chart, trading, list, visibility, and deletion commands keep their original routes',()=>{
 for(const q of [null,{},'manage drawings','list Saturn drawings','show Saturn marks','clear Saturn drawings','remove all saved Saturn drawings',
   'show all my drawings','draw a rectangle','open Saturn drawing manager then buy','do not manage Saturn drawings','show saved Saturn marks\nsell','x'.repeat(181)])
   assert.equal(parse(q),null);
});
test('only local Saturn layers appear and targeted removal preserves later and manual marks',async()=>{
 const p=historyPage(),manual={};p.layers.push(manual);
 await draw(p,'draw a rectangle');await draw(p,'trace the last 20 closes');
 const later=p.layers.at(-1),rows=list(p);
 assert.deepEqual(rows.map(x=>x.index),[1,2]);
 assert.equal(rows[0].label,'Range box, 50 candles');
 assert.ok(rows[0].remove().ok);assert.deepEqual(p.layers,[manual,later]);
 assert.equal(rows[0].remove().ok,false);assert.equal(rows[1].remove().ok,false);
 assert.ok(list(p)[0].remove().ok);assert.deepEqual(p.layers,[manual]);
});
test('a stale manager cannot detach a different chart or a replacement at the same index',async()=>{
 const p=historyPage();await draw(p,'circle the last candle');
 const [{remove}]=list(p);
 for(const [key,value] of [['market','btc'],['frame','5m'],['activeChart',2],['ready',false]]){
  const original=p.state[key];p.state[key]=value;assert.equal(remove().ok,false);p.state[key]=original;
 }
 await draw(p,'clear Saturn drawings');await draw(p,'circle the last candle');
 assert.equal(remove().ok,false);assert.equal(p.layers.length,1);
 assert.deepEqual(tasks.chartLocalMarks(null),[]);
});
test('isolation protects all rows and rejected detach can be retried without losing the drawing',async()=>{
 const p=historyPage();await draw(p,'draw a rectangle');await draw(p,'trace the last 20 closes');
 const [{remove}]=list(p);
 await tasks.run([tasks.chartDrawingIntent('isolate drawing 1')],p.env);
 assert.ok(list(p).every(row=>row.remove===null));assert.equal(remove().ok,false);
 await tasks.run([tasks.chartDrawingIntent('show all my drawings')],p.env);
 const detach=p.cx.series.detachPrimitive;
 p.cx.series.detachPrimitive=()=>{throw Error()};
 assert.equal(list(p)[0].remove().ok,false);assert.equal(p.layers.length,2);
 p.cx.series.detachPrimitive=detach;
 assert.ok(list(p)[0].remove().ok);assert.equal(p.layers.length,1);
});
test('trade idea phrasing and Fibonacci spelling variants draw one sketch, including voice input',async()=>{
 for(const q of ['show a trade opportunity and draw fibonacci','show me a trade idea then plot fibonacci','show me a trade setup and plot fib',
  'draw trade idea then plot fibonaci','draw trade idea then plot fibonnaci','could you show me a trade idea with Fibonacci?',
  'show a trading opportunity then draw fibonnacci on this chart']){
  const p=historyPage(),expected=tasks.directDrawing('draw trade idea then plot fibonacci',p.env);
  const plan=tasks.directDrawing(q,p.env);
  assert.deepEqual(plan,expected,q);assert.equal(plan[0].kind,'tradeSketch');assert.equal(plan[0].fib,true);
  assert.deepEqual(tasks.directDrawing(tasks.spokenDrawing(q)??q,p.env),expected,q);
  const r=await tasks.run(plan,p.env);
  assert.ok(r.ok,r.text);assert.equal(p.layers.length,1);assert.ok(tasks.drawingUndo(r,p.env)().ok);
 }
});
test('standalone opportunity scans stay with the setup reader and mixed order instructions never draw',()=>{
 const p=historyPage();
 for(const q of ['show a trade opportunity','show a trade setup']){
  assert.equal(tasks.directDrawing(q,p.env),undefined);
  assert.equal((tasks.planContext(q,p.env)||tasks.plan(q))[0].kind,'setup');
 }
 for(const q of ['show me a trade idea then buy','show a trade opportunity and draw fibonacci then sell',
  'show a trade setup and cancel all orders','show a trade opportunity then plot fib and place a trade',
  'do not show a trade idea with fibonacci','show a trade opportunity and draw fibonacci on EURUSD'])
  assert.equal(tasks.directDrawing(q,p.env),undefined,q);
 assert.equal(p.layers.length,0);
});

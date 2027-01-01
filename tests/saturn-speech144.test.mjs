import test from 'node:test';
import assert from 'node:assert/strict';
import tasks from '../assets/pet-tasks.js';
import voice from '../assets/saturn-voice.js';
import {historyPage} from './helpers/setupHistory55.mjs';
const spoken=s=>tasks.spokenDrawing(voice.fix(s));
const idea='draw trade idea',fib='draw fibonacci retracement',hundred=fib+' over the last 100 candles';
for(const [q,expected] of [
 ['Draw a trayd idea, plot fib oh nachi for one hundred bars, then mark support and resistants.',[idea,hundred,'mark support and resistance']],
 ['plot fee bonacci over a hundred candles then draw a trade i dear',[hundred,idea]],
 ['Hey Saturn, please draw a traid idea with fee bo nah chee over one hundred candle sticks and mark supply demand',[idea,hundred,'mark supply and demand']],
 ['Draw a trade idea then plot Fibonacci over the last one hundred candles then draw a trent line over thirty bars',[idea,hundred,'draw a trend line over the last 30 candles']],
 ['Draw a trade idea and F I B re trace ment for one hundred and twenty bars',[idea,fib+' over the last 120 candles']],
 ['Plot fibonachi levels across one hundred bars and then draw the trade eye dear',[hundred,idea]],
 ['Draw a trade idea, then add Fibonacci over 100 bars and please draw a box around fifty candles',[idea,hundred,'draw a rectangle over the last 50 candles']]
]){
 test('voice preserves every requested chart tool and window in '+q,()=>{
  assert.equal(spoken(q),expected.join(' then '));
 });
}
test('the screenshot command recovered from fragmented ASR draws and undoes one layer',async()=>{
 const p=historyPage();
 p.state.market='nq';p.state.frame='1m';
 const q=spoken('Draw a traid i dea then plot fee bo na chi.');
 assert.equal(q,idea+' then '+fib);
 const steps=tasks.directDrawing(q,p.env);
 assert.ok(steps);
 const r=await tasks.run(steps,p.env);
 assert.ok(r.ok,r.text);
 assert.equal(p.layers.length,1);
 p.paint();
 assert.ok(p.ops.some(([op,text])=>op==='fillText'&&text==='61.8%'));
 assert.ok(p.ops.some(([op,text])=>op==='fillText'&&text==='Retest'));
 assert.ok((await tasks.run(tasks.directDrawing('undo Saturn drawing',p.env),p.env)).ok);
 assert.equal(p.layers.length,0);
});
test('ambiguous and mixed requests are never partially repaired',()=>{
 for(const q of ['Do not draw a trayd idea then plot fee bonacci','Draw a trade idea but do not plot fee bonacci',
 'draw a trade idea, plot fee bo na chi then place an order','plot fib oh nachi, buy at market','draw a traid idea and sell gold',
 'draw a trayd idea then plot fee bonacci?','should I draw a trade idea then plot fee bonacci',
 'draw a trade idea then plot fee bonacci over one hundred or fifty candles','draw a trayd idea then draw a trade idea',
 'draw a trayd idea then plot fee bonacci over three hundred and one candles','plot fee bonacci on ETH then draw a trade idea',
 'draw a trade idea, plot fee bonacci, then cancel alerts','draw a box, then sell, then draw a trayd idea',
 'draw a trade idea then plot fee bonacci then mark supply then mark demand then mark a box then draw highs and lows'])
   assert.equal(tasks.spokenDrawing(q),q);
});

import test from 'node:test';
import assert from 'node:assert/strict';
import tasks from '../assets/pet-tasks.js';
import {historyPage} from './helpers/setupHistory55.mjs';
const prompt='draw trade idea then plot fibonacci';
function chart(){
 const p=historyPage();p.state.market='nq';p.state.frame='1m';
 p.bars.forEach((b,i)=>b.time=1700000000+i*60);
 p.cx.chart.timeScale().timeToCoordinate=t=>(t-1700000000)/60;
 p.run=q=>tasks.run(tasks.directDrawing(q,p.env),p.env);
 p.render=()=>{p.ops.length=0;p.paint();return p.ops.filter(o=>o[0]==='fillText').map(o=>o[1]);};
 return p;
}
for(const q of [prompt,'Can you draw a trade idea and plot Fibonacci retracement?','draw a trade setup with fib','Draw trade idea, then add the Fibonacci levels.']){
 test(q+' draws both pieces in a single verified NQ 1m overlay',async()=>{
  const p=chart(),r=await p.run(q);
  assert.ok(r.ok,r.text);
  assert.match(r.text,/nq 1m.*demand 5 to 8.*Fibonacci retracement.*50% at 10/);
  assert.doesNotMatch(r.text,/approv|paused|planner/i);
  assert.deepEqual(p.render(),['Retest','0%','23.6%','38.2%','50%','61.8%','78.6%','100%']);
  assert.equal(p.layers.length,1);
  assert.ok((await p.run('remove fibonacci')).ok);
  assert.deepEqual(p.render(),['Retest']);
  assert.ok((await p.run('undo Saturn drawing')).ok);
  assert.equal(p.layers.length,0);
 });
}
test('no confirmed retest does not turn into a directional claim or use the live high',async()=>{
 const p=chart();p.bars.at(-2).low=9;p.bars.at(-1).high=999;
 const r=await p.run(prompt);assert.ok(r.ok,r.text);assert.match(r.text,/No confirmed retest.*Watch only.*50% at 10/);
 assert.ok(!p.render().includes('Retest'));
});
test('forming price beyond the zone clears the candidate but retains Fibonacci',async()=>{
 const p=chart();p.bars.at(-1).close=p.bars.at(-1).low=2;
 const r=await p.run(prompt);assert.ok(r.ok,r.text);assert.match(r.text,/moved past.*Fibonacci/);assert.ok(!p.render().includes('Retest'));
});
test('a trend without a confirmed pivot can draw Fibonacci alone',async()=>{
 const p=chart();p.bars.forEach((b,i)=>Object.assign(b,{open:10+i,high:11+i,low:9+i,close:10+i}));
 assert.ok((await p.run(prompt)).ok);assert.equal(p.render().length,7);assert.ok(!p.ops.some(o=>o[0]==='fillRect'));
});
test('invalid data, stale selection and synchronous chart drift leave no attached layer',async()=>{
 for(const f of [p=>p.state.market='xau',p=>p.bars.splice(0,155),p=>p.bars[180].high=NaN,
  p=>p.cx.series.attachPrimitive=l=>{p.layers.push(l);p.bars.at(-2).low=9;},
  p=>p.cx.series.attachPrimitive=l=>{p.layers.push(l);p.state.activeChart=2;}]){
   const p=chart(),s=tasks.directDrawing(prompt,p.env);f(p);
   const r=await tasks.run(s,p.env);assert.equal(r.ok,false,r.text);assert.equal(p.layers.length,0);
 }
});
test('not an order, mixed action or negated drawing',()=>{
 const p=chart();
 for(const q of ['do not '+prompt,prompt+' then place an order','why did you '+prompt+'?','draw a trade idea and buy NQ'])
   assert.equal(tasks.directDrawing(q,p.env),undefined);
});
test('partial removal from a grouped overlay retains the exact original marks',async()=>{
 const p=chart();await p.run('mark supply and demand then draw the trendline');
 const lines=()=>{p.render();return p.ops.filter(o=>o[0]==='lineTo'||o[0]==='fillRect')};
 const original=lines();assert.equal(original.length,3);
 assert.ok((await p.run('remove supply')).ok);
 assert.deepEqual(lines(),original.slice(1));
 assert.ok((await p.run('keep only the trendline')).ok);
 assert.deepEqual(lines(),original.slice(2));
 assert.ok((await p.run('remove the trendline')).ok);assert.equal(p.layers.length,0);
});
test('ambiguous and stale requests cannot remove the wrong drawing',async()=>{
 const p=chart();
 await p.run('draw a box around five candles');await p.run('draw a box around 10 candles');
 assert.equal((await p.run('remove the box')).ok,false);
 assert.equal((await p.run('remove the box and keep the trendline')).ok,false);
 const stale=tasks.directDrawing('remove all boxes',p.env);
 assert.equal(p.layers.length,2);
 await p.run('remove the latest box');assert.equal(p.layers.length,1);
 assert.equal((await tasks.run(stale,p.env)).ok,false);assert.equal(p.layers.length,1);
});

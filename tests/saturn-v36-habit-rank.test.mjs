import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {runInNewContext} from 'node:vm';
const source=readFileSync(new URL('../assets/pet-tasks.js',import.meta.url),'utf8');
const body=source.match(/function goalHabit\([^)]*\)\{[\s\S]*?\n  \}/)[0];
const habit=runInNewContext(body+'\ngoalHabit');
const home={market:'xau',frame:'1h'},a={market:'xag',frame:'30m'},b={market:'wtico',frame:'1h'},other={market:'xag',frame:'1h'};
const day=(day,...charts)=>charts.map(chart=>({...chart,day}));
const history=[...day(72,home,b),...day(90,home,b),...day(99,home,b)];
test('Goal habits count first visits on the preceding 28 days and include other destinations in the denominator',()=>{
  const charts=[...history,...day(71,home,a),...day(94,home,other,b),...day(96,home,a),...day(100,home,a),...day(101,home,a)];
  assert.deepEqual({...habit([a,b],home,charts,100)},{index:1,days:3,total:5});
  assert.equal(habit([a,b],home,[...charts,...day(98,home,other)],100),null);
});
test('Goal habits discard repeat visits and never cross midnight or count a day twice',()=>{
  const charts=[...day(95,home,b,home,b),...day(96,home,b),...day(97,home),...day(98,b)];
  assert.equal(habit([a,b],home,charts,100),null);
  assert.deepEqual({...habit([a,b],home,[...charts,...day(99,a,home,home,a,b)],100)},{index:1,days:3,total:3});
});
test('Goal habits require multiple tied choices and a strict majority',()=>{
  assert.equal(habit([b],home,history,100),null);
  assert.equal(habit([{...a,matches:2},{...b,matches:1}],home,history,100),null);
  assert.equal(habit([a,b],home,[...history,...day(80,home,a),...day(81,home,a),...day(82,home,a)],100),null);
});

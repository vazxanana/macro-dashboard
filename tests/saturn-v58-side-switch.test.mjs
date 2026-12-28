import {test} from 'node:test';
import assert from 'node:assert/strict';
import {historyPage} from './helpers/setupHistory55.mjs';

for (const [phrase,from,to,horizon,labels] of [
 ['actually, I meant demand','supply',['demand','demand'],5,['#2 high 11']],
 ['switch to supply instead','demand',['supply','supply'],5,['#2 low 9']],
 ['use both sides','supply',['demand','supply'],5,['#2 low 9']],
 ['try demand over six candles and trace both reversals','supply',['demand','demand'],6,['#1 high 15','#2 high 11']]
]){
 test('reselect and preview the corrected retests before approval — '+phrase,async()=>{
  const p=historyPage();
  p.bars[195].close=9;
  p.bars[188].close=9;
  const ask=async q=>{
   const result=await p.ask(q);
   assert.equal(result.ok,true,q+' — '+result.text);
   return result.text;
  };
  const sides=text=>Array.from(text.matchAll(/Historical (supply|demand)/g),m=>m[1]);
  const first=await ask('compare the last two '+from+' retests over five candles and trace the faster return');
  assert.deepEqual(sides(first),[from,from]);
  assert.equal(p.layers.length,0);
  const next=await ask(phrase);
  assert.deepEqual(sides(next),to);
  assert.ok(next.includes('Within '+horizon+' completed candles'));
  assert.match(next,/approve drawing/i);
  assert.equal(p.layers.length,0);
  assert.deepEqual(sides(await ask('approve drawing')),to);
  assert.equal(p.layers.length,1);
  p.paint();
  const extremes=p.ops.filter(x=>x[0]==='fillText'&&/^#\d (high|low)/.test(x[1])).map(x=>x[1]);
  assert.deepEqual(extremes,labels);
  await ask('undo Saturn drawing');
  assert.equal(p.layers.length,0);
 });
}
test('other side and undo restore the original settings and retests',async()=>{
 const p=historyPage();
 p.bars[195].close=p.bars[188].close=9;
 const original=await p.ask('compare the last two supply retests and trace the faster return');
 const other=await p.ask('Could you try the other side over six candles and trace both reversals?');
 assert.match(other.text,/6 completed candles.*Historical demand.*Trace both reversals/i);
 const restored=await p.ask('go back to the previous side');
 assert.equal(restored.text,original.text);
 assert.equal(p.layers.length,0);
 assert.match((await p.ask('approve drawing')).text,/Historical supply/);
});
test('side correction explains the difference without overwriting saved settings',async()=>{
 const p=historyPage();
 p.bars[195].close=p.bars[188].close=9;
 for(const q of ['compare the last two supply retests and trace the faster return','approve drawing','remember this reversal setup','undo Saturn drawing','run my saved reversal setup','sorry, change that to demand']){
  const r=await p.ask(q);
  assert.ok(r.ok,r.text);
 }
 assert.match((await p.ask('what did you reuse')).text,/Saved settings. supply.*This preview. demand/i);
 assert.match((await p.ask('approve drawing')).text,/Historical demand/);
 assert.match((await p.ask('show my saved reversal setup')).text,/supply/);
});
test('ambiguous side cancels approval until clarified',async()=>{
 const p=historyPage();
 p.bars[195].close=p.bars[188].close=9;
 assert.ok((await p.ask('compare the last two retests and trace both reversals')).ok);
 assert.match((await p.ask('try the other side')).text,/Choose supply or demand/);
 assert.equal((await p.ask('approve drawing')).ok,false);
 assert.equal(p.layers.length,0);
});

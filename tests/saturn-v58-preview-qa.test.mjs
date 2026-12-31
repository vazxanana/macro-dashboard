import {test} from 'node:test';
import assert from 'node:assert/strict';
import {historyPage} from './helpers/setupHistory55.mjs';

for(const [criterion,selected] of [['larger reversal',1],['faster return',2]]){
 test('preview questions preserve the '+criterion+' choice and its original deadline',async()=>{
  const p=historyPage();
  p.bars[195].close=9;
  const original=structuredClone(p.bars),existing={};
  p.layers.push(existing);
  async function ask(q,at){
   p.setNow(at);
   const answer=await p.ask(q);
   assert.equal(answer.ok,true,q+' — '+answer.text);
   assert.deepEqual(p.layers,[existing]);
   assert.deepEqual(p.bars,original);
   return answer.text;
  }
  const preview=await ask('compare the last two supply retests and trace the '+criterion,1000);
  assert.match(preview,new RegExp('trace marker '+selected,'i'));
  const why=await ask('why that one',7000);
  assert.match(why,selected===1?/marker 1.*6 price units/i:/marker 2.*candle 2/i);
  const other=await ask('what about the other one',12000);
  assert.match(other,new RegExp('marker '+(3-selected),'i'));
  const evidence=why+' '+other;
  assert.match(evidence,/6 price units/i);
  assert.match(evidence,/1 price unit\b/i);
  assert.match(evidence,/candle 5/i);
  assert.match(evidence,/candle 2/i);
  const plan=await ask('what will you draw',19000);
  assert.match(plan,new RegExp('marker '+selected,'i'));
  assert.match(await ask('how much time is left',28000),/\b3 seconds\b/i);
  p.setNow(30999);
  const receipt=await p.ask('approve drawing');
  assert.equal(receipt.ok,true,receipt.text);
  assert.equal(p.layers.length,2);
  assert.equal(p.layers[0],existing);
  p.paint();
  const labels=p.ops.filter(x=>x[0]==='fillText').map(x=>x[1]);
  assert.ok(labels.includes(selected===1?'#1 low 5':'#2 low 9'));
  assert.ok(!labels.some(label=>label.startsWith('#'+(3-selected)+' ')));
  assert.deepEqual(p.bars,original);
 });
}

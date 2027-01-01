import {test} from 'node:test';
import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
const P=createRequire(import.meta.url)('../assets/saturn-planner.js');

test('spoken and written step labels preserve the requested order without contributing periods',()=>{
  for(const prompt of [
    'Step one: add VWAP. Step two: mark demand. Step three: add EMA 20.',
    '(1) Add VWAP (2) mark demand (3) add EMA 20',
    '1. Add VWAP\n2. mark demand\n3. add EMA 20',
    '- Add VWAP\n- mark demand\n- add EMA 20',
    'First add VWAP. Next up, mark demand. Finally add EMA 20.',
    'Start with VWAP, followed by demand, finish with EMA 20',
    'Add VWAP, after that mark demand, once that’s done add EMA 20'
  ]){
    const r=P.parse(prompt);
    assert.deepEqual(r?.asks,[],prompt);
    assert.deepEqual(r.spec.items.map(P.title),['VWAP','demand zone','EMA 20'],prompt);
  }
});
test('separate supply and demand steps can bracket an indicator',()=>{
  const r=P.parse('mark supply then add VWAP then mark demand');
  assert.deepEqual(r.spec.items.map(P.title),['supply zone','VWAP','demand zone']);
});
test('a panel conflict leaves the drawing destination unresolved',()=>{
  const r=P.parse('on panel one mark demand, on panel two add VWAP');
  assert.equal(r.spec.panel,null);
  assert.deepEqual(r.asks[0].choices,[1,2]);
  assert.equal(r.asks[0].kind,'panel');
  assert.equal(P.parse('on panel one mark demand and add VWAP').spec.panel,1);
});
test('a listed order still requires leaving it out of the chart plan',()=>{
  const r=P.parse('Step one: add VWAP. Step two: mark demand. Step three: buy gold');
  assert.ok(r.asks.some(a=>a.part==='the order'));
});

import test from 'node:test';
import assert from 'node:assert/strict';
import P from '../assets/saturn-planner.js';

const frames=(r,kind)=>r.spec.items.filter(x=>x.kind===kind).map(x=>x.frame);
test('a prefix list provides source candles without switching the active chart',()=>{
  const r=P.parse('mark H4 and H1 fresh demand zones and add VWAP');
  assert.equal(r.spec.frame,null);
  assert.deepEqual(frames(r,'zone'),['4h','1h']);
  assert.ok(r.spec.items.filter(x=>x.kind==='zone').every(x=>x.pick==='fresh'));
  assert.deepEqual(frames(r,'ind'),[undefined]);
});
test('an explicit chart interval remains separate from a source list',()=>{
  const r=P.parse('on the 15m chart draw weekly and daily support and resistance');
  assert.equal(r.spec.frame,'15m');
  assert.deepEqual(frames(r,'sr'),['1w','1d']);
});
test('trailing sources apply to each adjacent drawing without crossing an instruction boundary',()=>{
  const r=P.parse('draw 5m demand then mark support, trend lines and a fib on both 4h and 1h');
  assert.deepEqual(frames(r,'zone'),['5m']);
  for(const kind of ['sr','trend','fib'])assert.deepEqual(frames(r,kind),['4h','1h']);
});
test('opposing sides merge independently on shared intervals',()=>{
  const r=P.parse('draw 4h and 1h demand and 4h and 1h supply');
  assert.deepEqual(r.spec.items.map(x=>[x.frame,x.side]),[['4h','both'],['1h','both']]);
});
test('repeated interval aliases do not duplicate the same component',()=>{
  const r=P.parse('draw H4, 4h and H1 trend lines and VWAP');
  assert.deepEqual(frames(r,'trend'),['4h','1h']);
});
test('a grouped source request cannot authorize trading',()=>{
  const r=P.parse('draw 4h and 1h demand and buy gold');
  assert.ok(r.asks.some(a=>a.part==='the order'));
});

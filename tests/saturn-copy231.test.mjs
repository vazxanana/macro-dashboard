import test from 'node:test';
import assert from 'node:assert/strict';
import tasks from '../assets/pet-tasks.js';

const panels=[{market:'xau',frame:'1h'},{market:'nq',frame:'15m'},{market:'es',frame:'5m'},{market:'btc',frame:'1h'}];
const drawings=['draw purple fibonacci','draw a blue box','mark supply and demand','mark support and resistance'];
const copy=q=>tasks.multiPanelDrawings(q,panels,0,drawings);
const step=(index,drawing)=>({index,drawing});
function rejected(q){
 const result=copy(q);
 assert.ok(typeof result?.error==='string'&&result.error.trim(),q);
 assert.equal(Object.hasOwn(result,'steps'),false,q);
}

test('different colours and destinations follow clause order with or without repeated verbs',()=>{
 const before=structuredClone({panels,drawings});
 assert.deepEqual(copy('copy the Fibonacci to Nasdaq in green and the box to panel 3 in orange'),{
  steps:[step(1,'draw green fibonacci'),step(2,'draw an orange box')]
 });
 assert.deepEqual(copy('copy the box to NQ in orange then copy the fib to NQ in green'),{
  steps:[step(1,'draw an orange box'),step(1,'draw green fibonacci')]
 });
 assert.deepEqual({panels,drawings},before);
});

test('compound subjects and separate destinations retain their boundaries',()=>{
 assert.deepEqual(copy('copy the supply and demand zones to NQ and the support and resistance to ES'),{
  steps:[step(1,drawings[2]),step(2,drawings[3])]
 });
 assert.deepEqual(copy('copy the box to NQ, the box to ES'),{
  steps:[step(1,drawings[1]),step(2,drawings[1])]
 });
});

test('a failed later clause or overlapping destination rejects the whole plan',()=>{
 for(const suffix of [' and the box to Gold',' and the box to panel 5',' then copy the box to ES in ultraviolet',
  ' and the trend line to ES',' then copy the fib to panel 2 in orange',' and the Fibonacci to all other charts',
  ' then buy gold',' then cancel orders',' then copy the box'])
  rejected('copy the Fibonacci to Nasdaq in green'+suffix);
});

test('eight expanded drawings fit, nine drawing operations fail even with only three clauses',()=>{
 const prefix='copy the box to all other charts then copy the Fibonacci to all other charts';
 assert.deepEqual(copy(prefix+' then copy the supply and demand zones to NQ and the support and resistance to ES'),{
  steps:[...[1,2,3].map(i=>step(i,drawings[1])),...[1,2,3].map(i=>step(i,drawings[0])),
   step(1,drawings[2]),step(2,drawings[3])]
 });
 rejected(prefix+' then copy the supply and demand zones to all other charts');
});

test('single or unrelated requests are left to their own routes',()=>{
 for(const q of ['copy the box to NQ','copy the supply and demand zones to Nasdaq',
  'copy the box and the Fibonacci to NQ','draw a box and Fibonacci','same on the other chart',
  'do not copy the Fibonacci to NQ and the box to ES'])
  assert.equal(copy(q),null,q);
});

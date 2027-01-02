import test from 'node:test';
import assert from 'node:assert/strict';
import tasks from '../assets/pet-tasks.js';

const panels=[{market:'xau',frame:'1h'},{market:'nq',frame:'15m'}];
const parse=(q,active=1)=>tasks.multiDrawingUndo(q,panels,active);
const step=(kind,index,plural=false)=>({index,kind,plural});
function rejected(q){
 const result=parse(q);
 assert.ok(typeof result?.error==='string'&&result.error.trim(),q);
 assert.equal(Object.hasOwn(result,'steps'),false,q);
}

test('each requested removal retains its original chart scope, ordering and plurality',()=>{
 assert.deepEqual(parse('remove the boxes from both charts and the Fibonacci from Gold'),
  {steps:[step('box',null,true),step('fib',0)]});
 assert.deepEqual(parse('remove the box on panel 2 then remove the fib from the other chart',2),
  {steps:[step('box',1),step('fib',0)]});
 assert.deepEqual(parse('remove the trend lines from NQ, the box from Gold, remove the fibs on all open charts'),
  {steps:[step('trend',1,true),step('box',0),step('fib',null,true)]});
});

test('paired drawing names stay together on either side of a clause boundary',()=>{
 assert.deepEqual(parse('remove the support and resistance from Gold and the supply and demand zones from NQ'),
  {steps:[step('sr',0),step('zones',1,true)]});
 assert.deepEqual(parse('remove the boxes from both charts then remove the support and resistance from NQ'),
  {steps:[step('box',null,true),step('sr',1)]});
});

test('eight scoped clauses fit but a ninth rejects the entire operation',()=>{
 const names=['box','Fibonacci','trend line','supply','demand','key levels','fair value gaps','liquidity maps'];
 const q=names.map(name=>'remove the '+name+' from Gold').join(', ');
 assert.deepEqual(parse(q),{steps:[
  step('box',0),step('fib',0),step('trend',0),step('supply',0),step('demand',0),
  step('levels',0,true),step('gaps',0,true),step('liquidity',0,true)
 ]});
 rejected(q+', remove the box from NQ');
});

test('unavailable panels, incomplete clauses, manual edits or unrelated actions cannot leave partial steps',()=>{
 for(const suffix of [' and',' then',',',' and the fib from NQ then',' and the Fibonacci from Bitcoin',' then remove the fib on panel 3',
  ' and the trend lines',' then remove the',' and my manual box on NQ',
  ' then draw a trend line',' and cancel orders',' then buy gold',' and the Fibonacci from NQ then close all positions'])
  rejected('remove the box from Gold'+suffix);
});

test('unrelated, single, negated and question forms do not enter the multi-removal route',()=>{
 for(const q of ['remove the box on panel 2','remove the supply and demand zones from Gold',
  'remove support and resistance from Gold','draw a box then draw Fibonacci','undo those drawings',
  'do not remove the box from Gold and the fib from NQ','remove the box from Gold and the fib from NQ?'])
  assert.equal(parse(q),null,q);
});

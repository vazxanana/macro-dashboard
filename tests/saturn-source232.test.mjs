import test from 'node:test';
import assert from 'node:assert/strict';
import tasks from '../assets/pet-tasks.js';

const panels=[{market:'xau',frame:'1h'},{market:'nq',frame:'15m'},{market:'btc',frame:'5m'},{market:'es',frame:'1h'}];
const box='draw a blue box over the last 40 candles',fib='draw purple fibonacci',levels='draw key levels';
const sources=[{source:2,drawings:[box]},{source:1,drawings:[fib,levels]}];
const parse=(q,from=sources,grid=panels)=>tasks.sourcedPanelDrawings(q,grid,from);
const step=(source,index,drawing)=>({source,index,drawing});
function rejected(q,from,grid){
 const result=parse(q,from,grid);
 assert.ok(typeof result?.error==='string'&&result.error.trim(),q);
 assert.equal(Object.hasOwn(result,'steps'),false,q);
}

test('explicit sources use the panel index, independent of source array order',()=>{
 const before=structuredClone({panels,sources});
 assert.deepEqual(parse('copy the box from Bitcoin to Nasdaq in teal'),{
  steps:[step(2,1,'draw a teal box over the last 40 candles')]
 });
 assert.deepEqual(parse('copy the Fibonacci from NQ to panel 3'),{steps:[step(1,2,fib)]});
 assert.deepEqual(parse('copy the drawings from panel 2 to Gold'),{steps:[step(1,0,fib),step(1,0,levels)]});
 assert.deepEqual({panels,sources},before);
});

test('implicit copying requires exactly one matching source among several panels',()=>{
 assert.deepEqual(parse('copy the box to Nasdaq'),{steps:[step(2,1,box)]});
 const repeated=[...sources,{source:3,drawings:['draw a box']}];
 rejected('copy the box to Nasdaq',repeated);
 assert.deepEqual(parse('copy the box from Bitcoin to Nasdaq',repeated),{steps:[step(2,1,box)]});
 assert.equal(parse('copy the box to Nasdaq',[sources[0]]),null);
});

test('missing and self-referential sources cannot fall back to another panel',()=>{
 for(const q of ['copy the box from Gold to NQ','copy the box from panel 4 to NQ',
  'copy the Fibonacci from Bitcoin to Gold','copy the box from Bitcoin to panel 3',
  'copy the drawings from panel 2 to NQ','copy the box from Bitcoin to panel 5'])
  rejected(q);
});

test('multi-copy preserves the source per clause and refuses partial plans',()=>{
 const q='copy the box from Bitcoin to Gold then copy the Fibonacci from NQ to panel 4';
 assert.deepEqual(parse(q),{steps:[step(2,0,box),step(1,3,fib)]});
 assert.deepEqual(parse('copy the box from Bitcoin to Nasdaq in teal and the Fibonacci from Nasdaq to Bitcoin in red'),{
  steps:[step(2,1,'draw a teal box over the last 40 candles'),step(1,2,'draw red fibonacci')]
 });
 rejected('copy the box from Bitcoin to Gold then copy the Fibonacci from ES to panel 3');
});

test('unrelated, negated, unsafe or question forms cannot copy marks',()=>{
 for(const q of ['draw a box on Gold','copy the box from Bitcoin to Nasdaq?',
  'do not copy the box from Bitcoin to Nasdaq','copy the box from Bitcoin to Nasdaq then buy gold',
  'copy the Fibonacci from NQ to panel 3 and cancel orders','copy the drawings from panel 2 to Gold then sell NQ'])
  assert.equal(parse(q),null,q);
});

test('a repeated source market needs the interval even when one match is the destination',()=>{
 const grid=[...panels.slice(0,3),{market:'btc',frame:'15m'}];
 const from=[...sources,{source:3,drawings:['draw a box']}];
 rejected('copy the box from Bitcoin to NQ',from,grid);
 rejected('copy the box to panel 3',from,grid);
 assert.deepEqual(parse('copy the box from Bitcoin 5m to NQ',from,grid),{steps:[step(2,1,box)]});
});

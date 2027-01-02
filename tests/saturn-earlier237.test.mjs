import test from 'node:test';
import assert from 'node:assert/strict';
import tasks from '../assets/pet-tasks.js';

const panels=[{market:'xau',frame:'1h'},{market:'nq',frame:'15m'},{market:'btc',frame:'5m'}];
const parse=(q,grid=panels)=>tasks.earlierDrawingRequest(q,grid);
function unavailable(q,grid){
 const result=parse(q,grid);
 assert.ok(result?.error,q);
 assert.equal(Object.hasOwn(result,'command'),false);
}

test('earlier and previous request the latest matching drawing and retain destination colours',()=>{
 assert.deepEqual(parse('copy the earlier box from Bitcoin to Nasdaq in teal'),{
  source:2,kind:'box',order:'latest',command:'copy the box from panel 3 to nasdaq in teal'
 });
 assert.deepEqual(parse('copy my previous Fibonacci from Nasdaq to Gold'),{
  source:1,kind:'fib',order:'latest',command:'copy the fibonacci from panel 2 to gold'
 });
});

test('original and first select the oldest source and yield a usable copy command',()=>{
 for(const [q,index] of [['copy the original box from panel 3 to panel 2',1],['repeat the first box from Bitcoin on Gold',0]]){
  const result=parse(q);
  assert.equal(result.source,2);
  assert.equal(result.kind,'box');
  assert.equal(result.order,'first');
  const drawing='draw a blue box over the last 20 candles';
  assert.deepEqual(tasks.sourcedPanelDrawings(result.command,panels,[{source:2,drawings:[drawing]}]),{
   steps:[{source:2,index,drawing}]
  });
 }
});

test('market aliases and explicit intervals must point to one distinct source and destination',()=>{
 const grid=[...panels,{market:'btc',frame:'1h'}];
 unavailable('copy the earlier box from Bitcoin to NQ',grid);
 unavailable('copy the earlier box from Nasdaq to Bitcoin',grid);
 assert.equal(parse('copy the earlier box from Bitcoin 1h to Nasdaq',grid).source,3);
 for(const q of ['copy the original box from Nasdaq to NQ','copy the first box from panel 3 to Bitcoin',
  'copy the previous box from Gold to panel 4','copy the earlier box from ES to Gold'])
  unavailable(q);
});

test('ordinary copies, negation, questions and mixed actions cannot request earlier drawings',()=>{
 for(const q of ['copy the box from Bitcoin to Nasdaq','draw a box on Gold','undo the previous drawing',
  'do not copy the earlier box from Bitcoin to Nasdaq','copy the earlier box from Bitcoin to Nasdaq?',
  'copy my previous Fibonacci from Nasdaq to Gold then buy NQ','repeat the first box from Bitcoin on Gold and cancel orders',
  'copy the earlier box from Bitcoin to Nasdaq then clear drawings'])
  assert.equal(parse(q),null,q);
});

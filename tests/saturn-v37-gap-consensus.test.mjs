import {test} from 'node:test';
import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
const {gapConsensus}=createRequire(import.meta.url)('../assets/pet-tasks.js');
const gap=(low,high,partial=false,side='up',from=1)=>Object.freeze({from,to:10,side,low,high,partial});
const result=(low,high,coverage,partial=false)=>({...gap(low,high,partial),coverage});
test('Consensus splits at price edges and tracks partial fills only where they overlap',()=>{
  const inputs=[[gap(1,12)],[gap(2,7)],[gap(4,10,true)]];
  assert.deepEqual(gapConsensus(inputs),[result(2,4,2),result(4,7,3,true),result(7,10,2,true)]);
  assert.deepEqual(gapConsensus([...inputs,[]]),[result(4,7,3,true)]);
});
test('Adjacent equal spans merge only within one active gap and preserve distinct partial status',()=>{
  assert.deepEqual(gapConsensus([[gap(1,9)],[gap(1,4)],[gap(4,6),gap(6,8,true)]]),
    [result(1,6,2),result(6,8,2,true)]);
  assert.deepEqual(gapConsensus([[gap(4,8),gap(1,4)],[gap(1,8)]]),[result(1,4,2),result(4,8,2)]);
});
test('The active chart is required, direction is respected, and outputs retain active time order',()=>{
  const down=gap(4,7,true,'down',2);
  assert.deepEqual(gapConsensus([[],[gap(1,9)],[gap(1,9)]]),[]);
  assert.deepEqual(gapConsensus([[down],[gap(1,9)]]),[]);
  assert.deepEqual(gapConsensus([[down,gap(2,3)],[gap(1,9),gap(1,9,false,'down')]]),
    [result(2,3,2),{...down,coverage:2}]);
});
test('Malformed inputs and same-side overlaps cannot inflate coverage',()=>{
  for(const invalid of [null,[],[[]],[[],[],[],[],[]],[[],null],[[gap(1,4)],[gap(1,3),gap(2,4)]],[[],[gap(3,2)]]]){
    assert.equal(gapConsensus(invalid),null);
  }
});

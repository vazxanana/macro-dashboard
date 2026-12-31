import {test} from 'node:test';
import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
const {openGaps}=createRequire(import.meta.url)('../assets/pet-tasks.js');
const bars=ranges=>ranges.map(([low,high],i)=>Object.freeze({time:i+1,low,high,open:high,close:high}));
test('Only the deepest subsequent wick trims each gap and live wicks are ignored',()=>{
  const ranges=[[8,10],[9,16],[15,17],[12,16],[13,17],[1,20]];
  assert.deepEqual(openGaps(bars(ranges),5),[{from:3,to:5,side:'up',low:10,high:12,partial:true}]);
  const down=ranges.map(([low,high])=>[21-high,21-low]);
  assert.deepEqual(openGaps(bars(down),5),[{from:3,to:5,side:'down',low:9,high:11,partial:true}]);
});
test('Full fills disappear and exact boundary contact cannot create a new gap',()=>{
  const ranges=[[8,10],[9,16],[15,17],[10,16],[13,17],[1,20]];
  assert.deepEqual(openGaps(bars(ranges),5),[]);
  assert.deepEqual(openGaps(bars(ranges.map(([low,high])=>[21-high,21-low])),5),[]);
  assert.deepEqual(openGaps(bars([[1,3],[2,4],[3,5],[4,6],[5,7],[1,10]]),5),[]);
});
test('Unfilled gaps are chronological and only the trailing completed window contributes',()=>{
  const data=bars([[1,1],[2,3],[3,4],[5,6],[6,7],[8,9],[1,10]]);
  assert.deepEqual(openGaps(data,5),[
    {from:4,to:6,side:'up',low:3,high:5,partial:false},
    {from:5,to:6,side:'up',low:4,high:6,partial:false},
    {from:6,to:6,side:'up',low:6,high:8,partial:false}
  ]);
});
test('Invalid times, prices and history lengths reject the whole result',()=>{
  const data=bars(Array(301).fill([10,10]));
  assert.deepEqual(openGaps(data,300),[]);
  for(const n of [4,301,5.5,'5'])assert.equal(openGaps(data,n),null);
  assert.equal(openGaps(data.slice(0,5),5),null);
  for(const patch of [{time:1},{open:9},{high:NaN},{low:0},{close:11}]){
    const bad=data.slice(0,6);
    bad[4]={...bad[4],...patch};
    assert.equal(openGaps(bad,5),null);
  }
});

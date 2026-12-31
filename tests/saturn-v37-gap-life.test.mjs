import {test} from 'node:test';
import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
const {gapLifecycle}=createRequire(import.meta.url)('../assets/pet-tasks.js');
const up=Object.freeze({from:4,to:10,side:'up',low:5,high:8,partial:false});
const down=Object.freeze({from:7,to:10,side:'down',low:12,high:15,partial:true});
const bars=(...ranges)=>[[10,10],...ranges].map(([low,high],i)=>({time:10+i,open:10,close:10,high,low}));
test('Gap touches and fills use the correct edges once each and follow candle order',()=>{
  const data=bars([9,12],[8,13],[5,14],[4,15],[3,17],[1,21]);
  assert.deepEqual(gapLifecycle(data,[up,down]),{to:15,partial:0,untouched:0,
    touches:[{time:11,price:12,side:'down'},{time:12,price:8,side:'up'}],
    fills:[{time:13,price:5,side:'up'},{time:14,price:15,side:'down'}]});
});
test('A single completed candle can touch and fill one gap while other gaps stay partial or untouched',()=>{
  const data=bars([5,13],[1,18]);
  const third={...up,from:10,low:2,high:4};
  assert.deepEqual(gapLifecycle(data,[up,down,third]),{to:11,partial:1,untouched:1,
    touches:[{time:11,price:8,side:'up'},{time:11,price:12,side:'down'}],
    fills:[{time:11,price:5,side:'up'}]});
});
test('Invalid snapshots, absent history or malformed completed bars cannot produce results',()=>{
  const data=bars([9,11],[9,11]);
  for(const invalid of [null,[],[null],Array(9).fill(up),[up,{...down,to:9}],
    ...[{low:0},{high:3},{side:'both'},{from:11},{partial:1}].map(p=>[{...up,...p}])]){
    assert.equal(gapLifecycle(data,invalid),null);
  }
  for(const patch of [{time:10},{high:9},{low:0},{close:Infinity}]){
    assert.equal(gapLifecycle([data[0],{...data[1],...patch},data[2]],[up]),null);
  }
  assert.equal(gapLifecycle(data.slice(1),[up]),null);
  assert.equal(gapLifecycle(data.slice(0,2),[up]),null);
  assert.equal(gapLifecycle(bars(...Array(301).fill([9,11])),[up]).untouched,1);
  assert.equal(gapLifecycle(bars(...Array(302).fill([9,11])),[up]),null);
});

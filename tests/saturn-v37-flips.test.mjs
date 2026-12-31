import {test} from 'node:test';
import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
const {levelFlips}=createRequire(import.meta.url)('../assets/pet-tasks.js');
const geometry={from:1,to:10,support:{low:6,high:7,hits:2,from:3},resistance:{low:12,high:13,hits:3,from:4}};
const bars=(...values)=>[[10],...values].map(([close,low=close,high=close],i)=>({time:10+i,open:close,close,low,high}));
test('A break needs a later touching close outside and each side confirms only once in chronological order',()=>{
  const data=bars([5,5,7],[4],[5,4,6],[4,4,7],[14,12,14],[15,13,15],[16,13,16],[10]);
  assert.deepEqual(levelFlips(data,geometry),{to:17,pending:0,crossings:[
    {time:13,price:5,side:'down'},{time:16,price:15,side:'up'}
  ]});
});
test('The opposite closing break resets pending, an inside close does not, and retries can confirm',()=>{
  const data=bars([14],[11],[14,12,14],[12],[14,13,14],[15]);
  assert.deepEqual(levelFlips(data.slice(0,4),geometry),{to:12,pending:0,crossings:[]});
  assert.deepEqual(levelFlips(data.slice(0,6),geometry),{to:14,pending:1,crossings:[]});
  assert.deepEqual(levelFlips(data,geometry),{to:15,pending:0,crossings:[{time:15,price:14,side:'up'}]});
});
test('Repeated equal levels work and the forming candle never confirms a pending flip',()=>{
  const one={...geometry,resistance:null,support:{...geometry.support,high:6}};
  const data=bars([5,5,6],[5,5,6]);
  assert.deepEqual(levelFlips(data,one),{to:11,pending:1,crossings:[]});
  assert.equal(levelFlips(bars([5,5,6],[5,5,6],[5]),one).crossings.length,1);
});
test('Only valid ordered OHLC follow-ups with an available anchor and 1 to 300 completed bars qualify',()=>{
  const full=bars(...Array(301).fill([10]));
  assert.equal(levelFlips(full,geometry).to,310);
  assert.equal(levelFlips(bars(...Array(302).fill([10])),geometry),null);
  for(const data of [bars([10]),full.slice(1),null])assert.equal(levelFlips(data,geometry),null);
  for(const patch of [{time:10},{low:0},{high:9},{open:Infinity}]){
    const bad=bars([10],[11]);
    Object.assign(bad[1],patch);
    assert.equal(levelFlips(bad,geometry),null);
  }
  for(const patch of [{to:0},{support:{low:7,high:6}},{support:null,resistance:null}])assert.equal(levelFlips(full,{...geometry,...patch}),null);
});

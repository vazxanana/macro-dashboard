import {test} from 'node:test';
import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
const {bridgeIntent}=createRequire(import.meta.url)('../assets/pet-tasks.js');

test('Bridge intent understands generic moving averages and defaults',()=>{
 for(const q of ['fill the gaps between my moving averages so no step exceeds 2x','fill gaps in moving averages','space my moving averages']){
  assert.deepEqual(bridgeIntent(q),{family:null,ratio:2,limit:8});
 }
});
test('Bridge intent respects the requested family, ratio and additions',()=>{
 for(const family of ['ema','sma','wma','hma']){
  assert.deepEqual(bridgeIntent('Space my '+family.toUpperCase()+' periods at most 1.5x apart with up to 3 additions.'),{family,ratio:1.5,limit:3});
  assert.deepEqual(bridgeIntent('fill gaps between my '+family+'s with at most 1 addition'),{family,ratio:2,limit:1});
 }
 assert.deepEqual(bridgeIntent('space my ema periods no more than 2 times apart with up to 0 additions'),{family:'ema',ratio:2,limit:0});
});
test('Bridge intent rejects extra actions and incomplete or unrelated requests',()=>{
 for(const q of [null,'','space my rsi periods','fill gaps in moving averages and delete studies','apply then space my ema periods','space my ema periods at most 1.5x apart with up to 3 additions and save','space my sma periods at most x apart']){
  assert.equal(bridgeIntent(q),null);
 }
});

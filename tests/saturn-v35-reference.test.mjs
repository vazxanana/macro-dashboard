import {test} from 'node:test';
import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
const {transferIntent}=createRequire(import.meta.url)('../assets/pet-tasks.js');

test('Reference intent recognizes explicit save and forget requests',()=>{
 assert.deepEqual(transferIntent('Remember this chart as my study reference.'),{action:'save'});
 assert.deepEqual(transferIntent('forget my study reference'),{action:'forget'});
});
test('Reference intent defaults to exact matching and supports individual constraints',()=>{
 assert.deepEqual(transferIntent('match my study reference'),{action:'match',tolerance:0,limit:8});
 assert.deepEqual(transferIntent('Match this chart to my study reference within 5 percent'),{action:'match',tolerance:5,limit:8});
 assert.deepEqual(transferIntent('match my study reference with up to 0 additions'),{action:'match',tolerance:0,limit:0});
 assert.deepEqual(transferIntent('match my study reference for EMA'),{action:'match',family:'ema',tolerance:0,limit:8});
});
test('Reference intent combines family, percentage tolerance and addition limit',()=>{
 for(const family of ['ema','sma','wma','hma']){
  assert.deepEqual(transferIntent('Match this chart to my study reference for '+family+' within 5 percent with up to 3 additions'),{action:'match',family,tolerance:5,limit:3});
 }
 assert.deepEqual(transferIntent('match my study reference within 2.5% with up to 1 addition'),{action:'match',tolerance:2.5,limit:1});
});
test('Reference intent rejects unrelated actions, partial limits and trailing commands',()=>{
 for(const q of [null,'match my study reference within 5','forget my study reference and save','match my study reference with up to 2 additions then apply','remember this chart as my study reference for EMA','do not match my study reference','match my study reference for other']){
  assert.equal(transferIntent(q),null);
 }
});

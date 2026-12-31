import {test} from 'node:test';
import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
const {balanceIntent}=createRequire(import.meta.url)('../assets/pet-tasks.js');
const base='maximize exact coverage';
const expected=(minCharts=1,minStudies=1)=>({action:'balance',minCharts,minStudies});
test('Exact coverage permits independent chart and study minimums with sensible defaults',()=>{
 assert.deepEqual(balanceIntent('Maximize exact coverage.'),expected());
 assert.deepEqual(balanceIntent(base+' across at least 3 charts'),expected(3));
 assert.deepEqual(balanceIntent(base+' with at least 10 studies'),expected(1,10));
});
test('Exact coverage accepts both minimums within the chart and study bounds',()=>{
 for(let c=1;c<=4;c++)for(let s=1;s<=11;s++){
  const text=base+' across at least '+c+(c===1?' chart':' charts')+' with at least '+s+(s===1?' study':' studies');
  assert.deepEqual(balanceIntent(text),expected(c,s));
 }
});
test('Exact coverage rejects invalid counts, unrelated instructions and chained requests',()=>{
 for(const value of ['0','-1','5','1.5','02'])assert.equal(balanceIntent(base+' across at least '+value+' charts'),null);
 for(const value of ['0','-1','12','1.5','02'])assert.equal(balanceIntent(base+' with at least '+value+' studies'),null);
 for(const text of [null,{},123,base+' then apply',base+' with at least 2 studies across at least 2 charts',
  base+' across at least 2 charts with at least 2 studies and run','do not '+base,'maximize coverage'])
  assert.equal(balanceIntent(text),null);
});

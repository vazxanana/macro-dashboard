import {test} from 'node:test';
import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
const {sharedStudyIntent}=createRequire(import.meta.url)('../assets/pet-tasks.js');
const base='Maximize shared averages with up to ';
test('Shared average budgets accept one through ninety-nine additions',()=>{
 for(const limit of [1,3,9,10,99])assert.deepEqual(sharedStudyIntent(base+limit+(limit===1?' addition.':' additions!')),{mode:'shared',limit});
 for(const invalid of ['0','100','02','-1','1.5','two'])assert.equal(sharedStudyIntent(base+invalid+' additions'),null);
});
test('Shared plan selection converts choices from 1 through 999 to zero-based indices',()=>{
 for(const n of [1,2,10,99,100,999])assert.deepEqual(sharedStudyIntent('CHOOSE SHARED PLAN '+n+'?'),{mode:'sharedChoice',index:n-1});
 for(const invalid of ['0','1000','02','-1','1.5','two'])assert.equal(sharedStudyIntent('choose shared plan '+invalid),null);
});
test('Shared study requests reject partial, negated and chained instructions',()=>{
 for(const text of [null,{},42,'','choose shared plan','maximize shared averages','do not choose shared plan 2',
  base+'2 additions then apply','choose shared plan 2 and 3','choose shared plan 2 now'])
  assert.equal(sharedStudyIntent(text),null);
});

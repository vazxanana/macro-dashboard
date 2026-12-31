import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {runInNewContext} from 'node:vm';
const source=readFileSync(new URL('../assets/pet-tasks.js',import.meta.url),'utf8');
const body=source.match(/function dueDialoguePlan\([^)]*\)\{[\s\S]*?\n  \}/)[0];
const plan=runInNewContext(body+'\ndueDialoguePlan');
const same={market:'xag',frame:'1h'},other={market:'oil',frame:'30m'};
const decide=(stops,basis=null,limit=null)=>({...plan(stops,{frame:'1h'},{basis,limit})});

test('Due planning resolves targets and incompatible intervals before asking for budget',()=>{
  for(const stops of [[],Array(5).fill(other)])assert.deepEqual(decide(stops,'period'),{need:'targets'});
  assert.deepEqual(decide([other],'period'),{need:'interval'});
  assert.deepEqual(decide([same,other],'period',2),{need:'interval'});
  for(const limit of [null,0,1.5,9])assert.deepEqual(decide([same],null,limit),{need:'budget'});
});
test('Due planning honors explicit duration and defaults to shared periods on matching frames',()=>{
  for(const basis of [null,'period'])assert.deepEqual(decide([same],basis,1),{mode:'shared',limit:1});
  assert.deepEqual(decide([same],'duration',8),{mode:'duration',limit:8});
  assert.deepEqual(decide([same,other],null,3),{mode:'duration',limit:3});
  assert.deepEqual(decide([other],null,2),{mode:'duration',limit:2});
});

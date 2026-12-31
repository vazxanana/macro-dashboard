import {test} from 'node:test';
import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
const {groupRefreshIntent}=createRequire(import.meta.url)('../assets/pet-tasks.js');
test('Refresh and change review are distinct commands',()=>{
  assert.deepEqual(groupRefreshIntent(' REFRESH my  group comparison! '),{mode:'groupRefresh'});
  assert.deepEqual(groupRefreshIntent('What changed in my groups?'),{mode:'groupChanges'});
  assert.deepEqual(groupRefreshIntent('refresh my group comparison'),{mode:'groupRefresh'});
});
test('Group refresh rejects incomplete, negated and chained requests',()=>{
  for(const input of [null,{},42,'','refresh my group','do not refresh my group comparison',
    'what changed in my groups? apply edits','refresh my group comparison then choose','what changed in my groups??'])
    assert.equal(groupRefreshIntent(input),null);
});

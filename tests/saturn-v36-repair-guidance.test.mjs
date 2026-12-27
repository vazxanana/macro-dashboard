import {test} from 'node:test';
import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
const {describeGoalRepair}=createRequire(import.meta.url)('../assets/pet-tasks.js');
test('Minimum repair guidance gives the exact preview request',()=>{
  const text=describeGoalRepair({cost:1,choices:1,plans:[{}]});
  assert.match(text,/minimum repair needs 1 addition\./);
  assert.match(text,/“repair my chart goal with up to 1 addition”/);
  assert.doesNotMatch(text,/tie/);
});
test('Equal minimum costs mention the choice count without reading out plans',()=>{
  const text=describeGoalRepair({cost:8,choices:2,plans:['private','private']});
  assert.match(text,/2 repair plans tie/);
  assert.match(text,/“repair my chart goal with up to 8 additions”/);
  assert.doesNotMatch(text,/private/);
});
test('Unavailable or invalid repair costs never prompt a preview',()=>{
  for(const options of [null,{}, {cost:0,choices:1},{cost:9,choices:1},{cost:2,choices:0},{cost:1.5,choices:2}]){
    const text=describeGoalRepair(options);
    assert.match(text,/No repair .*within 8 additions/);
    assert.doesNotMatch(text,/repair my chart goal/);
  }
});

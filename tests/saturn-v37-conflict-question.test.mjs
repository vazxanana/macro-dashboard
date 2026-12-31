import {test} from 'node:test';
import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
const {marketConflictQuestion}=createRequire(import.meta.url)('../assets/pet-tasks.js');
test('Conflicting silver instructions offer both spoken decisions',()=>{
  assert.match(marketConflictQuestion('xag'),/“include silver after all” or “keep silver excluded”/);
});
test('Unrecognized display names fall back to a parseable market ID',()=>{
  assert.match(marketConflictQuestion('nas100'),/“include nas100 after all” or “keep nas100 excluded”/);
});
test('Conflict prompts reject aliases, private text and inherited properties',()=>{
  for(const value of [null,undefined,'silver','private','constructor','__proto__',['xag']]){
    assert.equal(marketConflictQuestion(value),'');
  }
});

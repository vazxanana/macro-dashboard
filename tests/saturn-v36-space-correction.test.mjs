import {test} from 'node:test';
import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
const {spaceCorrectionIntent}=createRequire(import.meta.url)('../assets/pet-tasks.js');
test('Review and undo identify separate local chart space actions',()=>{
  assert.deepEqual(spaceCorrectionIntent('Review chart space learning here?'),{mode:'reviewSpace'});
  assert.deepEqual(spaceCorrectionIntent('UNDO last chart space choice here.'),{mode:'undoSpace'});
});
test('Local chart space corrections require explicit scope and a single action',()=>{
  for(const input of [null,{},'','review chart space learning','undo last chart space choice',
    'do not undo last chart space choice here','review chart space learning here then undo last chart space choice here'])
    assert.equal(spaceCorrectionIntent(input),null);
});

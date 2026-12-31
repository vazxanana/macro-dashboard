import {test} from 'node:test';
import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
const {describeRankedReplacements}=createRequire(import.meta.url)('../assets/pet-tasks.js');
const row={market:'xag',cost:0,reserve:0,goals:2,count:1,notes:'private'};
test('Ranked replacements retain order, name costs and show only positive reserves',()=>{
  const text=describeRankedReplacements([row,{...row,market:'xau',cost:1,reserve:1,count:2}]);
  assert.match(text,/Option 1. Silver, 0 additions for 2 due goals and 1 shared duration. Option 2. Gold, 1 addition for 2 due goals and 2 shared durations, keeping 1 free slot per chart/);
  assert.match(text,/No edits made.*“preview replacement” followed by the option number/);
  assert.doesNotMatch(text,/0 free slots|private/);
});
test('An empty result offers no selection',()=>{
  assert.match(describeRankedReplacements([]),/^No feasible replacements.*No edits made/);
});
test('Unverified results never expose raw fields or offer a preview',()=>{
  for(const rows of [null,[null],Array(5).fill(row),...[{market:'constructor'},{cost:9},{reserve:-1},{count:0},{goals:'1'}].map(p=>[row,{...row,...p}])]){
    const text=describeRankedReplacements(rows);
    assert.match(text,/could not verify/);
    assert.doesNotMatch(text,/preview|constructor|private/i);
  }
});

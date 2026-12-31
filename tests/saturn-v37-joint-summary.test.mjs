import {test} from 'node:test';
import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
const {describeJointReplacements}=createRequire(import.meta.url)('../assets/pet-tasks.js');
const missing=['xau','xag'];
const row={markets:['nas100','uk100'],cost:1,goals:3,count:2,reserve:1,title:'private'};
test('Joint replacement options report set totals and provide a numbered preview',()=>{
  const text=describeJointReplacements([row],missing);
  assert.match(text,/Joint replacements for Gold, Silver.*Option 1.*Nasdaq 100, FTSE 100, 1 addition for 3 due goals and 2 shared durations, keeping 1 free slot per chart/);
  assert.match(text,/No edits made.*“preview replacement” followed by the option number/);
  assert.doesNotMatch(text,/private/);
});
test('Show at most four ranked sets and handle no feasible set',()=>{
  const rows=['uk100','eurusd','gbpusd','wtico'].map(market=>({...row,markets:['nas100',market],reserve:0}));
  rows.push({...row,markets:['eurusd','gbpusd']});
  const text=describeJointReplacements(rows,missing);
  assert.equal(text.match(/Option [1-4]/g).length,4);
  assert.match(text,/0 free slots per chart/);
  assert.doesNotMatch(text,/Option 5/);
  assert.match(describeJointReplacements([],missing),/^No feasible replacement set.*No edits made/);
});
test('Invalid markets, cardinalities and counts never produce a selectable set',()=>{
  for(const ids of [null,['xau'],['xag','xag'],['xau','constructor']])assert.match(describeJointReplacements([row],ids),/could not verify/);
  for(const patch of [{markets:['nas100','private']},{markets:['xau','uk100']},{markets:['uk100','uk100']},
    {markets:['nas100']},{cost:9},{reserve:-1},{count:'2'},{goals:0}]){
    const text=describeJointReplacements([{...row,...patch}],missing);
    assert.match(text,/could not verify/);
    assert.doesNotMatch(text,/private|preview/);
  }
});

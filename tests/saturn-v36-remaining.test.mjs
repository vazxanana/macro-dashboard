import {test} from 'node:test';
import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
const {remainingGoals}=createRequire(import.meta.url)('../assets/pet-tasks.js');
const source={market:'xau',frame:'1h'};
const stops=[
  {market:'xag',frame:'30m',matches:3,urgent:2},
  {market:'xag',frame:'1h',matches:2,urgent:0},
  {market:'wtico',frame:'1h',matches:4,urgent:3},
  {market:'xau',frame:'4h',matches:1,urgent:1}
];
test('Remaining goals count original matches and urgent goals using exact visited pairs only',()=>{
  const receipts=[{market:'wtico',frame:'1h',added:1},{market:'xag',frame:'30m',matches:100}];
  const before=structuredClone([stops,receipts]);
  const summary=remainingGoals(stops,receipts,source);
  assert.deepEqual(summary,{remaining:[stops[1],stops[3]],covered:7,due:5,total:10,totalDue:6});
  assert.notEqual(summary.remaining[0],stops[1]);
  assert.deepEqual([stops,receipts],before);
});
test('Remaining goals cover unstarted and fully verified routes up to ten destinations',()=>{
  assert.deepEqual(remainingGoals(stops,[],source),{remaining:stops,covered:0,due:0,total:10,totalDue:6});
  const ten=['xag','wtico'].flatMap(market=>['1m','5m','15m','30m','1h'].map(frame=>({market,frame,matches:1,urgent:1})));
  assert.deepEqual(remainingGoals(ten,ten,source),{remaining:[],covered:10,due:10,total:10,totalDue:10});
  assert.equal(remainingGoals([...ten,stops[3]],[],source),null);
});
test('Remaining goals reject collisions, unknown receipts, duplicate stops and malformed counts',()=>{
  for(const receipts of [[source],[stops[0],stops[0]],[{market:'xag',frame:'4h'}],[null],null])
    assert.equal(remainingGoals(stops,receipts,source),null);
  for(const invalid of [source,{market:'unknown'},{frame:'3h'},{matches:-1},{matches:2.5},{urgent:4},{urgent:-1},{urgent:true}])
    assert.equal(remainingGoals([{...stops[0],...invalid}],[],source),null);
  assert.equal(remainingGoals([stops[1],stops[1]],[],source),null);
  assert.equal(remainingGoals(stops,[],null),null);
});

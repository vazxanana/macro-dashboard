import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {runInNewContext} from 'node:vm';
import {createRequire} from 'node:module';
const {spaceContextKey}=createRequire(import.meta.url)('../assets/pet-tasks.js');
const source=readFileSync(new URL('../assets/pet-tasks.js',import.meta.url),'utf8');
const functions=['matchingSpaceEvents','suggestSpaceGoal','usualSpaceReserve'].map(name=>source.match(new RegExp('function '+name+'\\([^)]*\\)\\{[\\s\\S]*?\\n  \\}'))[0]);
const suggest=runInNewContext(functions.join('\n')+'\nsuggestSpaceGoal',{spaceContextKey});
const now=2000000,origin={market:'xau',frame:'1h'};
const stops=[{market:'xag',frame:'1h',matches:2},{market:'eurusd',frame:'30m',matches:1}];
const vote=(reserve,limit,minGoals=2)=>({at:now,reserve,limit,minGoals,minPeriods:3,context:spaceContextKey(origin,stops,minGoals,3)});
const read=events=>structuredClone(suggest(events,origin,stops,now));
test('Budget comes from the majority reserve in only the latest five matching votes',()=>{
  const events=[vote(4,1),vote(4,6),vote(4,5),vote(4,7),vote(2,1),vote(2,2)];
  assert.deepEqual(read(events),{minGoals:2,minPeriods:3,reserve:4,limit:5});
});
test('Two matching goal contexts with majorities suppress the suggestion',()=>{
  assert.equal(read([vote(4,5),vote(4,6),vote(1,1,3),vote(1,2,3)]),null);
  assert.equal(read([vote(2,5),vote(4,6)]),null);
});
test('Mismatched contexts, expired votes and invalid budgets never qualify',()=>{
  const event=vote(4,5);
  assert.equal(read([event,{...event,minGoals:3},{...event,at:now-1800000},{...event,at:now+1},vote(4,9),vote(4,0)]),null);
  assert.equal(suggest([event,event],{...origin,frame:'30m'},stops,now),null);
});

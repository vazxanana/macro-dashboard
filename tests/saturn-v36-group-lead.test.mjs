import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {runInNewContext} from 'node:vm';
const source=readFileSync(new URL('../assets/pet-tasks.js',import.meta.url),'utf8');
const body=source.match(/function groupSpeechLead\([^)]*\)\{[\s\S]*?\n  \}/)[0];
const lead=runInNewContext(body+'\ngroupSpeechLead');
const group={count:1,goals:1,cost:1,label:'private chart'};
test('Group voice lead speaks only counts with correct singular and plural forms',()=>{
  assert.equal(lead([group]),'1 group leads with 1 common duration, 1 goal and 1 edit.');
  const tied={count:2,goals:4,cost:0};
  assert.equal(lead([tied,tied]),'2 groups tie with 2 common durations, 4 goals and 0 edits.');
  assert.ok(lead(Array(210).fill({count:11,goals:Number.MAX_SAFE_INTEGER,cost:8})).length<115);
});
test('Group voice lead rejects invalid, empty or inconsistent groups',()=>{
  for(const groups of [null,[],[null],[group,null],[group,{...group,cost:0}]])assert.equal(lead(groups),null);
  for(const invalid of [{count:0},{count:12},{count:'3'},{goals:0},{goals:Infinity},{cost:-1},{cost:9},{cost:1.2}])
    assert.equal(lead([{...group,...invalid}]),null);
});

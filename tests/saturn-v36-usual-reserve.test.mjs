import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {runInNewContext} from 'node:vm';
const source=readFileSync(new URL('../assets/pet-tasks.js',import.meta.url),'utf8');
const body=source.match(/function usualSpaceReserve\([^)]*\)\{[\s\S]*?\n  \}/)[0];
const usual=runInNewContext(body+'\nusualSpaceReserve');
const now=2000000;
const vote=(reserve,at=now,context='gold')=>({reserve,at,context});
const read=events=>structuredClone(usual(events,'gold',now));
test('Usual reserve can be recalled independently of available options',()=>{
  assert.deepEqual(read([vote(10),vote(0),vote(10)]),{reserve:10,count:2,total:3});
  assert.deepEqual(read([vote(0),vote(0)]),{reserve:0,count:2,total:2});
});
test('Only the five latest qualifying choices affect recall',()=>{
  const events=[1,1,1,1,3,3,3].map(n=>vote(n));
  events.push(vote(4,now,'silver'),vote(4,now+1),vote(11),null);
  assert.deepEqual(read(events),{reserve:3,count:3,total:5});
});
test('Recall requires a repeated strict majority inside thirty minutes',()=>{
  assert.equal(read([vote(2),vote(2),vote(4),vote(1)]),null);
  assert.equal(read([vote(2,now-1800000),vote(2)]),null);
  assert.equal(read(null),null);
});

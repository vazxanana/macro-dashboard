import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {runInNewContext} from 'node:vm';
const source=readFileSync(new URL('../assets/pet-tasks.js',import.meta.url),'utf8');
const body=source.match(/function usualSpaceReserve\([^)]*\)\{[\s\S]*?\n  \}/)[0]+'\n'+source.match(/function learnedSpaceChoice\([^)]*\)\{[\s\S]*?\n  \}/)[0];
const choose=runInNewContext(body+'\nlearnedSpaceChoice');
const now=2000000,points=[{cost:0,reserve:1},{cost:4,reserve:9},{cost:2,reserve:6}];
const event=(reserve,at=now,context='gold')=>({reserve,at,context});
const read=(votes,options=points)=>structuredClone(choose(votes,'gold',now,options));
test('Learning selects the cheapest qualifying point even if reserves differ from prior votes',()=>{
  assert.deepEqual(read([event(5),event(5),event(9)]),{index:2,reserve:5,count:2,total:3});
  assert.deepEqual(read([event(0),event(0)]),{index:0,reserve:0,count:2,total:2});
});
test('Only five recent valid votes in the same context count',()=>{
  const votes=[1,1,1,1,8,8,8].map(n=>event(n));
  votes.push(event(1,now,'silver'),event(1,now+1),event(11),null);
  assert.deepEqual(read(votes),{index:1,reserve:8,count:3,total:5});
  assert.equal(read([event(1,now-1800000),event(1)]),null);
});
test('No suggestion for divided votes, an impossible reserve or a single option',()=>{
  assert.equal(read([event(1),event(1),event(2),event(3)]),null);
  assert.equal(read([event(10),event(10)]),null);
  assert.equal(read([event(1),event(1)],[points[0]]),null);
});

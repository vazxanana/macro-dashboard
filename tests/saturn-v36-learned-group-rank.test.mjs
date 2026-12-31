import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {runInNewContext} from 'node:vm';
const source=readFileSync(new URL('../assets/pet-tasks.js',import.meta.url),'utf8');
const body=source.match(/function learnedGroupPriority\([^)]*\)\{[\s\S]*?\n  \}/)[0];
const learn=runInNewContext(body+'\nlearnedGroupPriority');
const now=2000000;
const event=(priority,at=now,context='gold')=>({priority,at,context});
const read=events=>structuredClone(learn(events,'gold',now));
test('Group ranking learns only repeated choices with a strict majority',()=>{
  assert.equal(read([event('goals')]),null);
  assert.equal(read(['goals','goals','edits','coverage'].map(p=>event(p))),null);
  assert.deepEqual(read(['goals','goals','coverage'].map(p=>event(p))),{priority:'goals',count:2,total:3});
});
test('Only the last five valid matching choices count',()=>{
  const events=['goals','goals','goals','goals','edits','edits','edits'].map(p=>event(p));
  events.push(null,event('unknown'),event('coverage',now,'silver'),event('coverage',now+1));
  assert.deepEqual(read(events),{priority:'edits',count:3,total:5});
});
test('Choices expire at thirty minutes',()=>{
  assert.equal(read([event('coverage',now-1800000),event('coverage')]),null);
  assert.deepEqual(read([event('coverage',now-1799999),event('coverage')]),{priority:'coverage',count:2,total:2});
});

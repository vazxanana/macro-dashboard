import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {runInNewContext} from 'node:vm';
const source=readFileSync(new URL('../assets/pet-tasks.js',import.meta.url),'utf8');
const body=source.match(/function sharedStudyPlan\([^)]*\)\{[\s\S]*?\n  \}/)[0];
const solve=runInNewContext(body+'\nsharedStudyPlan');
const plan=(rows,spaces,limit)=>structuredClone(solve({rows:rows.map(missing=>({missing}))},spaces,limit));
const a='EMA 10',b='SMA 30',c='HMA 5';
test('Shared study plans fill every missing copy and prioritize more labels, then fewer edits',()=>{
  const rows=[[a,b],[a,c]],spaces=[1,1];
  assert.deepEqual(plan(rows,spaces,2),[{labels:[b,c],cost:2}]);
  assert.deepEqual(plan(rows,[2,2],3),[{labels:[b,c],cost:2}]);
  assert.deepEqual(plan(rows,[2,2],4),[{labels:[a,b,c],cost:4}]);
  assert.deepEqual(spaces,[1,1]);
});
test('Shared study plans return all tied sets in first occurrence order',()=>{
  assert.deepEqual(plan([[c,a,b],[c,a,b]],[2,2],4),[
    {labels:[c,a],cost:4},{labels:[c,b],cost:4},{labels:[a,b],cost:4}
  ]);
  const eleven=Array.from({length:11},(_,i)=>'EMA '+(i+2));
  assert.equal(plan([eleven],[5],5).length,462);
  assert.deepEqual(plan([[...eleven,'EMA 13']],[5],5),[]);
});
test('Shared study plans respect per-chart space, total budget and empty inputs',()=>{
  assert.deepEqual(plan([[a],[a,b]],[0,1],2),[{labels:[b],cost:1}]);
  assert.deepEqual(plan([[a],[a]],[1,1],1),[]);
  assert.deepEqual(plan([[a],[a]],[0,2],2),[]);
  assert.deepEqual(plan([[],[]],[2,2],4),[]);
  assert.deepEqual(plan([[a]],[1],0),[]);
  assert.deepEqual(plan([[a]],[],2),[]);
});

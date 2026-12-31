import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {runInNewContext} from 'node:vm';
import {createRequire} from 'node:module';
const D=createRequire(import.meta.url)('../assets/pet-desk.js');
const source=readFileSync(new URL('../assets/pet-tasks.js',import.meta.url),'utf8');
const body=source.match(/function jointReplacementSets\([^)]*\)\{[\s\S]*?\n  \}/)[0];
const sets=runInNewContext(body+'\njointReplacementSets',{D});
const required=['xau','xag','wtico'],missing=['wtico','xag'];
const choices=['eurusd','gbpusd','usdjpy'].map(market=>({market}));
test('Joint replacement sets contain only substitutes in offered order, without permutations',()=>{
  assert.deepEqual(structuredClone(sets(required,missing,choices)),[['eurusd','gbpusd'],['eurusd','usdjpy'],['gbpusd','usdjpy']]);
});
test('Ten candidates for four missing markets yield 210 distinct sets',()=>{
  const ids=Object.keys(D.markets),needed=ids.slice(0,4);
  const result=sets(needed,needed,ids.slice(4,14).map(market=>({market})));
  assert.equal(result.length,210);
  assert.equal(new Set(result.map(row=>row.join(','))).size,210);
});
test('Missing markets must be a distinct subset and substitutes must be valid and disjoint',()=>{
  for(const invalid of [null,['xag'],['xag','xag'],['xag','eurusd']])assert.equal(sets(required,invalid,choices).length,0);
  for(const invalid of [null,[choices[0]],[...choices,choices[0]],[...choices,null],[...choices,{market:'xau'}],[...choices,{market:'gold'}]])
    assert.equal(sets(required,missing,invalid).length,0);
  assert.equal(sets(['xag','xag','wtico'],missing,choices).length,0);
});

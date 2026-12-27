import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {runInNewContext} from 'node:vm';
import {createRequire} from 'node:module';
const D=createRequire(import.meta.url)('../assets/pet-desk.js');
const source=readFileSync(new URL('../assets/pet-tasks.js',import.meta.url),'utf8');
const body=source.match(/function skipDueMarket\([^)]*\)\{[\s\S]*?\n  \}/)[0];
const skip=runInNewContext(body+'\nskipDueMarket',{D,structuredClone});
const request={mode:'solveDue',minGoals:3,minPeriods:2,limit:5,reserve:2,requiredMarkets:['xag'],excluded:['wtico'],
  compareReplacement:{market:'xag',choices:[{market:'gbpusd'}]}};
test('Skipping a market preserves constraints and clones replacement comparisons',()=>{
  const next=skip(request,'xau');
  assert.deepEqual(structuredClone(next),{...request,excluded:['wtico','xau']});
  assert.notEqual(next.compareReplacement.choices,request.compareReplacement.choices);
  assert.deepEqual(request.excluded,['wtico']);
  assert.deepEqual([...skip({mode:'solveDue',minGoals:1,minPeriods:1,limit:null},'xau').excluded],['xau']);
});
test('Required, already excluded and invalid markets cannot be skipped',()=>{
  for(const id of ['xag','wtico','gold','constructor',null])assert.equal(skip(request,id),null);
  assert.equal(skip({...request,excluded:['wtico','eurusd','gbpusd','nas100']},'xau'),null);
});
test('Rejects explicit indices and malformed solve requests',()=>{
  for(const patch of [{mode:'other'},{indices:[]},{indices:[1]},{limit:9},{requiredMarkets:['gold']},{excluded:['wtico','wtico']},{minGoals:0}])
    assert.equal(skip({...request,...patch},'xau'),null);
  assert.equal(skip(null,'xau'),null);
});

import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {runInNewContext} from 'node:vm';
const source=readFileSync(new URL('../assets/pet-tasks.js',import.meta.url),'utf8');
const functions=['verifyDueOutcome','durationCoverage'].map(name=>source.match(new RegExp('function '+name+'\\([^)]*\\)\\{[\\s\\S]*?\\n  \\}'))[0]);
const verify=runInNewContext(functions.join('\n')+'\nverifyDueOutcome');
const chart=(market,frame,ema)=>({market,frame,families:{ema,sma:[],wma:[],hma:[]}});
const reference=chart('xau','1h',[10,20]);
const visits=[chart('xag','30m',[20,40]),chart('xag','1h',[10,20])];
const stops=[{market:'oil',frame:'1h',matches:8},{market:'xag',frame:'1h',matches:2},{market:'xag',frame:'30m',matches:3}];
const bounds={minGoals:4,minPeriods:2};
test('Outcome counts only visited market and interval pairs and exact elapsed durations',()=>{
  assert.deepEqual(structuredClone(verify(reference,visits,stops,bounds)),{goals:5,shared:2,missingGoals:0,missingPeriods:0,met:true});
});
test('Outcome reflects lost goals and remaining studies without crediting approximate matches',()=>{
  const changed=[chart('xag','30m',[20,39]),visits[1]];
  assert.deepEqual(structuredClone(verify(reference,changed,stops,{minGoals:7,minPeriods:2})),
    {goals:5,shared:1,missingGoals:2,missingPeriods:1,met:false});
});
test('Missing, repeated and invalid targets or bounds cannot verify an outcome',()=>{
  for(const views of [[],[null],[visits[0],visits[0]],[chart('oil','30m',[])]])
    assert.equal(verify(reference,views,stops,bounds),null);
  assert.equal(verify(reference,visits,[...stops,stops[1]],bounds),null);
  assert.equal(verify(reference,visits,stops,{...bounds,minGoals:-1}),null);
});

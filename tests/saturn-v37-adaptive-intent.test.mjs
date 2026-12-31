import {test} from 'node:test';
import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
const {adaptiveSurveyIntent}=createRequire(import.meta.url)('../assets/pet-tasks.js');
const base='match at least three durations across three due goals';
const expected={mode:'solveDue',minPeriods:3,minGoals:3,limit:null};
test('Adaptive surveys preserve explicit inclusion and exclusion lists',()=>{
  assert.deepEqual(adaptiveSurveyIntent(base+' including silver without opening oil skipping up to two unreachable markets'),
    {...expected,requiredMarkets:['xag'],excluded:['wtico'],autoSkip:2});
  assert.deepEqual(adaptiveSurveyIntent(base+' without opening gold skipping up to 1 unreachable market!'),
    {...expected,excluded:['xau'],autoSkip:1});
});
test('Skip limits keep budget and reserve constraints',()=>{
  for(const [prefix,options] of [['',{}],[' with up to 4 additions leaving two slots free',{limit:4,reserve:2}],
    [' leaving as many slots free as possible',{maximizeReserve:true}]])
    assert.deepEqual(adaptiveSurveyIntent(base+prefix+' skipping up to THREE unreachable markets?'),{...expected,...options,autoSkip:3});
});
test('Invalid skip limits, unrelated requests and chained actions fail closed',()=>{
  const suffix=' skipping up to 1 unreachable market';
  for(const input of [null,{},base,suffix,base+'.'+suffix,base+suffix+' and apply',base+' including unknown'+suffix,
    ...['0','4','four','01','1.5'].map(n=>base+' skipping up to '+n+' unreachable markets')])
    assert.equal(adaptiveSurveyIntent(input),null);
});

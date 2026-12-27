import {test} from 'node:test';
import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
const {durationIntent}=createRequire(import.meta.url)('../assets/pet-tasks.js');
const base='Match study durations across due charts with up to ';
test('Comparing due chart durations does not request a matching plan',()=>{
 assert.deepEqual(durationIntent('COMPARE DUE CHART DURATIONS?'),{mode:'durationCompare'});
});
test('Duration matching accepts an explicit limit of 1 through 99 additions',()=>{
 for(const limit of [1,3,9,10,99])assert.deepEqual(durationIntent(base+limit+(limit===1?' addition.':' additions!')),{mode:'duration',limit});
 for(const invalid of ['0','100','02','-1','1.5','two'])assert.equal(durationIntent(base+invalid+' additions'),null);
});
test('Duration requests reject incomplete, negated and chained instructions',()=>{
 for(const text of [null,{},42,'','compare chart durations','match study durations across due charts','do not compare due chart durations',
  base+'2 additions then apply','compare due chart durations and match them','compare due chart durations now'])
  assert.equal(durationIntent(text),null);
});

import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {runInNewContext} from 'node:vm';
const source=readFileSync(new URL('../assets/companion-live.js',import.meta.url),'utf8');
const body=source.match(/function talkTimingSample\([^)]*\)\{[\s\S]*?\n\}/)[0];
const sample=runInNewContext(body+'\ntalkTimingSample');
const timing=Object.freeze({pause:250,submitted:1200.25,transcribed:1530.75});
test('Speech timing reports only the three stage durations and preserves fractional milliseconds',()=>{
 assert.deepEqual({...sample({...timing,transcript:'private'},1901)},{pause:250,transcription:330.5,reply:370.25});
 assert.deepEqual({...sample({pause:0,submitted:0,transcribed:0},0)},{pause:0,transcription:0,reply:0});
});
test('Speech timing applies the inclusive sixty-second limit to all stages together',()=>{
 const atLimit={pause:1500,submitted:2000,transcribed:4000};
 assert.deepEqual({...sample(atLimit,60500)},{pause:1500,transcription:2000,reply:56500});
 assert.equal(sample(atLimit,60500.1),null);
});
test('Speech timing rejects missing, nonnumeric, out-of-order and out-of-range values',()=>{
 for(const invalid of [null,undefined,{},0])assert.equal(sample(invalid,2000),null);
 for(const key of ['pause','submitted','transcribed'])for(const invalid of [undefined,'1',NaN,Infinity,-1])
  assert.equal(sample({...timing,[key]:invalid},2000),null);
 for(const invalid of [undefined,'2000',NaN,Infinity,1500])assert.equal(sample(timing,invalid),null);
 assert.equal(sample({...timing,pause:1501},2000),null);
 assert.equal(sample({...timing,transcribed:1200},2000),null);
});

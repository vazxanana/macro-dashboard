import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {runInNewContext} from 'node:vm';
const source=readFileSync(new URL('../assets/companion-live.js',import.meta.url),'utf8');
const body=source.match(/function playbackSummary\([^)]*\)\{[\s\S]*?\n\}/)[0];
const report=runInNewContext(body+'\nplaybackSummary');

test('Playback report uses paired totals and separate engine medians',()=>{
  const samples=Object.freeze([
    {engine:'device',ready:1000,startup:40},
    {engine:'studio',ready:500,startup:200},
    {engine:'device',ready:100,startup:60},
    {engine:'studio',ready:5000,startup:300}
  ]);
  const result=report(samples);
  assert.match(result,/speech end to player start, 870 milliseconds/i);
  assert.match(result,/device, 50 milliseconds.*studio, 250 milliseconds/i);
  assert.match(result,/does not confirm audible sound/i);
});
test('Playback report omits invalid samples without inventing values for missing engines',()=>{
  const invalid=[null,{engine:'device',ready:-10,startup:50},{engine:'studio',ready:10,startup:Infinity},
    {engine:'studio',ready:1e308,startup:1e308},{engine:'unknown',ready:1,startup:1},{engine:'device',ready:'2',startup:1}];
  for(const missing of [null,[],invalid])assert.match(report(missing),/no player start timings/i);
  const one=report([...invalid,{engine:'studio',ready:0,startup:1}]);
  assert.match(one,/player start, 1 millisecond\..*device, no samples.*studio, 1 millisecond\./i);
});
test('Playback report accepts true zero startup and resists outliers',()=>{
  const result=report([0,10000,0].map(startup=>({engine:'device',ready:123.6,startup})));
  assert.match(result,/player start, 124 milliseconds.*device, 0 milliseconds.*studio, no samples/i);
});

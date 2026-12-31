import {test} from 'node:test';
import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
const {adaptPattern}=createRequire(import.meta.url)('../assets/pet-tasks.js');
const chart=(market,frame)=>({market,frame});
const pattern={source:chart('xau','1h'),targets:[chart('xau','30m'),chart('xag','1h'),chart('wtico','30m')],limit:3,tolerance:5};
test('Adapted routes swap source markets in both directions and scale every interval exactly',()=>{
  const original=structuredClone(pattern);
  assert.deepEqual(adaptPattern(pattern,chart('xag','30m')),{
    targets:[chart('xag','15m'),chart('xau','30m'),chart('wtico','15m')],limit:3,tolerance:5
  });
  assert.deepEqual(pattern,original);
});
test('Adapted routes handle market-only and frame-only changes including daily and weekly intervals',()=>{
  assert.deepEqual(adaptPattern(pattern,chart('xag','1h')).targets,[chart('xag','30m'),chart('xau','1h'),chart('wtico','30m')]);
  assert.deepEqual(adaptPattern(pattern,chart('xau','30m')).targets,[chart('xau','15m'),chart('xag','30m'),chart('wtico','15m')]);
  const long={...pattern,source:chart('xau','1d'),targets:[chart('xag','1d'),chart('wtico','1w')]};
  assert.deepEqual(adaptPattern(long,chart('wtico','1d')).targets,[chart('xag','1d'),chart('xau','1w')]);
  assert.equal(adaptPattern(long,chart('xau','1w')),null);
});
test('Adapted routes reject duplicates, collisions, malformed settings and unavailable intervals',()=>{
  const view=chart('xag','30m');
  for(const invalid of [null,{...pattern,targets:[]},{...pattern,targets:[pattern.source]},
    {...pattern,targets:[pattern.targets[0],pattern.targets[0]]},{...pattern,targets:[chart('unknown','1h')]},
    {...pattern,source:chart('xau','3h')},{...pattern,tolerance:26},{...pattern,limit:9},{...pattern,limit:0.5}])
    assert.equal(adaptPattern(invalid,view),null);
  for(const target of [null,chart('xag','15m'),chart('unknown','1h'),chart('xag','3h')])
    assert.equal(adaptPattern(pattern,target),null);
});

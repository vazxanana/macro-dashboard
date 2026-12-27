import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {runInNewContext} from 'node:vm';
const source=readFileSync(new URL('../assets/companion-live.js',import.meta.url),'utf8');
const body=source.match(/function playbackSample\([^)]*\)\{[\s\S]*?\n\}/)[0];
const sample=runInNewContext(body+'\nplaybackSample');
const timing=Object.freeze({readyAt:1420.25,ready:420.25,transcript:'private'});
test('Playback samples distinguish both voice engines and retain only elapsed timings',()=>{
 for(const engine of ['device','studio'])assert.deepEqual({...sample(timing,engine,1500.5)},{engine,ready:420.25,startup:80.25});
 assert.deepEqual({...sample({readyAt:0,ready:0},'device',0)},{engine:'device',ready:0,startup:0});
});
test('Playback samples apply the sixty-second threshold to readiness plus startup',()=>{
 assert.equal(sample(timing,'studio',61000).startup,59579.75);
 assert.equal(sample(timing,'studio',61000.1),null);
});
test('Playback samples reject unknown engines, missing values, invalid durations and clock reversal',()=>{
 for(const engine of [null,undefined,'cloud','Device',42])assert.equal(sample(timing,engine,1500),null);
 for(const bad of [undefined,null,{},false])assert.equal(sample(bad,'studio',1500),null);
 for(const bad of [undefined,null,NaN,Infinity,'1500',-1]){
  for(const key of ['readyAt','ready'])assert.equal(sample({...timing,[key]:bad},'device',1500),null);
  assert.equal(sample(timing,'device',bad),null);
 }
 assert.equal(sample(timing,'studio',1420),null);
});

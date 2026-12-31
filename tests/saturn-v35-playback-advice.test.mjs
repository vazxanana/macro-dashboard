import {test} from 'node:test';
import assert from 'node:assert/strict';
import {runInNewContext} from 'node:vm';
import {readFileSync} from 'node:fs';
const source=readFileSync(new URL('../assets/companion-live.js',import.meta.url),'utf8');
const fn=source.match(/function playbackAdvice\(samples,deviceAvailable\)\{[\s\S]*?\n\}/)[0];
const advise=runInNewContext(fn+'\nplaybackAdvice');
const readings=(engine,...times)=>times.map(startup=>({engine,ready:1000,startup}));
const studio=readings('studio',200,500,1100);
test('Playback advice suggests a local trial only with high studio startup, availability and no contrary evidence',()=>{
 assert.match(advise(studio,true),/500 milliseconds.*unconfirmed.*use fast local voice/i);
 assert.match(advise(studio,false),/unavailable/i);
 assert.doesNotMatch(advise([...studio,...readings('device',700)],true),/use fast local voice/i);
 assert.doesNotMatch(advise(readings('studio',100,499,5000),true),/use fast local voice/i);
});
test('Playback advice compares measured startup with a 150 millisecond threshold',()=>{
 const compare=ms=>advise([...studio,...readings('device',ms,ms,ms)],true);
 assert.match(compare(650),/studio was faster.*switch back to usual playback/i);
 assert.match(compare(350),/device playback was faster.*use fast local voice/i);
 for(const ms of [351,500,649])assert.match(compare(ms),/no strong reason/i);
});
test('Playback advice rejects invalid startup samples and uses even medians independently of readiness',()=>{
 assert.match(advise([...readings('studio',500,900,-1,NaN),null,...readings('other',999)],true),/need at least three/i);
 assert.match(advise(Object.freeze(readings('studio',900,400,600,100)),true),/median studio startup, 500 milliseconds/i);
});

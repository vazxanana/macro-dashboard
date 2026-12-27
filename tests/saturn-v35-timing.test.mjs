import {test} from 'node:test';
import assert from 'node:assert/strict';
import {runInNewContext} from 'node:vm';
import {readFileSync} from 'node:fs';
const source=readFileSync(new URL('../assets/companion-live.js',import.meta.url),'utf8');
const fn=source.match(/function talkTimingSummary\(samples\)\{[\s\S]*?\n\}/)[0];
const describe=runInNewContext(fn+'\ntalkTimingSummary');
const sample=(pause,transcription,reply)=>({pause,transcription,reply});
test('Voice timings use the median complete turn rather than a sum of stage medians',()=>{
 const reply=describe(Object.freeze([sample(100,600,200),sample(100,400,1000),sample(900,400,200)]));
 assert.match(reply,/median time until the reply was ready, 1500 milliseconds.*audio playback is excluded/i);
 assert.match(reply,/pause detection 100 milliseconds.*transcription 400 milliseconds.*reply preparation 200 milliseconds.*slowest stage, transcription/i);
});
test('Voice timings average the two central readings and report stage ties',()=>{
 assert.match(describe([sample(1,200,300),sample(1,300,200)]),/501 milliseconds.*pause detection 1 millisecond,.*slowest stages, transcription and reply preparation/i);
 assert.match(describe([sample(0,0,0)]),/all stages tied/i);
});
test('Voice timings discard incomplete and invalid turns without inventing measurements',()=>{
 const bad=[null,{},sample(-5,0,1),sample(1,Infinity,3),sample(3,'4',2)];
 for(const value of [null,{},[],bad])assert.equal(describe(value),'');
 assert.equal(describe([...bad,sample(2,4,9)]),describe([sample(2,4,9)]));
});

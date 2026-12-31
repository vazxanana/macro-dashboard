import {test} from 'node:test';
import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
const {describeStudyCheckpoint}=createRequire(import.meta.url)('../assets/pet-tasks.js');
const checkpoint={
 reference:{market:'xau',frame:'1h'},targets:[{market:'xag',frame:'30m'},{market:'xau',frame:'4h'},{market:'xag',frame:'15m'}],
 index:1,limit:5,spent:3,at:10000,pausedAt:510000
};
test('Checkpoint summary reports remaining stops and budget without implying revalidation',()=>{
 const reply=describeStudyCheckpoint(checkpoint,520001);
 assert.match(reply,/paused route from gold 1h.*completed 1 of 3 stops.*remaining, gold 4h, silver 15m.*available additions, 2.*expires in 89 seconds/i);
 assert.doesNotMatch(reply,/silver 30m|verified|revalidated/i);
});
test('Checkpoint summary counts down from creation even when the route was recently paused',()=>{
 const recent={...checkpoint,pausedAt:608000};
 assert.match(describeStudyCheckpoint(recent,609000),/expires in 1 second\./i);
 assert.match(describeStudyCheckpoint(recent,609999),/less than one second/i);
 assert.match(describeStudyCheckpoint(recent,610000),/checkpoint expired/i);
});
test('Checkpoint summary handles a completed route with no remaining budget',()=>{
 assert.match(describeStudyCheckpoint({...checkpoint,index:3,spent:5},540000),/completed 3 of 3 stops.*remaining, none.*available additions, 0/i);
});

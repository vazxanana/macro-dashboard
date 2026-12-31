import {test} from 'node:test';
import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
const {describeFragile}=createRequire(import.meta.url)('../assets/pet-tasks.js');
const chart=(market,frame)=>({market,frame});
const routine=(slot,...targets)=>({slot,adapted:{targets}});
const gold=chart('xau','1h'),silver=chart('xag','30m');
const issues=[{...gold,count:3},{...silver,count:2}];
test('Navigation history separates affected routines by market and timeframe',()=>{
 const ranked=[routine(3,gold,silver),routine(2,silver),routine(1,chart('xau','4h'))];
 const reply=describeFragile(issues,ranked);
 assert.match(reply,/last 10 minutes.*gold 1h, 3 failed visits.*dependent routines, 3\..*silver 30m, 2 failed visits.*dependent routines, 3, 2\./i);
 assert.match(reply,/avoiding all these charts, 1.*current availability is unverified/i);
});
test('Navigation history avoids declaring a route usable when every routine depends on a previously failed chart',()=>{
 const reply=describeFragile(issues,[routine(1,gold),routine(2,gold)]);
 assert.match(reply,/silver 30m.*dependent routines, none.*avoiding all these charts, none.*unverified/i);
});
test('Navigation history reports an empty window without promising availability',()=>{
 assert.match(describeFragile([],[]),/no repeated navigation failures recorded in the last 10 minutes/i);
});

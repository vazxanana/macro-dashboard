import {test} from 'node:test';
import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
const {pausedFindings}=createRequire(import.meta.url)('../assets/pet-tasks.js');
const match={market:'xau',frame:'1h',matched:true,blocked:false,list:[],kept:3};
const gap={market:'xag',frame:'30m',matched:false,blocked:false,list:[{t:'ema',n:30},{t:'hma',n:18}],kept:1};
test('Paused findings list every missing period while leaving matched chart details out',()=>{
 const summary=pausedFindings([match,gap]);
 assert.match(summary,/matched 1 of 2 paused stops.*silver 30m, missing EMA 30, HMA 18/i);
 assert.doesNotMatch(summary,/gold/i);
 assert.equal(pausedFindings([match]),'Matched 1 of 1 paused stop.');
});
test('Paused findings distinguish capacity issues from unavailable period mappings',()=>{
 const summary=pausedFindings([{...gap,blocked:true},{...match,matched:false,blocked:true,kept:0}]);
 assert.match(summary,/matched 0 of 2.*silver 30m, insufficient chart space.*EMA 30, HMA 18.*gold 1h, no verified match within tolerance/i);
});

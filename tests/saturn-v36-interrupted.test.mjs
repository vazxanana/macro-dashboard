import {test} from 'node:test';
import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
const {describeInterruptedScan}=createRequire(import.meta.url)('../assets/pet-tasks.js');
const failed={market:'xag',frame:'30m'};
test('Interrupted scan separates fully checked, affected and remaining routines',()=>{
 const reply=describeInterruptedScan(failed,2,5,{ready:[{slot:1}],blocked:[2,4],remaining:[{slot:3}]});
 assert.match(reply,/verified 2 of 5 charts.*could not verify silver 30m.*routines 2 and 4 are affected.*routine 1 is fully checked.*still to check, routine 3/i);
 assert.match(reply,/retry this chart or skip the affected routines/i);
 assert.doesNotMatch(reply,/["“”]/);
});
test('Interrupted scan avoids offering to skip every routine',()=>{
 const reply=describeInterruptedScan(failed,0,2,{ready:[],blocked:[1,2],remaining:[]});
 assert.match(reply,/verified 0 of 2 charts.*routines 1 and 2 are affected.*retry/i);
 assert.doesNotMatch(reply,/skip|fully checked|still to check/i);
});
test('Interrupted scan can skip affected routines when the remaining ones are already checked',()=>{
 const reply=describeInterruptedScan(failed,2,3,{ready:[{slot:1},{slot:3}],blocked:[2],remaining:[]});
 assert.match(reply,/routines 1 and 3 are fully checked.*retry.*skip/i);
});

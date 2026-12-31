import {test} from 'node:test';
import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
const {describeRanking}=createRequire(import.meta.url)('../assets/pet-tasks.js');
const item=(slot,uses,affinity)=>({slot,uses,affinity,adapted:{targets:[{market:'xau',frame:'1h'},{market:'xag',frame:'30m'}],tolerance:2.5,limit:1}});
test('Routine ranking explains verified history before source similarity and separates budgets from live costs',()=>{
 const reply=describeRanking([item(2,3,0),item(1,2,2)]);
 assert.match(reply,/routine 2 leads.*3 verified uses from this chart.*routine 2, gold 1h, then silver 30m.*2.5% tolerance, up to 1 addition/i);
 assert.match(reply,/routine 1.*2 verified uses.*same source market and interval.*actual additions depend/i);
});
test('Routine ranking highlights all top ties and keeps brief hints free of destinations',()=>{
 const reply=describeRanking([item(3,1,1),item(1,1,1),item(4,1,0)],true);
 assert.match(reply,/routines 3 and 1 tie.*each has 1 verified use from this chart/i);
 assert.doesNotMatch(reply,/routine 4|gold|silver|addition/i);
});
test('Routine ranking explains zero-history source preference and handles unavailable routines',()=>{
 assert.match(describeRanking([item(4,0,2),item(1,0,1)],true),/routine 4 leads.*0 verified uses.*same source market and interval/i);
 assert.match(describeRanking([]),/no saved routine fits/i);
});

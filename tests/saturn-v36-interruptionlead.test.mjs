import {test} from 'node:test';
import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
const require=createRequire(import.meta.url);
const {interruptionLead}=require('../assets/companion-live.js');
const {describeInterruptedScan}=require('../assets/pet-tasks.js');
const failed={market:'wtico',frame:'30m'};
test('Interrupted scans speak only verified count and available recovery choices',()=>{
 const groups={blocked:[2],ready:[{slot:1}],remaining:[{slot:3},{slot:4}]};
 const reply=interruptionLead(describeInterruptedScan(failed,2,6,groups));
 assert.match(reply,/verified 2 of 6 charts.*retry or skip/i);
 assert.doesNotMatch(reply,/WTI|oil|30m|retry routine comparison|skip unavailable routines/i);
 assert.equal(reply.split('.').length,2);
});
test('Interrupted scans with no independent routines offer retry alone',()=>{
 const groups={blocked:[1,2,3,4],ready:[],remaining:[]};
 const reply=interruptionLead(describeInterruptedScan({market:'eurusd',frame:'4h'},0,12,groups));
 assert.match(reply,/verified 0 of 12 charts.*retry/i);assert.doesNotMatch(reply,/skip|EUR|USD/i);
});
test('Unrelated or altered interruption messages do not trigger a shortened response',()=>{
 const text=describeInterruptedScan(failed,1,2,{blocked:[1],ready:[],remaining:[]});
 for(const invalid of [null,{},'Verified 1 of 2 charts.',text+' Then run.',text.replace('1 of 2','3 of 2'),
  text.replace('is affected','is private'),text.replace('this chart.','this chart or skip the affected routines.')])
  assert.equal(interruptionLead(invalid),null);
});

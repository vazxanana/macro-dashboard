import {test} from 'node:test';
import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
const {completionLead}=createRequire(import.meta.url)('../assets/companion-live.js');
const progress='Verified 3 of 3 stops. Gold 1h, 1 added and 2 kept. Silver 30m, 0 added and 3 kept. Oil 1h, 1 added and 2 kept. Additions used, 2 of 3. Remaining, 1. Route complete.';
test('Completion lead condenses a verified route and preserves the used addition count',()=>{
 assert.equal(completionLead(progress),'Verified all 3 stops using 2 additions.');
 assert.equal(completionLead('Verified 2 of 2 stops. Additions used, 1 of 3. Remaining, 2. Route complete.'),'Verified all 2 stops using 1 addition.');
});
test('Completion lead retains caveats about deferred charts and studies without repeating commands',()=>{
 const selected=progress.slice(0,-1)+' for the selection. Charts and studies deferred. Say “restore full coverage” with a new addition limit.';
 assert.match(completionLead(selected),/3 stops.*2 additions.*charts and studies deferred\.$/);
 assert.match(completionLead(progress+' Deferred studies, EMA 20. Say “resume deferred studies” with a new addition limit.'),/studies deferred\.$/);
});
test('Completion lead stays silent for partial, failed, single-stop or inconsistent reports',()=>{
 for(const value of [null,'',progress.replace('3 of 3','2 of 3'),progress.replace('3 of 3','1 of 1'),progress.replace('Remaining, 1','Remaining, 0'),progress.replace('Route complete.','Next, Gold 4h.'),'Navigation failed. '+progress,progress+' Verification failed.',progress.replace('Oil','Error')]){
  assert.equal(completionLead(value),null);
 }
});

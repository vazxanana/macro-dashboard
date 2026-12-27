import {test} from 'node:test';
import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
const {dueApprovalLead}=createRequire(import.meta.url)('../assets/pet-tasks.js');
const step=n=>({market:'private',list:Array(n).fill({text:'private'})});
test('Due approval lead summarizes the whole preview without disclosing arbitrary details',()=>{
 const lead=dueApprovalLead([step(0),step(1),step(2),step(5)],25);
 assert.match(lead,/preview requires approval.*8 additions across 4 charts at 25% tolerance/i);
 assert.ok(lead.length<120);
 assert.doesNotMatch(lead,/private/i);
});
test('Due approval lead handles one edit, exact matching and decimal tolerances',()=>{
 assert.match(dueApprovalLead([step(1)],0),/1 addition across 1 chart\.$/);
 assert.match(dueApprovalLead([step(1)],2.75),/2\.75% tolerance/);
 assert.ok(dueApprovalLead([step(2)],0.00000012345678912345).length<120);
});
test('Due approval lead rejects malformed previews, unsafe totals and unsupported tolerances',()=>{
 for(const steps of [null,[],[null],[{}],[step(0)],[step(4),step(5)],Array(5).fill(step(1))])assert.equal(dueApprovalLead(steps,0),null);
 for(const tolerance of [-1,25.01,NaN,Infinity,'1',null])assert.equal(dueApprovalLead([step(1)],tolerance),null);
});

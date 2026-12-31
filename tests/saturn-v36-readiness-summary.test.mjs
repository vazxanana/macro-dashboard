import {test} from 'node:test';
import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
const {describeReadiness}=createRequire(import.meta.url)('../assets/pet-tasks.js');
const row=(state,urgent,stepDue)=>({state,urgent,stepDue});
test('Readiness distinguishes milestone deadlines from urgent goals, counting only ready work for urgency',()=>{
 const reply=describeReadiness([row('ready',true,false),row('ready',true,true),row('ready',false,false),row('blocked',true,true),row('finished',true,true)]);
 assert.match(reply,/ready goals, 3.*blocked, 1.*finished milestone lists, 1/i);
 assert.match(reply,/urgent among ready goals, 2, including 1 with a ready milestone due today or overdue.*goal status is unchanged/i);
});
test('Readiness hides goal names and ignores invalid states and nonboolean urgency',()=>{
 const secret='private goal';
 const clean=describeReadiness([row('ready',false,false)]);
 assert.equal(describeReadiness([{...row('ready',secret,secret),title:secret},null,row('constructor',true,true),row(secret,true,true)]),clean);
});
test('Readiness never declares a goal complete when no work is ready',()=>{
 const reply=describeReadiness([row('finished',false,false)]);
 assert.match(reply,/ready goals, 0.*goal status is unchanged/i);
 assert.doesNotMatch(reply,/goals? complete/i);
});

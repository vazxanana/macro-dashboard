import {test} from 'node:test';
import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
const {goalInterruptionLead}=createRequire(import.meta.url)('../assets/pet-tasks.js');
test('Goal interruptions identify the cause and count verified additions',()=>{
  for(const [reason,cause] of Object.entries({navigation:/reach/,partial:/incomplete/,drift:/settings/,expired:/expired/,changed:/goal setup/})){
    const lead=goalInterruptionLead(reason,1);
    assert.match(lead,cause);
    assert.match(lead,/1 verified addition\.$/);
    assert.ok(lead.length<115);
  }
  for(const count of [0,8])assert.ok(goalInterruptionLead('navigation',count).includes(count+' verified additions'));
});
test('Unknown reasons and invalid counts cannot reach speech',()=>{
  for(const reason of [null,{},'private text','constructor','__proto__'])assert.equal(goalInterruptionLead(reason,1),null);
  for(const count of [-1,9,NaN,Infinity,1.5,'2',null])assert.equal(goalInterruptionLead('drift',count),null);
});

import {test} from 'node:test';
import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
const {visitAuditIntent}=createRequire(import.meta.url)('../assets/pet-tasks.js');
const repair='repair goal chart visits with up to ';
test('Goal chart visit audit does not include a repair limit',()=>{
 assert.deepEqual(visitAuditIntent('  Audit  goal chart visits. '),{audit:true});
 assert.deepEqual(visitAuditIntent(repair+'0 additions'),{audit:true,limit:0});
});
test('Goal chart visit repairs require a budget of zero through eight additions',()=>{
 for(let limit=0;limit<=8;limit++)assert.deepEqual(visitAuditIntent(repair+limit+(limit===1?' addition':' additions')),{audit:true,limit});
 for(const invalid of ['9','02','-1','2.5','10','two'])assert.equal(visitAuditIntent(repair+invalid+' additions'),null);
});
test('Goal chart visit commands reject incomplete, negated and chained instructions',()=>{
 for(const invalid of [null,{},123,'audit goal charts','repair goal chart visits','do not audit goal chart visits',
  'audit goal chart visits then apply',repair+'2 additions and run','repair goal charts with up to 3 additions'])
  assert.equal(visitAuditIntent(invalid),null);
});

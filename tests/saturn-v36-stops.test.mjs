import {test} from 'node:test';
import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
const {routineStops}=createRequire(import.meta.url)('../assets/pet-tasks.js');
const routine=(...targets)=>({adapted:{targets}});
const a={market:'xag',frame:'4h'},b={market:'xau',frame:'15m'},c={market:'wtico',frame:'1h'};
const d={market:'xau',frame:'4h'},e={market:'xag',frame:'1h'};
test('Routine stops move the current interval first and deduplicate only identical destinations',()=>{
 const ranked=[routine(a,b,c),routine(d,{...c},e,{...a})],before=structuredClone(ranked);
 const stops=routineStops(ranked,'1h');
 assert.deepEqual(stops,[c,e,a,d,b]);assert.deepEqual(ranked,before);assert.notEqual(stops[0],c);
});
test('Routine stops preserve first-seen frame and market order when the current interval is absent',()=>{
 assert.deepEqual(routineStops([routine(a,b,c),routine(d,e)],'5m'),[a,d,b,c,e]);
 assert.deepEqual(routineStops([],'1h'),[]);
});
test('Routine stops fail closed on invalid ranked entries, identifiers and intervals',()=>{
 for(const invalid of [null,{},[null],[routine()],[routine(a,b,c,d,e)],[routine(a,null)],[routine({...a,market:'unknown'})],
  [routine({...a,market:'constructor'})],[routine({...a,frame:'2h'})]])assert.equal(routineStops(invalid,'1h'),null);
 assert.equal(routineStops([routine(a)],'hourly'),null);
});

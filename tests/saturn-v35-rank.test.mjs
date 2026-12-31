import {test} from 'node:test';
import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
const {rankRouteHabits}=createRequire(import.meta.url)('../assets/pet-tasks.js');
const source={market:'xau',frame:'1h'},now=2000000;
const event=(key,at=now,from=source)=>({at,pattern:{key,source:from,targets:[{market:'xag',frame:'30m'}],limit:3,tolerance:5}});
test('Route habits require two matching events and respect both time boundaries',()=>{
 const events=[event('old',now-1800000),event('ok',now-1799999),event('old'),event('ok'),event('future'),event('future',now+1)];
 assert.deepEqual(rankRouteHabits(events,source,now),[{pattern:events[3].pattern,count:2}]);
 assert.deepEqual(rankRouteHabits([],source,now),[]);
});
test('Route habits consider only the last six relevant events across mixed sources',()=>{
 const events=['old','old','a','b','a','a','b'].map(k=>event(k));
 events.push(event('old',now,{...source,market:'xag'}),event('old',now,{...source,frame:'5m'}));
 const result=rankRouteHabits(Object.freeze(events),source,now);
 assert.deepEqual(result.map(h=>[h.pattern.key,h.count]),[['a',3],['b',2]]);
 assert.equal(result[0].pattern,events[5].pattern);
});
test('Route habits break equal counts by latest verified occurrence',()=>{
 const events=['first','second','third','second','third','first'].map((k,i)=>event(k,now-5+i));
 assert.deepEqual(rankRouteHabits(events,source,now).map(h=>h.pattern.key),['first','third','second']);
});

import {test} from 'node:test';
import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
const {routeLessons}=createRequire(import.meta.url)('../assets/pet-tasks.js');
const now=2000000,key='gold-silver';
const event=(issue,value,at=now,route=key)=>({at,key:route,issue,value});
test('Route lessons rank by count then recency and retain the largest numeric requirement',()=>{
 const events=[event('budget',5),event('drift',9),event('tolerance',2.5),event('budget',2),event('tolerance',4.75),event('drift',1)];
 assert.deepEqual(routeLessons(Object.freeze(events),key,now),[
  {issue:'drift',count:2,value:null},{issue:'tolerance',count:2,value:4.75},{issue:'budget',count:2,value:5}
 ]);
});
test('Route lessons reset on matching successful completion and skip stale or future events',()=>{
 const events=[event('budget',9,now-1800000),event('partial',0,now-1799999),event('budget',1),event('success',0,now,'other'),event('partial',2),event('success',0,now+1)];
 assert.deepEqual(routeLessons(events,key,now),[{issue:'partial',count:2,value:null}]);
 assert.deepEqual(routeLessons([...events,event('success'),event('partial')],key,now),[]);
});
test('Route lessons limit the window to six events for one route and ignore invalid numeric values',()=>{
 const events=[event('budget',10),event('budget','8'),event('drift'),event('budget',NaN),event('budget',0),event('partial'),event('drift'),event('partial',1,now,'other')];
 assert.deepEqual(routeLessons(events,key,now),[{issue:'budget',count:3,value:0},{issue:'drift',count:2,value:null}]);
});

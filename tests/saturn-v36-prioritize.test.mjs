import {test} from 'node:test';
import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
const {prioritizeChecks}=createRequire(import.meta.url)('../assets/pet-tasks.js');
const a={market:'xau',frame:'1h'},b={market:'xag',frame:'1h'},c={market:'xau',frame:'4h'},d={market:'wtico',frame:'15m'};
const stops=Object.freeze([a,b,c,d]);
test('Priority checks use supplied issue order, matching both market and timeframe',()=>{
 const issues=Object.freeze([{...d,count:2},{...c,count:5}]);
 const result=prioritizeChecks(stops,issues);
 assert.deepEqual(result,[d,c,a,b]);assert.equal(result[0],d);
 assert.deepEqual(stops,[a,b,c,d]);assert.deepEqual(issues,[{...d,count:2},{...c,count:5}]);
});
test('Priority checks ignore repeated reports and charts outside the route',()=>{
 const issues=[{...b,count:3},{...b,count:2},{market:'xag',frame:'5m',count:1},{market:'eurusd',frame:'1h',count:4}];
 assert.deepEqual(prioritizeChecks(stops,issues),[b,a,c,d]);
});
test('Priority checks preserve untouched schedules and empty routes',()=>{
 assert.deepEqual(prioritizeChecks(stops,[]),stops);
 assert.deepEqual(prioritizeChecks([],[{...a,count:1}]),[]);
});

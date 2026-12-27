import {test} from 'node:test';
import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
const {describeRouteHabits}=createRequire(import.meta.url)('../assets/pet-tasks.js');
const source={market:'xau',frame:'15m'},silver={market:'xag',frame:'1h'},oil={market:'wtico',frame:'4h'};
const first={pattern:{source,targets:[silver,oil],limit:2,tolerance:5},count:3};
const second={pattern:{source:oil,targets:[source],limit:1,tolerance:0},count:1};
test('Route descriptions preserve ranked destinations, limits, tolerance and observations',()=>{
 const ranked=[first,second],before=structuredClone(ranked);
 const text=describeRouteHabits(ranked);
 assert.match(text,/Route 1\. From Gold 15m to Silver 1h then WTI oil 4h\. Up to 2 additions, 5 percent tolerance\. Seen 3 times\./);
 assert.match(text,/Route 2\. From WTI oil 4h to Gold 15m\. Up to 1 addition, 0 percent tolerance\. Seen once\./);
 assert.doesNotMatch(text,/tie for most frequent/i);assert.deepEqual(ranked,before);
});
test('Route descriptions distinguish joint leaders from lower ranked ties',()=>{
 assert.match(describeRouteHabits([first,{...second,count:3}]),/first 2 routes tie for most frequent/i);
 assert.doesNotMatch(describeRouteHabits([first,second,{...second,pattern:{...second.pattern,limit:0}}]),/tie for most frequent/i);
});
test('Route descriptions report missing observations without suggesting an action',()=>{
 assert.equal(describeRouteHabits([]),'No route habits recorded.');
});

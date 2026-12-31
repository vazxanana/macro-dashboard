import {test} from 'node:test';
import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
const {describeDueGroups}=createRequire(import.meta.url)('../assets/pet-tasks.js');
const stops=['1m','5m','15m','30m','1h','4h'].map((frame,i)=>({market:i?'xag':'xau',frame,matches:1}));
const group={indices:[0,2],count:3,goals:2,cost:1};
test('Due group summary distinguishes projected coverage and costs and retains option order',()=>{
 const reply=describeDueGroups([group,{...group,indices:[3,1]}],stops);
 assert.match(reply,/2 groups tie.*common durations after the plan, 3.*goals covered, 2.*additions needed, 1.*option 1, gold 1m, silver 15m.*option 2, silver 30m, silver 5m/i);
});
test('Due group summary limits tied lists to ten options and handles empty results',()=>{
 const groups=[];
 for(let i=0;i<6;i++)for(let j=i+1;j<6;j++)groups.push({...group,indices:[i,j]});
 const reply=describeDueGroups(groups,stops);
 assert.match(reply,/15 groups tie.*first 10.*option 10,/i);
 assert.doesNotMatch(reply,/option 11/i);
 assert.match(describeDueGroups([],stops),/no feasible/i);
});
test('Due group summary does not echo unsupported metadata or inconsistent totals',()=>{
 for(const patch of [{indices:[0,0]},{indices:[0,10]},{goals:5},{cost:'private'},{count:-1}]){
  assert.match(describeDueGroups([{...group,...patch}],stops),/could not verify/i);
 }
 assert.match(describeDueGroups([group],[{...stops[0],frame:'private'},...stops.slice(1)]),/could not verify/i);
});

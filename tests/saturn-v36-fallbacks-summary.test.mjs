import {test} from 'node:test';
import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
const {describeSolveFallbacks}=createRequire(import.meta.url)('../assets/pet-tasks.js');
const byGoals={count:1,goals:5,cost:1},byPeriods={count:4,goals:3,cost:0};
test('Fallback summary identifies both commands and their separate projected results',()=>{
 const reply=describeSolveFallbacks({byGoals,byPeriods});
 assert.match(reply,/“keep the goal minimum” for 1 shared duration across 5 goals with 1 addition\./i);
 assert.match(reply,/“keep the duration minimum” for 4 shared durations across 3 goals with 0 additions.*settings are unchanged/i);
});
test('Fallback summary offers only achievable alternatives',()=>{
 const reply=describeSolveFallbacks({byGoals:null,byPeriods});
 assert.match(reply,/keep the duration minimum/i);
 assert.doesNotMatch(reply,/keep the goal minimum/i);
 assert.match(describeSolveFallbacks({byGoals:null,byPeriods:null}),/neither minimum.*unchanged/i);
});
test('Fallback summary rejects invalid outcomes without offering commands',()=>{
 for(const patch of [{count:0},{goals:-1},{cost:9},{count:'private'}]){
  assert.match(describeSolveFallbacks({byGoals,byPeriods:{...byPeriods,...patch}}),/could not verify/i);
 }
});

import {test} from 'node:test';
import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
const {selectPresetBudget}=createRequire(import.meta.url)('../assets/pet-tasks.js');
const items=Object.freeze([5,3,4,2,1].map(slot=>Object.freeze({slot,cost:[0,6,3,3,2,1][slot]})));
test('Preset budgets maximize count, minimize total and favor lower slot numbers on ties',()=>{
  assert.deepEqual(selectPresetBudget(items,7),{slots:[2,4,5],cost:6});
  assert.deepEqual(selectPresetBudget(items,30),{slots:[1,2,3,4,5],cost:15});
  assert.deepEqual(selectPresetBudget(items,1),{slots:[5],cost:1});
});
test('Required slots are mandatory even if another combination would fit more presets',()=>{
  assert.deepEqual(selectPresetBudget(items,7,1),{slots:[1,5],cost:7});
  assert.deepEqual(selectPresetBudget(items,6,3),{slots:[3,4,5],cost:6});
  assert.equal(selectPresetBudget(items,5,1),null);
  assert.equal(selectPresetBudget(items.slice(0,2),30,1),null);
  assert.equal(selectPresetBudget([{slot:1,cost:31}],30),null);
});
test('Invalid slots, prices or budgets never produce partial results',()=>{
  for(const bad of [null,[],[null],[...items,items[0]],[items[0],items[0]],...[{slot:0},{slot:6},{slot:'1'},{cost:0},{cost:-1},{cost:1.5}].map(p=>[{slot:1,cost:1,...p}])]){
    assert.equal(selectPresetBudget(bad,5),null);
  }
  for(const budget of [0,31,1.5,'1'])assert.equal(selectPresetBudget(items,budget),null);
  for(const required of [0,6,1.5,'1'])assert.equal(selectPresetBudget(items,7,required),null);
});

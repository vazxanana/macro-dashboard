import {test} from 'node:test';
import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
const {presetBundleRecipes}=createRequire(import.meta.url)('../assets/pet-tasks.js');
const parts=[{type:'ema',period:10,weight:60},{type:'sma',period:20,weight:40}];
const blend={kind:'blend',count:20,parts};
const box={kind:'box',count:20};
const store=new Map([[1,blend],[2,box],[3,{...blend,parts:parts.slice().reverse()}],[4,{...box,high:10}]]);
test('Bundle copies normalized recipes in requested order without retaining references',()=>{
  const recipes=presetBundleRecipes([4,3],store);
  assert.deepEqual(recipes,[{do:'chartDrawing',...box},{do:'chartDrawing',...blend,parts:parts.slice().reverse()}]);
  assert.notEqual(recipes[1].parts[0],parts[1]);
});
test('Normalized duplicates and reversed blends invalidate the whole bundle',()=>{
  assert.equal(presetBundleRecipes([1,2,3],store),null);
  assert.equal(presetBundleRecipes([2,4],store),null);
});
test('Invalid slots, missing presets and unsupported stores fail safely',()=>{
  for(const slots of [null,[],[1],[1,1],[1,5],[0,1],[1,6],[1,'2'],[1,2.5],[1,2,3,4,5,6]])assert.equal(presetBundleRecipes(slots,store),null);
  assert.equal(presetBundleRecipes([1,2],{}),null);
  assert.equal(presetBundleRecipes([1,2],new Map([[1,box],[2,{kind:'unknown'}]])),null);
});

import {test} from 'node:test';
import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
import {readFileSync} from 'node:fs';
import {runInNewContext} from 'node:vm';
const {bridgeSnapshot,reverseRouteSteps}=createRequire(import.meta.url)('../assets/pet-tasks.js');
const source=readFileSync(new URL('../assets/pet-tasks.js',import.meta.url),'utf8');
const body=source.match(/function partialRouteEntry\([^)]*\)\{[\s\S]*?\n  \}/)[0];
const entry=runInNewContext(body+'\npartialRouteEntry',{reverseRouteSteps});
function view(indicators){
  const state={market:'xau',frame:'1h',ready:true,layout:1,activeChart:1,indicators};
  const snapshot=bridgeSnapshot(state),panel='[1,1]';
  return {...snapshot,state,panel,key:panel+snapshot.fingerprint};
}
const before=view(['rsi 14']),actual=view(['rsi 14','ema 10']),after=view(['rsi 14','ema 10','hma 20']);
const step={market:'xau',frame:'1h',before:before.key,after:after.key,list:[{t:'hma',n:20},{t:'ema',n:10}]};
const delta={done:[step.list[1]],remaining:[step.list[0]]};
test('Partial entry keeps only verified additions and reverses to the original chart',()=>{
  const result=structuredClone(entry(step,actual,delta));
  assert.deepEqual(result,{...step,after:actual.key,list:delta.done});
  assert.equal(reverseRouteSteps([result])[0].after,before.key);
});
test('Partial entry rejects unapproved changes, missing original studies or wrong charts',()=>{
  for(const wrong of [null,before,after,view(['ema 10']),view(['rsi 14','sma 20']),{...actual,market:'xag'},{...actual,panel:'[1,null]'}])
    assert.equal(entry(step,wrong,delta),null);
});
test('Partial entry needs an exact, nonempty partial split of the approved list',()=>{
  for(const bad of [null,{done:[],remaining:step.list},{done:step.list,remaining:[]},{...delta,remaining:delta.done},
    {...delta,remaining:[{t:'ema',n:99}]}])assert.equal(entry(step,actual,bad),null);
  assert.equal(entry({...step,after:actual.key},actual,delta),null);
});

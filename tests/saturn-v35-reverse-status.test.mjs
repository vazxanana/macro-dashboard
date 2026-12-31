import {test} from 'node:test';
import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
const {bridgeSnapshot,reversalStatus}=createRequire(import.meta.url)('../assets/pet-tasks.js');
function view(indicators,layout=1,activeChart=1){
 const state={market:'Gold',frame:'1h',ready:true,indicators,layout,activeChart};
 const snapshot=bridgeSnapshot(state),panel=JSON.stringify([layout,activeChart]);
 return {...snapshot,state,panel,key:panel+snapshot.fingerprint};
}
const before=view(['EMA 20','EMA 50','RSI 14']),after=view(['EMA 20','RSI 14']);
const step={market:'xau',frame:'1h',before:before.key,after:after.key,list:[{t:'ema',n:50}]};
test('Reversal status accepts exact restoration and distinguishes unchanged and unexpected results',()=>{
 assert.equal(reversalStatus(step,before),'unchanged');
 assert.equal(reversalStatus(step,view(['RSI 14','EMA 20'])),'restored');
 for(const invalid of [null,{},view(['EMA 20']),view(['EMA 20','RSI 14','RSI 14']),view(['EMA 20','RSI 15'])])
  assert.equal(reversalStatus(step,invalid),'unexpected');
});
test('Reversal status rechecks live labels, market, interval, readiness and panel identity against the recorded key',()=>{
 for(const change of [{indicators:['EMA 20']},{market:'silver'},{frame:'4h'},{ready:false},{layout:2},{activeChart:2}])
  assert.equal(reversalStatus(step,{...after,state:{...after.state,...change}}),'unexpected');
 assert.equal(reversalStatus({...step,market:'xag'},after),'unexpected');
 assert.equal(reversalStatus(step,{...after,key:before.key}),'unexpected');
});
test('Reversal status rejects invalid panels even with internally matching keys',()=>{
 for(const [layout,index] of [[0,1],[2,1],[2,null],[2,3],[5,1],[1,0],[2,1.5],[null,3]]){
  const a=view(before.state.indicators,layout,index),b=view(after.state.indicators,layout,index);
  assert.equal(reversalStatus({...step,before:a.key,after:b.key},b),'unexpected');
 }
});

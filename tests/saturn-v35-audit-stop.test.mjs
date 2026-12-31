import {test} from 'node:test';
import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
const {routeAuditStop,bridgeSnapshot}=createRequire(import.meta.url)('../assets/pet-tasks.js');
function chart(frame,...indicators){
  const state={ready:true,market:'silver',frame,indicators};
  return {...bridgeSnapshot(state),state};
}
const source=chart('1h','EMA 20','SMA 10');

test('Stop audit reuses tolerated periods and leaves unrelated studies untouched',()=>{
  const view=chart('30m','EMA 42','SMA 20','RSI 14','EMA 45');
  const original=JSON.stringify(view);
  assert.deepEqual(routeAuditStop(source,view,5),{matched:true,list:[],kept:2,blocked:false});
  assert.deepEqual(routeAuditStop(source,view,0),{matched:false,list:[{t:'ema',n:40}],kept:1,blocked:false});
  assert.equal(JSON.stringify(view),original);
});

test('Stop audit counts every occupied slot and distinguishes the final free slot from a full chart',()=>{
  for(const count of [9,10]){
    const view=chart('30m','EMA 40',...Array(count).fill('ATR 5'));
    assert.deepEqual(routeAuditStop(source,view,0),{matched:false,list:[{t:'sma',n:20}],kept:1,blocked:count===10});
  }
  assert.equal(routeAuditStop(source,chart('1h','EMA 20','SMA 10',...Array(9).fill('RSI 14')),0).matched,true);
});

test('Stop audit blocks impossible transfers and missing observations without inventing edits',()=>{
  for(const view of [chart('1w'),null]){
    assert.deepEqual(routeAuditStop(source,view,25),{matched:false,list:[],kept:0,blocked:true});
  }
});

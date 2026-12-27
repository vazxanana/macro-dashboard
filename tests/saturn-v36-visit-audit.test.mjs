import {test} from 'node:test';
import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
const {auditGoalVisits,bridgeSnapshot}=createRequire(import.meta.url)('../assets/pet-tasks.js');
function chart(market,frame,...indicators){
  const state={ready:true,market,frame,indicators};
  return {...bridgeSnapshot(state),state};
}
const reference=chart('gold','1h','EMA 20','SMA 10');
const views=[chart('silver','1h','EMA 20','SMA 10','RSI 14'),chart('silver','30m','EMA 41','SMA 20'),
  chart('oil','1h','EMA 20',...Array(10).fill('ATR 5')),chart('eurusd','4h')];
const visits=views.map(({market,frame})=>({market,frame}));
const stops=visits.map((visit,i)=>({...visit,matches:i+1,urgent:i}));

test('Goal visit audit verifies exact periods and distinguishes missing edits from blocked changes',()=>{
  const original=structuredClone([reference,stops,visits,views]);
  assert.deepEqual(auditGoalVisits(reference,stops,visits,[...views].reverse()),{
    matched:[{...stops[0],list:[]}],
    changed:[{...stops[1],list:[{t:'ema',n:40}]}],
    blocked:[{...stops[2],list:[{t:'sma',n:10}]},{...stops[3],list:[]}]
  });
  assert.deepEqual([reference,stops,visits,views],original);
});
test('Goal visit audit excludes unvisited destinations and uses the original goal counts',()=>{
  const selected=[{...visits[0],matches:99,private:'ignore'}];
  assert.deepEqual(auditGoalVisits(reference,stops,selected,views),{
    matched:[{...stops[0],list:[]}],changed:[],blocked:[]
  });
});
test('Goal visit audit rejects duplicate or missing observations, unknown destinations and invalid study data',()=>{
  for(const snapshots of [null,views.slice(1),[...views,views[1]],[{...views[0],state:null},...views.slice(1)]])
    assert.equal(auditGoalVisits(reference,stops,visits,snapshots),null);
  assert.equal(auditGoalVisits(reference,stops,[visits[0],visits[0]],views),null);
  assert.equal(auditGoalVisits(reference,stops,[{market:'xag',frame:'15m'}],views),null);
});

import {test} from 'node:test';
import assert from 'node:assert/strict';
import {levelResponse,twinRead} from '../assets/aureum-twin.mjs';

const bars=Array.from({length:22},(_,i)=>({time:60*i,open:10,high:11,low:9,close:10,volume:100}));
const read=(x,y)=>levelResponse([...bars.slice(0,20),{...bars[20],...x},{...bars[21],...y}],1320);
test('levels use prior bars only, mirror sides, and require a later close',()=>{
  const probe={low:8,volume:170};
  assert.equal(read({},probe).state,'waiting');
  assert.equal(read({},probe).activity,'high');
  assert.equal(read(probe,{high:12,close:11.5}).state,'follow-through');
  assert.equal(read({high:12},{low:8,close:8.5}).side,-1);
  assert.equal(read(probe,{low:8,close:8.5}).state,'failed');
  assert.equal(read(probe,{}).state,'unresolved');
  assert.equal(read({},{low:8,high:12}),null);
  for(const change of [{time:0},{complete:false},{volume:0},{high:NaN}])assert.equal(read(probe,change),null);
  assert.equal(levelResponse(bars,1200),null);
});
const entry={n:20,mean:.2,withoutBest:.1};
const base={risk:1,calendar:true,better:true,tested:20,side:1,direction:1,rows:[entry,{...entry,mean:.1}]};
test('risk, data, entry quality and conflicts override an attractive average',()=>{
  for(const [patch,expected] of [
    [{risk:0},'Pause'],[{shock:3},'Wait'],[{wide:true},'Wait'],[{calendar:false},'Wait'],
    [{better:false},'No reliable lean'],[{direction:0},'No clear lean'],[{against:2},'Mixed evidence'],
    [{conflict:true},'Mixed evidence'],[{rows:base.rows.map(x=>({...x,mean:-1}))},'Skip this setup'],
    [{rows:base.rows.map(x=>({...x,withoutBest:-1}))},'No robust entry'],
    [{rows:base.rows.slice().reverse()},'Wait for confirmation'],[{},'Immediate entry led']
  ])assert.equal(twinRead({...base,...patch})[0],expected);
});

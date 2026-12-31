import {test} from 'node:test';
import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
const {nextGoalStops}=createRequire(import.meta.url)('../assets/pet-tasks.js');
const source={market:'xau',frame:'1h'};
const goal=(market,frame='1h',state='ready',urgent=true)=>({market,frame,readiness:{state,urgent},urgent:false});
test('Next goal stops return only the highest tied actionable counts in first-seen order',()=>{
  const goals=[goal('wtico'),goal('xag'),goal('eurusd'),goal('xag'),goal('wtico'),goal('xau'),goal('xau')];
  const original=structuredClone(goals);
  assert.deepEqual(nextGoalStops(goals,source,[]),[
    {market:'wtico',frame:'1h',matches:2,urgent:2},{market:'xag',frame:'1h',matches:2,urgent:2}
  ]);
  assert.deepEqual(goals,original);
});
test('Next goal stops exclude exact visits before ranking and retain other intervals',()=>{
  const goals=[goal('xag'),goal('xag'),goal('xag','30m'),goal('xau','4h'),goal('xau')];
  const visits=[{market:'xag',frame:'1h'}];
  assert.deepEqual(nextGoalStops(goals,source,visits),[
    {market:'xag',frame:'30m',matches:1,urgent:1},{market:'xau',frame:'4h',matches:1,urgent:1}
  ]);
  assert.deepEqual(nextGoalStops(goals,source,goals),[]);
});
test('Next goal stops ignore blocked, finished, nonurgent or malformed goals even with a due date',()=>{
  const goals=[goal('xag','1h','blocked'),goal('wtico','1h','finished'),goal('eurusd','1h','ready',false),
    goal('unknown'),{market:'xag',frame:'1h'}].map(g=>({...g,urgent:true}));
  assert.deepEqual(nextGoalStops([...goals,null],source,[]),[]);
  assert.deepEqual(nextGoalStops([],source,[]),[]);
});

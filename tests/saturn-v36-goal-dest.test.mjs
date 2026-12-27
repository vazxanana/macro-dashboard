import {test} from 'node:test';
import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
const {goalDestinations}=createRequire(import.meta.url)('../assets/pet-tasks.js');
const source={market:'xau',frame:'1h'};
const goal=(market,urgent,frame='1h')=>({market,frame,urgent,text:'private'});
const goals=[goal('xau',true),goal('wtico',true),goal('xag',false),goal('eurusd',true),
  goal('xag',true),goal('xau',true,'30m'),goal('xau',true,'30m'),goal('gbpusd',false)];
test('Goal destinations aggregate by chart and prioritize urgent counts, total matches and first appearance',()=>{
  const original=structuredClone(goals);
  assert.deepEqual(goalDestinations(goals,source,false),[
    {market:'xau',frame:'30m',urgent:2,matches:2},
    {market:'xag',frame:'1h',urgent:1,matches:2},
    {market:'wtico',frame:'1h',urgent:1,matches:1},
    {market:'eurusd',frame:'1h',urgent:1,matches:1},
    {market:'gbpusd',frame:'1h',urgent:0,matches:1}
  ]);
  assert.deepEqual(goals,original);
});
test('Due-only destinations count urgent links alone and keep first eligible appearance for ties',()=>{
  assert.deepEqual(goalDestinations(goals,source,true).map(x=>[x.market,x.matches,x.urgent]),[
    ['xau',2,2],['wtico',1,1],['eurusd',1,1],['xag',1,1]
  ]);
});
test('Goal destinations omit invalid links, unknown intervals, inherited names and the active source',()=>{
  const invalid=[null,{},goal('constructor',true),goal('unknown',true),goal('xag',true,'3h'),
    goal('xag','true'),goal('wtico',true,null),goal('xau',true)];
  assert.deepEqual(goalDestinations(invalid,source,false),[]);
  assert.deepEqual(goalDestinations(null,source,true),[]);
});

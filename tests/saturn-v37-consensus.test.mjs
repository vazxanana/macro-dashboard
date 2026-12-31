import {test} from 'node:test';
import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
const {consensusZones}=createRequire(import.meta.url)('../assets/pet-tasks.js');
const zone=(low,high,from=2)=>({from,to:from+2,low,high});
const row=(frame,supply,demand=null)=>({frame,zones:{supply,demand}});
const first=row('1h',zone(10,30,8),zone(1,9,7));
test('More frames outrank wider overlap, preserving first timestamps and original order per side',()=>{
  const result=consensusZones([first,row('5m',zone(10,21),zone(2,8)),row('4h',zone(20,29)),row('15m',zone(12,25),zone(3,7))]);
  assert.deepEqual(result,{supply:{...zone(20,21,8),frames:['1h','5m','4h','15m']},
    demand:{...zone(3,7,7),frames:['1h','5m','15m']}});
});
test('Equal coverage favors the widest interval then the lower price',()=>{
  const upper=row('4h',zone(24,30));
  assert.deepEqual(consensusZones([first,upper,row('5m',zone(10,14))]).supply.frames,['1h','4h']);
  assert.deepEqual(consensusZones([first,upper,row('5m',zone(10,16))]).supply.frames,['1h','5m']);
});
test('Missing zones count toward the majority threshold and the first frame is mandatory',()=>{
  const none={frame:'1w',zones:null},other=row('4h',zone(20,25));
  assert.equal(consensusZones([none,first,other]),null);
  assert.equal(consensusZones([first,none,other,{frame:'1d',zones:null}]),null);
  assert.deepEqual(consensusZones([first,none,other]).supply.frames,['1h','4h']);
  assert.equal(consensusZones([first,row('4h',zone(30,40))]),null);
  assert.deepEqual(consensusZones([first,other]).supply.frames,['1h','4h']);
});
test('Malformed zones or frame lists invalidate even otherwise sufficient coverage',()=>{
  const pair=[first,row('4h',zone(11,15))];
  for(const data of [null,[first],[...pair,first],[...pair,null],[...pair,row(' ',zone(11,15))],
    [...pair,row('1d',zone(12,12))],[...pair,{frame:'1d'}],[...pair,...pair,first]]){
    assert.equal(consensusZones(data),null);
  }
});

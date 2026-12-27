import {test} from 'node:test';
import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
const {clarifyTargets}=createRequire(import.meta.url)('../assets/pet-tasks.js');
const gold=Object.freeze({market:'xau',frame:'1h'});
const silver=Object.freeze({market:'xag',frame:null});
const oil=Object.freeze({market:'wtico',frame:null});
const targets=Object.freeze([gold,silver,oil]);
test('Clarification assigns shared frames without changing existing intervals or source records',()=>{
 assert.deepEqual(clarifyTargets(targets,'same timeframe','4h'),[gold,{...silver,frame:'4h'},{...oil,frame:'4h'}]);
 assert.deepEqual(clarifyTargets(targets,'use 30 minutes','4h'),[gold,{...silver,frame:'30m'},{...oil,frame:'30m'}]);
 assert.deepEqual(clarifyTargets([gold,silver],'Silver 30m.','4h'),[gold,{...silver,frame:'30m'}]);
});
test('Clarification maps named replies to the original stop order',()=>{
 const partial=clarifyTargets(targets,'oil 4h','1h');
 assert.deepEqual(partial,[gold,silver,{...oil,frame:'4h'}]);
 assert.deepEqual(clarifyTargets(partial,'15m','1h'),[gold,{...silver,frame:'15m'},{...oil,frame:'4h'}]);
 assert.deepEqual(clarifyTargets(targets,'oil at four hours and silver on fifteen minutes','1h'),[gold,{...silver,frame:'15m'},{...oil,frame:'4h'}]);
});
test('Clarification rejects ambiguous, duplicate, invalid and extra actions',()=>{
 for(const answer of ['gold 4h','silver 3m','silver 5m and silver 1h','silver 5m then apply','same timeframe and delete','use 30 minutes and save','',null]){
  assert.equal(clarifyTargets(targets,answer,'1h'),null);
 }
 assert.equal(clarifyTargets([silver,silver],'silver 5m','4h'),null);
 assert.equal(clarifyTargets([gold,{...gold,frame:null}],'same timeframe','1h'),null);
 assert.equal(clarifyTargets([gold],'use 4h','1h'),null);
 assert.equal(clarifyTargets(targets,'same timeframe','3h'),null);
});

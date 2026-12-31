import {test} from 'node:test';
import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
const {checkpointGuard}=createRequire(import.meta.url)('../assets/pet-tasks.js');
const reference={market:'xau',frame:'1h',families:{ema:[20,50],sma:[],wma:[10],hma:[5]}};
const checkpoint={at:1000,pausedAt:5000,reference,inline:false};
test('Checkpoint guard measures ten minutes from route start and rejects reversed timing',()=>{
 for(const now of [5000,600999])assert.equal(checkpointGuard(checkpoint,structuredClone(reference),now),null);
 for(const now of [4999,601000,NaN,Infinity])assert.match(checkpointGuard(checkpoint,reference,now),/expired/i);
 assert.match(checkpointGuard({...checkpoint,pausedAt:900},reference,5000),/expired/i);
 assert.match(checkpointGuard(null,reference,5000),/no paused/i);
});
test('Checkpoint guard compares the source identity and all four period arrays by value',()=>{
 assert.match(checkpointGuard(checkpoint,null,5000),/missing/i);
 for(const change of [{market:'xag'},{frame:'4h'},{families:{}},...Object.keys(reference.families).map(t=>({families:{...reference.families,[t]:[22]}}))]){
  assert.match(checkpointGuard(checkpoint,{...reference,...change},5000),/changed/i);
 }
});
test('Inline checkpoints remain independent of the saved reference while retaining expiry and source checks',()=>{
 const inline={...checkpoint,inline:true};
 assert.equal(checkpointGuard(inline,null,5000),null);
 assert.equal(checkpointGuard(inline,{...reference,market:'xag'},5000),null);
 assert.match(checkpointGuard(inline,null,601000),/expired/i);
 assert.match(checkpointGuard({...inline,reference:null},null,5000),/incomplete/i);
});

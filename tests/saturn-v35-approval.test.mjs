import {test} from 'node:test';
import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
const {routeApprovalText}=createRequire(import.meta.url)('../assets/pet-tasks.js');

test('Route approval names every stop and preserves study order, including unchanged stops',()=>{
 const steps=[
  {market:'xau',frame:'1h',list:[{t:'ema',n:20},{t:'hma',n:44}],kept:1},
  {market:'xag',frame:'30m',list:[],kept:3},
  {market:'xau',frame:'4h',list:[{t:'wma',n:8},{t:'sma',n:55}],kept:0}
 ];
 const preview=routeApprovalText(steps,2.75);
 assert.match(preview,/2.75% tolerance.*4 additions total.*gold 1h, add EMA 20, HMA 44, 1 kept.*silver 30m, no changes, 3 kept.*gold 4h, add WMA 8, SMA 55, 0 kept/i);
 assert.doesNotMatch(preview,/say |confirm|seconds|applied/i);
});
test('Route approval distinguishes one addition from matching reference studies',()=>{
 const step={market:'xau',frame:'5m',list:[{t:'ema',n:7}],kept:4};
 assert.match(routeApprovalText([step],0),/0% tolerance.*1 addition total.*gold 5m, add EMA 7, 4 kept/i);
 assert.match(routeApprovalText([{...step,list:[]}],0),/0 additions total.*gold 5m, no changes, 4 kept/i);
});

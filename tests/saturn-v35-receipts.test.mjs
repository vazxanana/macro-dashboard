import {test} from 'node:test';
import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
const {routeProgress}=createRequire(import.meta.url)('../assets/pet-tasks.js');
const targets=[{market:'xau',frame:'15m'},{market:'wtico',frame:'1h'},{market:'xag',frame:'4h'}];
const receipts=targets.map((stop,i)=>({...stop,added:[2,0,1][i],kept:[1,3,2][i]}));
test('Route progress names the first market with the full budget before verification',()=>{
 const reply=routeProgress({targets,receipts:[],index:0,limit:3,spent:0});
 assert.match(reply,/verified 0 of 3 stops.*used, 0 of 3.*remaining, 3.*next, Gold 15m/i);
 assert.doesNotMatch(reply,/route complete/i);
});
test('Route progress distinguishes zero-cost stops and reports actual spending without mutating receipts',()=>{
 const route={targets,receipts:receipts.slice(0,2),index:2,limit:5,spent:3};
 const before=structuredClone(route),reply=routeProgress(route);
 assert.match(reply,/verified 2 of 3 stops.*Gold 15m, 2 added and 1 kept.*WTI oil 1h, 0 added and 3 kept/i);
 assert.match(reply,/used, 3 of 5.*remaining, 2.*next, Silver 4h/i);
 assert.deepEqual(route,before);
});
test('Route progress marks completion only after the last verified stop',()=>{
 const reply=routeProgress({targets,receipts,index:3,limit:3,spent:3});
 assert.match(reply,/verified 3 of 3 stops.*Silver 4h, 1 added and 2 kept.*remaining, 0.*route complete/i);
 assert.doesNotMatch(reply,/next,/i);
});

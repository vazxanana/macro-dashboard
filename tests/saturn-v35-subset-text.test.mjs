import {test} from 'node:test';
import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
const {describeRouteSubset}=createRequire(import.meta.url)('../assets/pet-tasks.js');
const targets=[{market:'xau',frame:'1h'},{market:'xag',frame:'30m'},{market:'xau',frame:'4h'}];
test('Route subset explanation pairs each stop with its own cost and identifies deferred stops',()=>{
 const summary=describeRouteSubset(targets,{indices:[2,0],plan:{cost:3,tolerance:2.25,counts:[1,2]}});
 assert.match(summary,/covers 2 of 3 charts at 2\.25% tolerance, 3 additions total/i);
 assert.match(summary,/included, gold 4h, 1 addition\. gold 1h, 2 additions\. deferred, silver 30m\./i);
});
test('Route subset explanation reports full coverage and zero-edit stops',()=>{
 const summary=describeRouteSubset(targets,{indices:[0,1,2],plan:{cost:1,tolerance:0,counts:[0,1,0]}});
 assert.match(summary,/covers 3 of 3 charts at 0% tolerance, 1 addition total.*gold 1h, 0 additions.*silver 30m, 1 addition\. gold 4h, 0 additions\. deferred, none\./i);
});
test('Route subset explanation preserves interval distinctions across deferred charts',()=>{
 const summary=describeRouteSubset(targets,{indices:[1],plan:{cost:0,tolerance:5,counts:[0]}});
 assert.match(summary,/included, silver 30m, 0 additions\. deferred, gold 1h, gold 4h\./i);
});

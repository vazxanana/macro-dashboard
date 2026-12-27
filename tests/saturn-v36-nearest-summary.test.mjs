import {test} from 'node:test';
import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
const {describeNearestDuration}=createRequire(import.meta.url)('../assets/pet-tasks.js');
const silver={market:'xag',frame:'30m',period:20,existing:true};
const oil={market:'wtico',frame:'4h',period:3,existing:false};
test('Nearest duration summary reports tolerance, proposed periods and only the additions required',()=>{
 const reply=describeNearestDuration({tolerance:20,rows:[silver,oil]},'EMA 10');
 assert.match(reply,/minimum nominal duration tolerance for EMA 10, 20%.*silver 30m, EMA 20 already present.*oil 4h, EMA 3 would need adding.*additions needed, 1.*indicator values may differ/i);
});
test('Nearest duration summary handles absent solutions and zero additions',()=>{
 assert.match(describeNearestDuration(null,'SMA 10'),/no fit.*25%/i);
 assert.match(describeNearestDuration({tolerance:0,rows:[silver]},'WMA 10'),/0%.*WMA 20.*additions needed, 0/i);
});
test('Nearest duration summary rejects unsupported labels, invalid periods and untrusted fields',()=>{
 for(const label of ['EMA 1','SMA 501','RSI 10','private',null]){
  assert.match(describeNearestDuration({tolerance:0,rows:[silver]},label),/could not verify/i);
 }
 for(const patch of [{market:'private'},{frame:'private'},{period:1},{period:501},{existing:'yes'}]){
  assert.match(describeNearestDuration({tolerance:5,rows:[{...silver,...patch}]},'EMA 10'),/could not verify/i);
 }
 assert.match(describeNearestDuration({tolerance:26,rows:[silver]},'EMA 10'),/could not verify/i);
});

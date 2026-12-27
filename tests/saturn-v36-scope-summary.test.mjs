import {test} from 'node:test';
import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
const {describeDueScope}=createRequire(import.meta.url)('../assets/pet-tasks.js');
const stops=['1m','5m','15m','30m','1h'].map((frame,i)=>({market:i===0?'xau':'xag',frame,matches:i===0?3:1}));
test('Due chart scope lists numbered choices and examples for more than four charts',()=>{
 const reply=describeDueScope(stops,null);
 assert.match(reply,/chart 1, gold 1m, 3 goals.*chart 5, silver 1h, 1 goal\..*prioritize top 3 charts.*include charts 1 and 2/i);
});
test('Due chart scope preserves original numbering across fixed and tied options',()=>{
 const reply=describeDueScope(stops,{fixed:[0],tied:[4,2,3],needed:2});
 assert.match(reply,/already included.*chart 1, gold.*choose 2 from these tied charts.*chart 5, silver 1h.*chart 3.*chart 4/i);
 assert.doesNotMatch(reply,/chart 2,/i);
 assert.doesNotMatch(describeDueScope(stops,{fixed:[],tied:[2,4],needed:1}),/already included/i);
 assert.match(describeDueScope(stops,{fixed:[0],tied:[],needed:0}),/included charts.*chart 1, gold/i);
});
test('Due chart scope rejects unsupported details, duplicate indices and impossible choices',()=>{
 const scope={fixed:[0],tied:[1,2],needed:1};
 for(const patch of [{market:'private'},{frame:'private'},{matches:0}]){
  assert.match(describeDueScope([{...stops[0],...patch},...stops.slice(1)],scope),/could not verify/i);
 }
 for(const patch of [{fixed:[1]},{tied:[2,2]},{tied:[5]},{needed:3},{needed:0}]){
  assert.match(describeDueScope(stops,{...scope,...patch}),/could not verify/i);
 }
});

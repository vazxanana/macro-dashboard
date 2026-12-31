import {test} from 'node:test';
import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
const {describeFrontier}=createRequire(import.meta.url)('../assets/pet-tasks.js');
const choice=(slots,count)=>({slots,targets:Array.from({length:count},()=>({}))});
test('Combination budgets show coverage changes, ties and gaps before the next improvement',()=>{
 const reply=describeFrontier([{limit:1,choices:[choice([1,2],2),choice([1,3],2)]},{limit:4,choices:[choice([1,2,3],3)]}]);
 assert.match(reply,/minimum budget, 1 addition\. 2 routines across 2 charts.*2 choices tie, routines 1 and 2 or 1 and 3/i);
 assert.match(reply,/same through 3 additions.*at 4 additions, up by 3.*3 routines across 3 charts.*same through 8 additions/i);
});
test('Combination budgets identify a free choice and avoid claiming gains past the maximum',()=>{
 const reply=describeFrontier([{limit:0,choices:[choice([1,2],1)]},{limit:8,choices:[choice([1,2,3,4],4)]}]);
 assert.match(reply,/minimum budget, 0 additions.*2 routines across 1 chart\..*same through 7 additions.*at 8 additions.*4 routines across 4 charts/i);
 assert.doesNotMatch(reply,/through 8 additions/i);
});
test('Combination budgets report when no combination fits',()=>{
 for(const points of [[],[{limit:8,choices:[]}]])assert.match(describeFrontier(points),/no combination.*8 additions/i);
});

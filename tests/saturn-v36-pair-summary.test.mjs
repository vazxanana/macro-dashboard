import {test} from 'node:test';
import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
const {describePairedDuration}=createRequire(import.meta.url)('../assets/pet-tasks.js');
const a={t:'ema',n:20,from:10,existing:true,error:0};
const b={t:'ema',n:23,from:11,existing:false,error:100/22};
const row={market:'xag',frame:'30m',steps:[a,b]};
const fit={tolerance:4.55,cost:1,rows:[row]};
test('Paired duration summary shows distinct mappings, budget tolerance and edits by chart',()=>{
 const other={market:'xau',frame:'1h',steps:[{...a,n:10},{...b,n:11,error:0}]};
 const reply=describePairedDuration({...fit,cost:2,rows:[row,other]});
 assert.match(reply,/minimum nominal duration tolerance within budget, 4\.55%.*stay separate.*silver 30m.*EMA 10 to EMA 20 already present.*EMA 11 to EMA 23 to add.*gold 1h.*EMA 11 to EMA 11.*additions needed, 2/i);
});
test('Paired duration summary reports no solution and rejects collapsed same-family periods',()=>{
 assert.match(describePairedDuration(null),/no separate mapping.*budget/i);
 assert.match(describePairedDuration({...fit,rows:[{...row,steps:[a,{...b,n:20}]}]}),/could not verify/i);
});
test('Paired duration summary rejects unsafe labels, invalid tolerances and inconsistent totals',()=>{
 for(const patch of [{market:'private'},{frame:'private'},{steps:[a,{...b,t:'private'}]},{steps:[a,{...b,n:501}]}]){
  assert.match(describePairedDuration({...fit,rows:[{...row,...patch}]}),/could not verify/i);
 }
 for(const patch of [{cost:0},{tolerance:26},{tolerance:2}])assert.match(describePairedDuration({...fit,...patch}),/could not verify/i);
});

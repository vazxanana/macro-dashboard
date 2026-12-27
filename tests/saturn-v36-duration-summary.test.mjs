import {test} from 'node:test';
import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
const {describeDurations}=createRequire(import.meta.url)('../assets/pet-tasks.js');
const report={total:3,shared:['EMA 10'],excluded:['SMA 55'],rows:[{missing:['EMA 20']}]};
test('Duration summary separates common, nonconvertible and eligible source periods',()=>{
 const reply=describeDurations(report,'1h');
 assert.match(reply,/source interval, 1h.*common durations, EMA 10.*excluded, SMA 55.*2 through 500 bars.*eligible periods, 2 of 3.*still missing.*1/i);
 assert.match(reply,/nominal elapsed intervals.*indicator values may differ/i);
});
test('Duration summary handles complete and entirely excluded sets',()=>{
 assert.match(describeDurations({total:2,shared:['HMA 2','WMA 500'],excluded:[],rows:[{missing:[]}]},'30m'),/excluded, none.*eligible periods, 2 of 2.*still missing.*0/i);
 assert.match(describeDurations({...report,total:1,shared:[],rows:[{missing:[]}]},'4h'),/common durations, none.*eligible periods, 0 of 1/i);
});
test('Duration summary rejects unsupported intervals and malformed labels without echoing metadata',()=>{
 for(const bad of [{shared:['EMA 501']},{excluded:['WMA 1']},{rows:[{missing:['private']}]},{shared:['RSI 10']}]){
  assert.match(describeDurations({...report,...bad},'1h'),/could not verify/i);
 }
 assert.match(describeDurations(report,'private'),/could not verify/i);
});

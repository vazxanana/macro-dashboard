import {test} from 'node:test';
import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
const {visitSummary}=createRequire(import.meta.url)('../assets/pet-tasks.js');
const steps=Object.freeze([
 {market:'xag',frame:'30m',additions:[{t:'ema',n:40}]},
 {market:'xau',frame:'1h',additions:[]},
 {market:'wtico',frame:'30m',additions:[{t:'ema',n:20},{t:'sma',n:30}]}
]);
test('Visit summary includes the first transition and keeps additions attached to each reordered stop',()=>{
 const reply=visitSummary(steps,'1h',[1,2,0]);
 assert.match(reply,/starting at 1h, timeframe switches go from 3 to 1/i);
 assert.match(reply,/gold 1h, 0 additions.*oil 30m, 2 additions.*silver 30m, 1 addition\./i);
});
test('Visit summary counts repeated intervals once and reports unchanged switch totals',()=>{
 assert.match(visitSummary(steps,'30m',[2,1,0]),/from 2 to 2/i);
 assert.match(visitSummary(steps,'4h',[0,2,1]),/from 3 to 2/i);
 assert.match(visitSummary([],'1h',[]),/from 0 to 0.*no stops remain/i);
});

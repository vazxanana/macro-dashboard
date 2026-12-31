import {test} from 'node:test';
import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
const {describeReversal}=createRequire(import.meta.url)('../assets/pet-tasks.js');
test('Reversal preview keeps the supplied reverse order and lists exact study periods',()=>{
 const steps=Object.freeze([
  {market:'xag',frame:'30m',list:[{t:'wma',n:25},{t:'ema',n:10}]},
  {market:'xau',frame:'1h',list:[{t:'hma',n:16}]},
  {market:'xau',frame:'4h',list:[{t:'sma',n:50}]}
 ]);
 const reply=describeReversal(steps);
 assert.match(reply,/preview, 4 removals total.*silver 30m, remove WMA 25, EMA 10.*gold 1h, remove HMA 16.*gold 4h, remove SMA 50.*earlier indicators stay in place/i);
 assert.doesNotMatch(reply,/confirm|say |removed/i);
});
test('Reversal preview skips stops with no additions and handles a single removal',()=>{
 const blank={market:'xau',frame:'1h',list:[]};
 const reply=describeReversal([blank,{market:'xag',frame:'5m',list:[{t:'ema',n:34}]}]);
 assert.match(reply,/1 removal total.*silver 5m, remove EMA 34/i);
 assert.doesNotMatch(reply,/gold/i);
 assert.match(describeReversal([blank]),/no route additions to remove.*earlier indicators stay in place/i);
});

import test from 'node:test';
import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
const T=createRequire(import.meta.url)('../assets/pet-tasks.js');

test('chart commands the established reader understands stay with it',()=>{
  for(const q of ['mark demand zone','Mark supply zones.','draw support and resistance','show all my drawings','zoom in','replay the chart','mark yesterday’s high and low, draw the latest demand zone, add EMA 20/50 and highlight crosses only when RSI 14 is above 50'])assert.equal(T.ownsRequest(q),true,q);
});

test('follow-ups, memory, Library and coaching words are not claimed',()=>{
  for(const q of ['','approve','undo','yes','no','remove the fib','remember that I trade gold','what do you remember about me','forget that','open my library','search my library for risk','set a goal to journal every trade','I keep moving my stop','teach me about liquidity'])assert.equal(T.ownsRequest(q),false,q);
});

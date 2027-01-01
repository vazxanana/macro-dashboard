import test from 'node:test';
import assert from 'node:assert/strict';
import voice from '../assets/saturn-voice.js';
import tasks from '../assets/pet-tasks.js';
import {historyPage} from './helpers/setupHistory55.mjs';

test('a spoken anchor trial keeps the original draft and compares the corrected closed window',async()=>{
 const p=historyPage();
 const r=await p.ask('draw fibonacci retracement over the last 20 candles');
 assert.ok(r.ok,r.text);
 const before=await p.ask('review fib anchors');
 const q=voice.fix('Hey Saturn, what if we moved the anchor bee to the highest high in the last twelve completed candles, sorry, I meant five?');
 assert.equal(q,'what if we move anchor b to highest high in the last 5 closed candles?');
 assert.match((await p.ask(q)).text,/Alternative only/);
 assert.equal((await p.ask('review fib anchors')).text,before.text);
 assert.deepEqual(p.layers,[]);
});
test('change one spoken field without forgetting the rest of the question',()=>{
 const cases=[
  ['What happens if you shift anchor one backwards by twelve candles, actually earlier, sorry anchor two','shift anchor b 12 bars earlier'],
  ['Could we move both anchors three bars back, I meant forward then reverse the swing and switch to extensions','shift both anchors 3 bars later then flip the fib then switch to extensions'],
  ['What if I change the first anchor to the high from eleven bars ago, actually the low','move anchor a to low 11 bars ago'],
  ['Can we try moving the first anchor to the high','move anchor a to high'],
  ['What if we moved the second anchor to the top of the body on the last completed candle','move anchor b to body high 1 bars ago']
 ];
 for(const [q,expected] of cases)assert.equal(voice.fix(q),'what if we '+expected+'?');
});
test('spoken percentage readbacks cover both retracements and projections',()=>{
 assert.equal(voice.fix('What about the Fibonacci sixty one point eight percent level?'),'how would the 61.8% level change?');
 assert.equal(voice.fix('How would the one hundred and sixty one point eight percent level move?'),'how would the 161.8% level change?');
});
test('never rewrite a mixed command, ambiguous edit or unscoped percentage',()=>{
 for(const q of ['What if we flip the fib then approve drawing?', 'What if I move anchor bee to high or low?',
   'What if I move anchor one forward two bars and sell?', 'How would twenty percent change?',
   'What if I shift anchor two by for bars earlier?', 'What if we change anchor A to the low, sorry, I meant'])
   assert.equal(voice.fix(q),q);
});

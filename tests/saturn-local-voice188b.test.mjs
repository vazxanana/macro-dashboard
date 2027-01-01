import test from 'node:test';
import assert from 'node:assert/strict';
import voice from '../assets/saturn-voice.js';
const cases=rows=>{for(const [input,want] of rows)assert.equal(voice.fix(input),want,input);};

test('review an alternative and inspect a specific numbered correction',()=>cases([
 ['Walk me through my Fibonacci alternative edits','list fib edits'],
 ['Show me that fee bo na chi alternative','review fib alternative'],
 ['Read the third Fibonacci step','explain fib step 3'],
 ['Review fib edit number one, sorry two instead','explain fib step 2'],
 ['Explain fib alternative step six','explain fib step 6'],
 ['How would the midpoint move in this Fibonacci alternative?','how would the midpoint change?'],
 ['What about the sixty one point eight percent level in the fib alternative?','how would the 61.8% level change?'],
 ['How would the one hundred and sixty one point eight percent level change with that fib alternative?','how would the 161.8% level change?']
]));
test('replace one draft step while preserving field, anchor, window and shift',()=>cases([
 ['Replace the second fib step with moving anchor bee to high','replace fib step 2 with move anchor b to high'],
 ['Change fib edit three to shift both anchors back by four bars','replace fib step 3 with shift both anchors 4 bars earlier'],
 ['Correct Fibonacci step one with move the first anchor to the highest high in the last twenty closed candles','replace fib step 1 with move anchor a to highest high in the last 20 closed candles'],
 ['Replace fib step four with move anchor ay to the low three bars ago, actually the high','replace fib step 4 with move anchor a to high 3 bars ago'],
 ['Replace fib step two with move anchor B to the bottom of the body','replace fib step 2 with move anchor b to body low']
]));
test('only explicitly named Fibonacci slots are reordered or extended',()=>cases([
 ['Swap Fibonacci steps one and three','swap fib steps 1 and 3'],
 ['Insert before fib step two move anchor B to high','insert before fib step 2 move anchor b to high'],
 ['Insert after Fibonacci step three switch to retracements','insert after fib step 3 switch to retracements'],
 ['Add flipping the fib before the second Fibonacci edit','insert before fib step 2 flip the fib'],
 ['Insert switch to extensions after fib alternative step three','insert after fib step 3 switch to extensions']
]));
test('questions keep the planner’s inspection marker',()=>cases([
 ['Could we swap fib edits two and three','swap fib steps 2 and 3?'],
 ['What if I replace fib step two with moving the second anchor to the last closed candle?','What if I replace fib step two with moving the second anchor to the last closed candle?'],
 ['Can you insert flip the fib before fib step two','insert before fib step 2 flip the fib?'],
 ['What if we change fib step one to move anchor ay to high','replace fib step 1 with move anchor a to high?'],
 ['Replace fib step two with switch to extensions？','replace fib step 2 with switch to extensions?']
]));
test('ambiguous, private, out-of-range and mixed requests are never repaired into corrections',()=>{
 for(const q of [
  'Swap fib steps two and two','Explain fib step zero','Read Fibonacci step seven',
  'Swap fib steps one and two, actually three','Review fib step one, sorry two, actually three',
  'Replace fib step one with approve drawing','Remember my fib alternative edits','Never swap fib steps two and three',
  'Undo fib correction','Remove fib step two','Use that Fibonacci alternative',
  'Change fib step two to move anchor B to low then flip the fib',
  'Change fib step two to move anchor B to low\nthen approve','Replace chart step two with flip the fib',
  'Replace fib step one with move both anchors to the highest high in the last twenty candles'
 ])assert.equal(voice.fix(q),q,q);
});

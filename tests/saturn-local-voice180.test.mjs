import test from 'node:test';
import assert from 'node:assert/strict';
import voice from '../assets/saturn-voice.js';

const cases=rows=>{for(const [q,want] of rows)assert.equal(voice.fix(q),want,q);};

test('normalise spoken match box evidence and follow-up pages',()=>cases([
 ['Hey Saturn, could you explain why you chose that matching rectangle?','explain the match box'],
 ['What started this matching streak?','why did this run start'],
 ['Why did that run stop?','why did this run end'],
 ['Show me the high and low of my box','show the box extremes'],
 ['Which bars inside that rectangle failed?','which candles did not match'],
 ['List the matching streaks','show the matching runs'],
 ['Read the previous page of intervening misses','show earlier intervening misses'],
 ['Show me the next page of matching runs','show later matching runs']
]));
test('questions compare without switching the staged box',()=>cases([
 ['Could you move that rectangle to the fourth matching streak?','compare this box with run 4'],
 ['What if we used the earliest matching run?','compare this box with the first matching run'],
 ['Shift this box onto the prior streak','switch this box to the previous matching run'],
 ['Change the match box to run number twenty three instead','switch this box to run 23'],
 ['Switch the box to the most recent run?','compare this box with the last matching run']
]));
test('separate price breakout and return from condition recovery',()=>cases([
 ['How did price behave after that matchbox?','what happened after the match box'],
 ['When did price first break out of the matching box?','first breakout after the match box'],
 ['Show me the first brake out from this rectangle','first breakout after the match box'],
 ['When did it first re-enter the box?','first return after the match box'],
 ['Are the match box rules still met?','do the match box conditions still hold'],
 ['When did that box’s conditions recover?','when did the match box conditions recover'],
 ['List the exceptions for that match box','show match box exceptions']
]));
test('mixed actions and unresolved alternatives are never promoted to a box change',()=>{
 for(const q of ['Switch the box to the second or third run','Never shift the box onto the next run',
  'Move the box to run three and approve','Switch that box to run three hundred and one',
  'Move the box to run three\nthen sell','"Shift this box onto the prior streak"'])
  assert.doesNotMatch(voice.fix(q),/^switch this box to /i);
});

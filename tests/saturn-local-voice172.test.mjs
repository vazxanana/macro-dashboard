import test from 'node:test';
import assert from 'node:assert/strict';
import voice from '../assets/saturn-voice.js';
import tasks from '../assets/pet-tasks.js';

test('carry forward only the untouched part of a dictated drawing',()=>{
 for(const [speech,kind,count] of [
  ['Hey Saturn, draw a box around the last twenty bars, sorry, thirty five','box',35],
  ['Mark the highs and lows of eight candles, actually six candles','range',6],
  ['Draw a trend lyne through the last two swing highs over forty candles, I meant lows','lowTrend',40],
  ['Draw a low trend line over twenty bars, actually highs, sorry fifty bars','highTrend',50],
  ['Draw fee bo na chi over fifty candles, actually extensions','fibExtension',50],
  ['Draw Fibonacci extensions over thirty bars, make that retracement','fib',30],
  ['Mark sup ply over twenty candles, sorry I meant de mand','demand',20],
  ['Draw a rectangle around ten bars, actually support and resistance over sixty bars','sr',60]
 ]){
  const plan=tasks.chartDrawingIntent(voice.fix(speech));
  assert.equal(plan?.kind,kind,speech);assert.equal(plan?.count,count,speech);
 }
});
test('each repair stays within the drawing where it was spoken',()=>{
 const group=tasks.chartDrawingGroup(voice.fix('Draw a box around ten bars then mark supply over thirty candles, actually demand then draw Fibonacci over twenty candles, sorry forty'));
 assert.deepEqual(group.recipes.map(r=>[r.kind,r.count]),[['box',10],['demand',30],['fib',40]]);
});
test('ambiguity, questions, approvals and mixed instructions retain the original words',()=>{
 for(const tail of ['five or ten','forty?','four hundred','twenty and buy','thirty then approve drawing','fifteen then open silver','thirty then mark supply','ten then draw a box around ten candles','twenty\nand add EMA']){
  const speech='Draw a box around ten candles, actually '+tail;
  assert.equal(voice.fix(speech),speech);
 }
});

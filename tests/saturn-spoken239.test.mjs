import test from 'node:test';
import assert from 'node:assert/strict';
import voice from '../assets/saturn-voice.js';
import tasks from '../assets/pet-tasks.js';
import {historyPage} from './helpers/setupHistory55.mjs';

const spoken=q=>tasks.spokenDrawing(voice.fix(q));
for(const [phrase,kind] of [
 ['draw a fibo','fib'],['draw a fib a nachi','fib'],['draw a fibonacci re trace','fib'],
 ['draw a trend lime','highTrend'],['draw a trend lyin','highTrend'],
 ['mark the high and the low','range'],['mark highs and lowes','range'],
 ['mark supply and demand areas','zones']
]){
 test(phrase+' preserves the candle count and creates one undoable layer',async()=>{
  for(const [suffix,count] of [['',50],[' over the last eighty candles',80]]){
   const p=historyPage(),q=spoken(phrase+suffix);
   const steps=tasks.directDrawing(q,p.env);
   assert.equal(steps?.length,1,q);
   assert.equal(steps[0].kind,kind,q);
   assert.equal(steps[0].count,count,q);
   const receipt=await tasks.run(steps,p.env);
   assert.ok(receipt.ok,receipt.text);
   assert.equal(p.layers.length,1);
   const undo=tasks.drawingUndo(receipt,p.env);
   assert.ok(undo().ok);
   assert.equal(p.layers.length,0);
   assert.equal(undo().ok,false);
  }
 });
}

test('negations, questions and trading instructions are not shortened into drawing commands',()=>{
 for(const q of ['do not draw a fibo',"don't draw a trend lime",'mark highs and lowes?',
  'draw a fib a nachi then buy gold','draw a trend lyin and cancel orders',
  'mark the high and the low then sell NQ','mark supply and demand areas then close all positions'])
  assert.equal(spoken(q),q,q);
});

test('zero, undersized, excessive and ambiguous candle counts do not become default windows',()=>{
 for(const q of ['draw a fibo over zero candles','draw a trend lime over five bars',
  'mark highs and lowes over three hundred and one candles',
  'mark supply and demand areas over twenty or fifty candles'])
  assert.equal(spoken(q),q,q);
});

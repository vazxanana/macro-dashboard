import test from 'node:test';
import assert from 'node:assert/strict';
import tasks from '../assets/pet-tasks.js';
import {historyPage} from './helpers/setupHistory55.mjs';

const one=(target,mode='one')=>({target,mode});
const group=(targets,protect)=>[{do:'chartDrawing',kind:'removeNamed',targets,...(protect?{protect}:{})}];

test('named removals keep each scope independent and preserve the protected mark',()=>{
 const p=historyPage();
 for(const [text,targets,protect] of [
  ['remove your Fibonacci and box',[one('fib'),one('box')]],
  ['remove the fib and the box but keep the trend line',[one('fib'),one('box')],'trend'],
  ['remove all boxes and all trend lines',[one('box','all'),one('trend','all')]],
  ['Hey Saturn, please erase all of your boxes, the latest arrow, and your fib!',[one('box','all'),one('arrow','last'),one('fib')]],
  ['delete the most recent curve plus all circles, keep the arrow',[one('path','last'),one('circle','all')],'arrow'],
  ['take off the last fair value gap & the rectangle from this chart',[one('gaps','last'),one('box')]],
  ['remove fib, arrow, box, path, circle, liquidity, trend line and key levels',
   ['fib','arrow','box','path','circle','liquidity','trend','levels'].map(t=>one(t))]
 ])assert.deepEqual(tasks.directDrawing(text,p.env),group(targets,protect),text);
 assert.deepEqual(p.layers,[]);
});

test('compound names are not split into unrelated deletion operations',()=>{
 const p=historyPage();
 for(const [text,target] of [['supply and demand','zones'],['support and resistance','sr'],['highs and lows','range']]){
  assert.deepEqual(tasks.directDrawing('remove '+text,p.env),[{do:'chartDrawing',kind:'removeNamed',target,mode:'one'}]);
  assert.deepEqual(tasks.directDrawing('remove your box and '+text+' and Fibonacci',p.env),group([one('box'),one(target),one('fib')]));
 }
});

test('no partial removal for incomplete, duplicate, conflicting, manual or trading instructions',()=>{
 const p=historyPage();
 for(const q of [
  'remove the box and fib?', 'do not erase the fib and box', 'clear my fib and box',
  'remove the fib and my manual box','remove your fib and box then buy gold',
  'remove all boxes and all trend lines and close positions','remove box and fib if price falls',
  'remove boxes and the last rectangle','remove supply and zones','remove zones and box but keep demand',
  'remove box and fib but keep all arrows','only keep box and fib','remove box and fib and keep fib',
  'remove box and fib and keep arrow and keep circle','remove fib,,box','remove box and and fib',
  'remove fib and box on BTC','remove box and fib\n','remove fib, arrow, box, path, circle, liquidity, trend line, range and key levels'
 ])assert.notEqual(tasks.directDrawing(q,p.env)?.[0]?.kind,'removeNamed',q);
 assert.deepEqual(p.layers,[]);
});

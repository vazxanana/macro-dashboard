import test from 'node:test';
import assert from 'node:assert/strict';
import tasks from '../assets/pet-tasks.js';
import {historyPage} from './helpers/setupHistory55.mjs';

for(const [command,target,mode='one',protect] of [
  ['remove the box','box'],
  ['Remove all your boxes.','box','all'],
  ['Hey Saturn, please erase the last rectangle!','box','last'],
  ['keep only the trendline','trend','keep'],
  ['remove the box and keep the trendline','box','one','trend'],
  ['clear all of your arrows, but keep the candle circle','arrow','all','circle'],
  ['delete Saturn’s latest supply zone','supply','last'],
  ['take off that demand zone','demand'],
  ['only keep supply and demand zones','zones','keep'],
  ['leave only the Fibonacci retracement','fib','keep'],
  ['erase the most recent curve','path','last'],
  ['remove the key levels from this chart','levels'],
  ['clear your liquidity map','liquidity'],
  ['clear the support and resistance','sr'],
  ['clear all fair value gaps','gaps','all'],
  ['remove the highs and lows','range'],
  ['remove the circle, keep the trend line','circle','one','trend']
]){
  test(command+' binds only the requested Saturn target',()=>{
    const p=historyPage();
    const steps=tasks.directDrawing(command,p.env);
    assert.equal(steps?.length,1);
    assert.equal(steps[0].do,'chartDrawing');
    assert.equal(steps[0].kind,'removeNamed');
    assert.equal(steps[0].target,target);
    assert.equal(steps[0].mode,mode);
    assert.equal(steps[0].protect,protect);
    assert.equal(p.layers.length,0);
  });
}
test('named deletion refuses unclear, unsafe or combined instructions',()=>{
  const p=historyPage();
  for(const q of ['keep the trendline','remove my box','remove all manual arrows','remove the order',
    'remove all','delete the box and mine','do not remove the arrow','remove the box?',
    'why did you remove the box','remove the box then buy','remove the box and keep the box',
    'clear all last arrows','keep only the latest box','delete the 2nd zone','erase arrows on ETH',
    'delete the box but keep the circle and keep the path','keep only the box and keep the path',
    'clear the support and resistance then sell','remove the box and close position']){
    assert.notEqual(tasks.directDrawing(q,p.env)?.[0]?.kind,'removeNamed',q);
  }
});

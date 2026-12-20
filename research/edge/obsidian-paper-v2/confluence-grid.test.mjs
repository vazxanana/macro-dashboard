import test from 'node:test';
import assert from 'node:assert/strict';
import {flags} from './confluence-grid.mjs';
import {windowOK} from './a77-grid.mjs';
const bars=Array.from({length:51},(_,i)=>[i*300,100+(i%2?1:-1),102,98,50]);
test('A77 entry windows include start and exclude end UTC',()=>{
  assert.equal(windowOK(86400+8*3600,8,16),true);
  assert.equal(windowOK(16*3600,8,16),false);
});
test('high sweep near the mean requires a real break and ignores future prices',()=>{
  const b=bars.concat([[15300,100,103,99,50]]);
  assert.ok(flags(b,51,1,12,null).includes('fail-12-mid'));
  b.push([15600,200,300,1,99]);
  assert.ok(flags(b,51,1,12,null).includes('fail-12-mid'));
  b[51][2]=102;
  assert.ok(!flags(b,51,1,12,null).includes('fail-12-mid'));
});
test('weak candle and VWAP require direction and a valid reading',()=>{
  const b=bars.concat([[15300,98,103,98,40]]);
  assert.ok(flags(b,51,1,12,{z:-.1}).includes('weak-12-wrong'));
  assert.ok(!flags(b,51,1,12,null).includes('weak-12-wrong'));
  assert.ok(!flags(b,51,-1,12,{z:-.1}).includes('weak-12-wrong'));
});
test('inside bar threshold is strict and requires both extremes inside',()=>{
  const b=bars.concat([[15300,100,101,99,50]]);
  assert.ok(flags(b,51,-1,12,{z:1.6}).includes('inside-12-far'));
  assert.ok(!flags(b,51,-1,12,{z:1.5}).includes('inside-12-far'));
  b[51][3]=97;
  assert.ok(!flags(b,51,-1,12,{z:1.6}).includes('inside-12-far'));
});

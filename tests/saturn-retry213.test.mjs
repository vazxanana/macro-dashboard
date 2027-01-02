import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import vm from 'node:vm';

const source=readFileSync(new URL('../assets/global-companion.js',import.meta.url),'utf8');
const fn=source.match(/^ function removalAnswer\([^\n]*\{[\s\S]*?^ \}/m);
assert.ok(fn,'Expected a standalone removalAnswer in global-companion.js');
const answer=vm.runInNewContext('('+fn[0]+')');
const names=['1. Range box, 50 candles','2. Range box, 20 candles'];


test('relative positions respect creation order and a unique middle',()=>{
 for(const [q,index] of [['the older one',0],['the newer one',1],['the latest',1],['oldest',0],['the newest one',1]])
  assert.equal(answer(q,names,-2),index,q);
 const three=[...names,'3. Range box, 20 candles'];
 assert.equal(answer('the middle one',three,-2),1);
 assert.equal(answer('the newer one',three,-2),-2);
 assert.equal(answer('the 20 candle box',three,-2),-2);
});

test('retry only unresolved choices and let other conversation through',()=>{
 for(const q of ['the third one','number 9','the middle one','the 30 candle box'])
  assert.equal(answer(q,names,-2),-2,q);
 for(const q of ['never remove the newest one','the older one and buy gold','draw Fibonacci','hello','no'])
  assert.equal(answer(q,names,-2),null,q);
 assert.equal(answer('cancel',names,-2),-1);
});

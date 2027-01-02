import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import vm from 'node:vm';

const source=readFileSync(new URL('../assets/global-companion.js',import.meta.url),'utf8');
const fn=source.match(/^ function removalAnswer\([^\n]*\{[\s\S]*?^ \}/m);
assert.ok(fn,'Expected a standalone removalAnswer in global-companion.js');
const answer=vm.runInNewContext('('+fn[0]+')');
const names=['1. Range box, 50 candles','2. Range box, 20 candles'];

test('pick a drawing by spoken position, number or last',()=>{
 for(const [q,index] of [['the first one',0],['the second one',1],['number 2',1],['2',1],['last',1],['cancel',-1]])
  assert.equal(answer(q,names),index,q);
});

test('pick only a unique box by its candle count',()=>{
 for(const q of ['the 20 candle box','the 20-candle box']){
  assert.equal(answer(q,names),1,q);
  assert.equal(answer(q,[...names,'3. Range box, 20 candles']),null,q);
 }
 assert.equal(answer('the 50 candle box',names),0);
 assert.equal(answer('the 30 candle box',names),null);
});

test('mixed, negated and out-of-range replies leave the selection unresolved',()=>{
 for(const q of ['first and second','2 or 1','the 20 candle box and the 50 candle box',
  'not the second one',"don't remove the 20-candle box",'cancel and remove 2','0','3','number 9','third'])
  assert.equal(answer(q,names),null,q);
});

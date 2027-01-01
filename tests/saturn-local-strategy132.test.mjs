import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import strategy from '../assets/saturn-strategy.js';

const fixture=readFileSync(new URL('./saturn-local-strategy-follow.test.mjs',import.meta.url),'utf8');
const checked=Function('strategy','assert',fixture.slice(fixture.indexOf('async function checked()'),fixture.indexOf('for(const q of'))+'\nreturn checked;')(strategy,assert);

test('measure the last recorded close without updating the candles',async()=>{
  const p=await checked();
  p.setClose(2020);
  const r=await p.say('how far off was rule one?');
  assert.match(r.text,/2005 against 2010, 5 price units below/);
  assert.match(r.text,/strictly above 2010/);
  assert.equal(p.reads(),1);
});
test('distinguish a touch from satisfying a strict rule',async()=>{
  const p=await checked();
  p.setClose(2010);p.advance(60000);await p.say('check again');
  const r=await p.say('did rule 1 get closer since the last check?');
  assert.match(r.text,/Same candle time/);
  assert.match(r.text,/exactly at the boundary/);
  assert.match(r.text,/Equality does not count/);
  assert.match(r.text,/narrowed by 5 price units/);
  assert.equal(p.reads(),2);
});
test('explain a change in the reference without inventing movement of the close',async()=>{
  const p=await checked(),read=p.env.candles;
  p.env.candles=async()=>{const bars=await read();bars.at(-2).high=2015;return bars;};
  p.advance(60000);await p.say('check again');
  const r=await p.say('did rule one get further away?');
  assert.match(r.text,/widened by 5 price units/);
  assert.match(r.text,/boundary itself moved from 2010 to 2015/);
  assert.doesNotMatch(r.text,/measured value moved/);
});
test('missing, expired and mismatched evidence cannot be measured',async()=>{
  const p=await checked();
  assert.equal((await p.say('did rule 1 get closer?')).ok,false);
  assert.equal((await p.say('how close is rule 5?')).ok,false);
  p.env.candles=async()=>[];p.advance(60000);await p.say('check again');
  assert.match((await p.say('what was the gap for rule one?')).text,/No numeric gap established/);
  p.advance(300000);
  assert.equal(strategy.hasFollowup('how close was rule 1?',p.env),false);
});

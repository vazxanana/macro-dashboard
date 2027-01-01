import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import strategy from '../assets/saturn-strategy.js';

// Use the same approved Library document and candle feed as the follow-up tests.
const fixture=readFileSync(new URL('./saturn-local-strategy-follow.test.mjs',import.meta.url),'utf8');
const checked=Function('strategy','assert',fixture.slice(fixture.indexOf('async function checked()'),fixture.indexOf('for(const q of'))+'\nreturn checked;')(strategy,assert);
async function delta(p){
 const before=p.reads(),r=await p.say('what changed?');
 assert.equal(p.reads(),before,'comparison must not fetch candles');
 return r?.text||'';
}

test('one check needs a second reading, then a changed rule shows both observations',async()=>{
 const p=await checked();
 assert.match(await delta(p),/check again/i);
 p.advance(60000);p.setClose(2020);
 await p.say('check again');assert.equal(p.reads(),2);
 const answer=await delta(p);
 assert.match(answer,/rule 1\b[\s\S]*?NOT MET\b[\s\S]*?\bMET\b/i);
 assert.match(answer,/2005[\s\S]*2020/);
});
test('a missing feed is an unknown outcome rather than a successful match',async()=>{
 const p=await checked(),read=p.env.candles;
 p.env.candles=async()=>{await read();return [];};
 p.advance(60000);assert.match((await p.say('check again')).text,/UNKNOWN/i);
 const answer=await delta(p);
 assert.match(answer,/rule 1\b[\s\S]*NOT MET\b[\s\S]*UNKNOWN/i);
 assert.doesNotMatch(answer,/UNKNOWN[\s\S]*(?:→| to )\s*MET\b/i);
});
test('repeating the same reading reports no change',async()=>{
 const p=await checked();p.advance(60000);
 await p.say('check again');assert.equal(p.reads(),2);
 assert.match(await delta(p),/unchanged|no\b[^\n]*chang|nothing\b[^\n]*chang|stayed the same|same as|did not change/i);
});
for(const [name,retire] of Object.entries({expiry:p=>p.advance(300000),release:p=>strategy.release(p.env)})){
 test(name+' prevents comparing old evidence',async()=>{
  const p=await checked();p.advance(60000);p.setClose(2020);
  await p.say('check again');assert.equal(p.reads(),2);
  retire(p);
  assert.equal(strategy.hasFollowup('what changed?',p.env),false);
  assert.doesNotMatch(await delta(p),/2005|2020|NOT MET|Rule 1/i);
 });
}
test('only the most recent pair is compared even when status stays the same',async()=>{
 const p=await checked();
 for(const close of [2020,2030]){
  p.advance(60000);p.setClose(close);await p.say('check again');
 }
 const answer=await delta(p);
 assert.match(answer,/still MET/);
 assert.match(answer,/2020[\s\S]*2030/);
 assert.doesNotMatch(answer,/2005/);
});
test('an expired first reading cannot be disclosed by a still-current second one',async()=>{
 const p=await checked();p.advance(240000);p.setClose(2020);
 await p.say('check again');p.advance(61000);
 const answer=await delta(p);
 assert.match(answer,/check again/i);
 assert.doesNotMatch(answer,/2005/);
});

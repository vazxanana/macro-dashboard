import {test} from 'node:test';
import assert from 'node:assert/strict';
import {historyPage} from './helpers/setupHistory55.mjs';

const question='which retest moved farther before reversing';
async function study(change=()=>{},span='five'){
 const p=historyPage();
 p.bars[195].close=9;
 change(p.bars);
 const preview=await p.ask('highlight the previous two supply retests');
 assert.match(preview.text,/high 15 and close 11.*high 13 and close 10/i);
 assert.equal((await p.ask('approve drawing')).ok,true);
 const original=p.layers[0];
 const comparison=await p.ask('compare markers one and two after '+span+' candles');
 assert.equal(comparison.ok,true,comparison.text);
 Object.assign(p.bars.at(-1),{high:999,low:1,close:999});
 const result=await p.ask(question);
 assert.equal(p.layers.length,1);
 assert.equal(p.layers[0],original);
 return result;
}

test('reversal comparison measures the wick excursion before each return despite equal ending closes',async()=>{
 const r=await study();
 assert.equal(r.ok,true,r.text);
 assert.match(r.text,/Marker 1 moved 6 price units/i);
 assert.match(r.text,/Marker 1.*down.*low 5.*candle 3.*candle 5/i);
 assert.match(r.text,/Marker 2.*down.*low 9.*candle 1.*candle 2/i);
});
test('return candle wicks cannot inflate either excursion',async()=>{
 const r=await study(bars=>{bars[187].low=2;bars[196].low=3;});
 assert.match(r.text,/Marker 1 moved 6 price units/i);
 assert.match(r.text,/Marker 2.*low 9.*candle 1.*candle 2/i);
});
test('an equal excursion is a tie even when the return times differ',async()=>{
 const r=await study(bars=>{bars[195].low=4;});
 assert.match(r.text,/same distance|equal|tie/i);
 assert.doesNotMatch(r.text,/moved farther than/i);
});
test('first nonflat close selects an upward excursion and a later cross ends it',async()=>{
 const r=await study(bars=>{
  Object.assign(bars[195],{close:10,high:19});
  Object.assign(bars[196],{close:11,high:17});
  Object.assign(bars[197],{close:9,high:18});
 });
 assert.match(r.text,/Marker 2 moved 7 price units/i);
 assert.match(r.text,/Marker 2.*up.*high 17.*candle 2.*candle 3/i);
});

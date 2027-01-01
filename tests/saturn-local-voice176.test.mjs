import test from 'node:test';
import assert from 'node:assert/strict';
import voice from '../assets/saturn-voice.js';
import {historyPage} from './helpers/setupHistory55.mjs';

test('spoken endpoint rankings retain the question and both targets',()=>{
 const hear=voice.fix;
 assert.equal(hear('Hey Saturn, could you align the left side with the oldest highest high, and then move the right side to the most recent lowest low?'),
  'preview snap left edge to earliest highest high and right edge to latest lowest low');
 assert.equal(hear('On this trend line, snap anchor one to the candle with the longest top week and anchor two to the longest bottom shadow'),
  'snap first anchor to longest upper wick and second anchor to longest lower wick');
 assert.equal(hear('Move the first endpoint to the highest closing price in this window?'),'preview snap first anchor to highest close');
 assert.equal(hear('What if we shift the start to the widest bar and the end to the narrowest bar'),'preview snap start to widest candle and end to narrowest candle');
 assert.equal(hear('Snap the start to the biggest bullish body and end to the biggest bearish body'),'snap start to largest bullish body and end to largest bearish body');
});
test('spoken tie navigation and selections stay distinct',()=>{
 const hear=voice.fix;
 assert.equal(hear('Which bars were tied?'),'show tied candles');
 assert.equal(hear('Read me the next page of tide candles'),'show next tied candles');
 assert.equal(hear('Go to the previous group of tied matches'),'show previous tied candles');
 assert.equal(hear('Go with the last tied candle'),'use last candle');
 assert.equal(hear('Use the eighth tied match instead'),'use tied candle 8');
 assert.equal(hear('Try tied candle number one hundred and twenty-three'),'preview tied candle 123');
 assert.equal(hear('Could we use the newest tied bar'),'preview newest candle');
});
test('spoken tie preview keeps the choice pending for an explicit revision',async()=>{
 const p=historyPage();
 for(const b of p.bars.slice(-21))Object.assign(b,{open:10,close:10,high:11,low:9});
 p.bars.at(-19).high=p.bars.at(-8).high=20;
 const ask=async q=>(await p.ask(voice.fix(q))).text;
 assert.match(await ask('draw a box from 20 bars ago to 1 bar ago'),/20 completed bars/);
 assert.match(await ask('Align my left side with the highest high'),/tie.*earliest or latest/);
 assert.match(await ask('Show me the tied bars'),/2 candles tie/);
 assert.match(await ask('Use tied candle number two?'),/unchanged/i);
 assert.match(await ask('Pick the first tied candle'),/18 completed bars/);
 assert.deepEqual(p.layers,[]);
});
test('uncertain targets and unrelated instructions stay untouched',()=>{
 for(const text of ['Pick tied candle number three hundred and one','Use tied candle zero','Take the first or second tied match',
  'Snap my left side to the widest bar and approve drawing','Do not snap the start to the narrowest candle',
  'Align my left side with the highest high and then','Move the end to the closest high','Take the last train'])
  assert.equal(voice.fix(text),text);
});

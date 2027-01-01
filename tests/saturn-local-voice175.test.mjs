import test from 'node:test';
import assert from 'node:assert/strict';
import voice from '../assets/saturn-voice.js';
import tasks from '../assets/pet-tasks.js';
import {historyPage} from './helpers/setupHistory55.mjs';

test('spoken point repairs stay in a single unapproved revision',async()=>{
 const p=historyPage();
 const initial='draw a trend line from low 10 candles ago to high 5 candles ago to close 1 candle ago';
 assert.ok((await p.ask(initial)).ok);
 const old=tasks.planContext('approve drawing',p.env);
 const phrase='Hey Saturn, on the trend line, move the first anchor to the low of nine candles ago, sorry eight and the second point to the high of six bars ago, actually close';
 const q=voice.fix(phrase);
 assert.equal(q,'move point 1 to low 8 bars ago and point 2 to close 6 bars ago');
 const revision=await p.ask(q);
 assert.ok(revision.ok,revision.text);
 assert.equal((await tasks.run(old,p.env)).ok,false);
 assert.deepEqual(p.layers,[]);
});
test('resolve endpoints, corrected point, opening and closing prices and span distances',()=>{
 const hear=voice.fix;
 assert.equal(hear('On my trendline, put the last endpoint at the closing price of the latest completed bar'),'move point last to close 1 bar ago');
 assert.equal(hear('Move the middle point to the opening price of twelve bars ago, I meant point two'),'move point 2 to open 12 bars ago');
 assert.equal(hear('Move point four to twenty five candles ago using the low, actually twenty three'),'move point 4 to low 23 bars ago');
 assert.equal(hear('On this trend line, shift anchors two through four by eleven candles backwards'),'shift points 2 through 4 by 11 bars earlier');
 assert.equal(hear('Slide points first through last by three bars forwards'),'shift points 1 through last by 3 bars later');
});
test('decline ambiguous repairs and never infer approval',()=>{
 for(const q of ['Move point one to high nine bars ago, sorry ten and approve drawing',
  'Move point one to high nine bars ago, sorry ten or eleven',
  'Move point one to high nine bars ago, sorry ten?',
  'Move point one to high nine bars ago, sorry ten and point one to low two bars ago',
  'Move point one to high nine bars ago, sorry three hundred and one',
  'Move point one to high nine bars ago using the low, sorry ten',
  'Move point one to high nine bars ago, sorry ten then remove the line'])
  assert.equal(voice.fix(q),q);
});

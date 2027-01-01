import test from 'node:test';
import assert from 'node:assert/strict';
import voice from '../assets/saturn-voice.js';
import {historyPage} from './helpers/setupHistory55.mjs';

test('a hesitant candle trial stays read-only and repairs just the last decimal',async()=>{
 const p=historyPage();
 await p.ask('give me a quick chart read');
 const q=voice.fix('Hey Saturn, um, what if, what if the last closed candle had closed at nine point two, sorry, I meant point oh five?');
 assert.equal(q,'what if close 9.05?');
 assert.match((await p.ask(q)).text,/Hypothetical only.*close 10 → 9.05/s);
 const correction=voice.fix('Sorry, I meant eight point five');
 assert.equal(correction,'i meant 8.5?');
 assert.match((await p.ask(correction)).text,/close 10 → 8.5/);
 assert.deepEqual(p.layers,[]);
});
test('replacing one field and changing the side keeps the other spoken fields',async()=>{
 const p=historyPage();
 await p.ask('show a trade opportunity');
 const q=voice.fix('Would the retest pass if the high was fourteen and it closed at eight for demand, actually high thirteen, sorry, I meant supply');
 assert.equal(q,'what if high 13 and close 8 for supply?');
 assert.match((await p.ask(q)).text,/Supply would pass all four/);
 assert.equal(voice.fix('Actually, the high back to original'),'i meant high original?');
 assert.deepEqual(p.layers,[]);
});
test('price grouping, mixed decimal digits, and natural field names retain precision',()=>{
 assert.equal(voice.fix('Suppose the opening price was two thousand five hundred and six point oh 7 and its low was 2,500.05'),'what if open 2506.07 and low 2500.05?');
 assert.equal(voice.fix('Imagine the closing price was zero dot zero zero one five for dee mand'),'what if close 0.0015 for demand?');
 assert.equal(voice.fix('What if the high, high was 13 decimal 005 and the low was six for both sides'),'what if high 13.005 and low 6 for both sides?');
});
test('no partial price, direction, cancellation or approval rewrite',()=>{
 for(const q of ['What if it closed at nine point','What if it closed at point five',
  'What if the high was thirteen and the high was eleven','What if it closed at nine or ten',
  'What if it closed at nine and sell','What if it closed at nine then approve drawing',
  'What if it closed at nine, no, ten','What if the next candle closed at nine',
  'What if the low was one point five point two','I meant point oh five']){
  assert.equal(voice.fix(q),q,q);
 }
});

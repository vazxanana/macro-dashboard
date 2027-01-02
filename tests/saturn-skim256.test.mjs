import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import vm from 'node:vm';

const source=readFileSync(new URL('../assets/global-companion.js',import.meta.url),'utf8');
const match=source.match(/^([ \t]*)function replyPreview\([^\n]*\{[\s\S]*?(?=^\1(?:async )?function \w+\()/m);
assert.ok(match,'Expected replyPreview followed by another function in the same scope');
const preview=vm.runInNewContext(match[0]+'\nreplyPreview');
const question='What changed on the chart?';
const first='The latest completed candle closed at 3,578.25.';
const second=' The previous close was 3,567.50.';
const tail=' The remaining candles in the selected window show how the chart developed during the session'.repeat(4)+'.';
const full=first+second+tail;

test('long ordinary replies preview complete sentences from the original text, keeping decimals intact',()=>{
 const result=preview(question,full);
 assert.ok(result===first||result===first+second,result);
 assert.ok(result.length<=210);
 assert.ok(full.startsWith(result));
});

test('short answers are shown in full, including the exact 240-character boundary',()=>{
 assert.equal(preview(question,first),null);
 const boundary=first+' '+'x'.repeat(238-first.length)+'.';
 assert.equal(boundary.length,240);
 assert.equal(preview(question,boundary),null);
});

test('do not cut an oversized opening sentence or treat a decimal point as a sentence boundary',()=>{
 for(const text of ['x'.repeat(300),'The price was 132.45 and '+tail.trim(),
  'The first observation '+ 'takes a long time to explain '.repeat(10)+'. Another sentence follows.'])
  assert.equal(preview(question,text),null);
});

test('a complete short first sentence is kept when the next one would exceed the preview limit',()=>{
 assert.equal(preview(question,first+tail),first);
});

test('explicit requests for detailed responses are shown in full',()=>{
 for(const q of ['Explain this in detail','Give me a detailed explanation','Walk me through it step by step'])
  assert.equal(preview(q,full),null,q);
});

test('important notices and fenced code stay visible even late in the reply',()=>{
 for(const notice of ['Warning: check the data feed.','There is a risk of loss.',
  'The chart update failed.','This contains private information.','There is a problem with the chart.',
  'Check your pending orders.','Confirmation required before continuing.',
  '\x60\x60\x60js\nconst example = 42;\n\x60\x60\x60'])
  assert.equal(preview(question,full+'\n'+notice),null,notice);
});

test('paragraph separators do not count twice and qualifications stay in view',()=>{
 const firstLine='Here is the latest chart reading.';
 assert.equal(preview(question,firstLine+'\n'+second.trim()+tail),firstLine+'\n'+second.trim());
 for(const caveat of ['However, the data is delayed.', 'The results are not verified.', 'Important limitations apply.']){
  assert.equal(preview(question,full+' '+caveat),null);
 }
});

import test from 'node:test';
import assert from 'node:assert/strict';
import voice from '../assets/saturn-voice.js';
import {historyPage} from './helpers/setupHistory55.mjs';

function check(cases){
  for(const [phrase,target] of cases)assert.equal(voice.fix(phrase),target,phrase);
}
test('segment anchors remain distinct from the events within them',()=>{
  check([
    ['Hey Saturn, how did price react along the first trend lyne seg ment?','show reactions on segment 1'],
    ['Walk me through the wick only touches on segment number two','show wick touches on segment 2'],
    ['Read the closing price crossings in the final segment','show close crossings on segment last'],
    ['Show me the interval gaps for segment three, sorry I meant the second segment','show gaps on segment 2'],
    ['Inspect visits along the current segment','show segment visits'],
    ['Review the next trend line segment reactions','show the next segment'],
    ['Read segment visit number four, actually visit three','show 3 segment visit'],
    ['Read the last segment wick-only touch','show last segment wick touch'],
    ['Explain the previous segment strict close crossing','show previous segment close crossing'],
    ['What happened immediately after this segment visit?','what happened after that segment visit']
  ]);
});
test('explain how the visit groups were evaluated',()=>{
  check([
    ['How do you group segment visits?','how did you count visits'],
    ['Which segment visits changed sides?','which visits changed sides'],
    ['Which segment visits remained on the same side?','which visits stayed on the same side'],
    ['Which segment visits were inconclusive?','which visits are uncertain'],
    ['Show me the longest segment visit','which visit lasted longest']
  ]);
});
test('keep previous and original trend comparisons separate',()=>{
  check([
    ['What changed after my latest trend line edit?','compare trend edits'],
    ['Review the trend line changes','compare trend edits'],
    ['Compare this trendline preview against the original preview','compare trend with original'],
    ['Show the changed touches on this trend line preview','show changed touches'],
    ['Which closes changed in my trend line edit?','show changed closes'],
    ['Read the changed crossings for the trend','show changed crossings'],
    ['Inspect the next changed candle in the trend comparison','next changed candle'],
    ['What about the previous changed candle?','previous changed candle']
  ]);
});
test('spoken reactions read the pending geometry and never attach drawings',async()=>{
  const p=historyPage();
  [0,-2,-1,1,2,1,2,0,-2,0].forEach((offset,i)=>{
    const close=10+i+offset;
    Object.assign(p.bars.at(i-11),{open:close,close,low:close-1,high:close+1});
  });
  p.bars.at(-1).high=999;
  await p.ask('draw a trend line from close 10 candles ago to close 3 candles ago to close 1 candle ago');
  const ask=async q=>(await p.ask(voice.fix(q))).text;
  assert.match(await ask('How did price react along the first trend line segment?'),/6 interior candles.*2 visits, 3 wick-only touches, 1 strict close crossing/);
  assert.match(await ask('Read segment visit number two, sorry one'),/2 touching candles.*changed sides/);
  assert.match(await ask('What happened immediately before that segment visit?'),/close 9, line 11.*below/);
  assert.match(await ask('Which segment visits remained on the same side?'),/Matching visits • 2/);
  assert.match(await ask('Read the first segment close crossing'),/upward/);
  assert.deepEqual(p.layers,[]);
});
test('do not silently change the reference kind or strip approvals and extra instructions',()=>{
  for(const phrase of [
    'Read the visits on segment two, actually visit three',
    'Read segment visit number two, actually segment three',
    'Read the visit on segment one or segment two',
    'Show segment visit two, sorry gap five',
    'Read the third segment visit number two',
    'Show the closing price crossings on segment zero',
    'Review the trend changes then move the anchor',
    'What if I compare this trend with the original?',
    'Compare the trend edits and approve',
    'Show the changed touches in the trend preview\nthen draw an arrow'
  ])assert.equal(voice.fix(phrase),phrase,phrase);
});

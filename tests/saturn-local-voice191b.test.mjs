import test from 'node:test';
import assert from 'node:assert/strict';
import voice from '../assets/saturn-voice.js';
import {historyPage} from './helpers/setupHistory55.mjs';

test('isolate a price or leave it at the observed value in a spoken trial',()=>{
  for(const [phrase,q] of [
    ['What would happen if we changed only the opening price for dee mand?','what if only the open changed for demand?'],
    ['Would the retest pass if the closing price alone changed on both sides？','what if only the close changed for both sides?'],
    ['What if we kept the high unchanged for suh ply','what if the high stayed the same for supply?'],
    ['What would change if the low had remained unchanged?','what if the low stayed the same?'],
    ['Actually, in this candle trial, the closing price back to its original value','i meant close original?'],
    ['What if in this scenario, the high was fourteen, sorry thirteen for demand and supply?','what if high 13 for both sides?']
  ])assert.equal(voice.fix(phrase),q,phrase);
});

test('ask about evidence and compare explicit baselines without restoring a pin',()=>{
  for(const [phrase,q] of [
    ['Could you compare this candle trial against my pinned one for supply and demand?','compare this trial with the pinned trial for both sides?'],
    ['Contrast my current scenario with the prior candle trial','compare this trial with the previous trial?'],
    ['Compare this hypothetical candle with the real candle','compare with the actual candle?'],
    ['Walk me through the touch check in this trial for demand','explain the touch check for demand?'],
    ['Which of the candle fields made a difference?','which candle fields mattered?'],
    ['What are the fewest candle changes needed?','show minimum candle changes?'],
    ['Which candle changes worked by themselves?','which changes work alone?'],
    ['Which candle changes depend on each other for supply?','which changes need each other for supply?'],
    ['Show me all candle combinations','show candle combinations?'],
    ['Which candle combinations were invalid?','show invalid combinations?']
  ])assert.equal(voice.fix(phrase),q,phrase);
});

test('an isolated reading keeps the original two-field trial and chart unchanged',async()=>{
  const p=historyPage(),before=JSON.stringify(p.bars);
  const ask=async phrase=>(await p.ask(voice.fix(phrase))).text;
  await p.ask('show a trade opportunity');
  await ask('What would change if the high was thirteen and the closing price was eight for supply?');
  assert.match(await ask('What if we changed just the high?'),/Isolated scenario • high • supply 3\/4/);
  assert.match(await ask('What if we left the high as it was?'),/Isolated scenario • close • supply 3\/4/);
  assert.match(await ask('Compare this trial with the real candle?'),/high 11 → 13.*close 10 → 8/s);
  assert.equal(JSON.stringify(p.bars),before);
  assert.deepEqual(p.layers,[]);
});

test('keep chart edits, incomplete scopes, strategy scenarios and pin questions outside the candle rewrite',()=>{
  for(const q of [
    'Could you restore the pinned candle trial?',
    'Pin this candle trial？',
    'Compare this scenario against my pinned one?',
    'What if we changed just the high or low?',
    'Which candle changes worked alone and then mark the zone?',
    'Which candle combinations were invalid for demand or supply?',
    'What if we changed just the high and buy?',
    'What would change if the low was six and draw a box?',
    'What if we left the close unchanged\nthen sell',
    'Explain the body check for this trial on both sides?'
  ])assert.equal(voice.fix(q),q,q);
});

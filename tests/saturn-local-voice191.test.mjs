import test from 'node:test';
import assert from 'node:assert/strict';
import voice from '../assets/saturn-voice.js';
import tasks from '../assets/pet-tasks.js';
import {historyPage} from './helpers/setupHistory55.mjs';

test('recover scan requests after hesitations, restarts and split words',()=>{
  for(const phrase of [
    'Okay, Saturn, can you, can you show me a trade op por tunity?',
    'Hey Saturn, so, um, sh-show me a tra-trade op-opportunity',
    'Show me a, a trade, trade opportunity, here',
    'Have we got any tray ding oppurtunities right now?',
    'Are you picking up any traiding op por tunities?',
    'Any trading oppertunities here?',
    'Can we spot a trade opportoonity?',
    'Run a quick scan for a trayde op per tune it y for me please',
    'Could you have a quick look for a trade opport unity?'
  ])assert.equal(voice.fix(phrase),'show me an opportunity on this chart',phrase);
});

test('retain explicit scope and evidence through speech repairs',()=>{
  for(const [phrase,target] of [
    ['Take a quick look at naz dak one hundred h won for a trade opportunity','NAS100 1h'],
    ['Are there any signs of a trade oppor tune ity, on gold em fif teen','gold 15m'],
    ['Find me, find me a trade opportunity on silver four ours and then tell me what passed','silver 4h and show which checks passed'],
    ['Show me a trade opportunity, on panel two, talk me through the checks','panel two and explain why'],
    ['Do we, do we have a trade opportunity on gold 1h, sorry thirty mins and show me what failed','gold 30m and show which checks failed']
  ])assert.equal(voice.fix(phrase),'show me an opportunity on '+target,phrase);
  assert.equal(voice.fix('Can we take a look at panel three for a dee mand re test without switching charts'),
    'do you see a demand setup on panel three without switching');
});

test('spoken scan uses the requested chart reader and leaves the active panel and layers alone',async()=>{
  const p=historyPage(),other=historyPage();
  p.state.layout=2;
  p.state.market='xag';
  p.env.drawingChart=s=>s.activeChart===2?other.cx:p.cx;
  p.cx.bars=()=>{throw Error('incorrect panel');};
  const q=voice.fix('Okay, could you take a quick look at panel two gold one hour for a trade oppor tunity without switching charts and break down the checks?');
  assert.equal(q,'show me an opportunity on gold 1h on panel two and explain why without switching');
  const result=await tasks.run(tasks.chartRequest(q,p.env).review(),p.env);
  assert.match(result.text,/Panel 2.*Passed touch.*Failed touch/s);
  assert.equal(p.state.activeChart,1);
  assert.deepEqual([...p.layers,...other.layers],[]);
});

test('do not infer missing scope or discard a hypothetical, private or secondary instruction',()=>{
  for(const phrase of [
    'What if we spot a trade opportunity?',
    'If you find a trade oppor tunity, let me know',
    'Teach me how to run a quick scan for a trade opportunity',
    'Never show me a trade oppor tunity',
    'Remember any trade opportunities',
    'Are you picking up any trade opportunities on gold or silver?',
    'Any trading opportunities on panel two panel three?',
    'Show me a trade opportunity on gold gold',
    'Have we got a trade opportunity on gold 1h 4h?',
    'Run a scan for a trade opportunity without switching charts',
    'Take a look at gold for a supply setup and talk me through the checks',
    'Any trade opportunities then buy',
    'Show me a trade opportunity, on gold and draw a box',
    'Show me a trade opportunity\nthen approve'
  ])assert.equal(voice.fix(phrase),phrase,phrase);
});

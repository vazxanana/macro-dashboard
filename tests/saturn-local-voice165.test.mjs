import test from 'node:test';
import assert from 'node:assert/strict';
import voice from '../assets/saturn-voice.js';
import tasks from '../assets/pet-tasks.js';
import {historyPage} from './helpers/setupHistory55.mjs';

test('recover a hesitating restarted scan and repair independent fields without switching',async()=>{
  const raw='Um, scan, scan panel two silver fifteen minutes, sorry, I meant gold, actually, uh, time frame one hour for a trade set up and explain why without switching';
  const q=voice.fix(raw);
  assert.equal(q,'show me an opportunity on gold 1h on panel two and explain why without switching');
  const p=historyPage(),target=historyPage();
  p.state.layout=2;
  p.state.market='xag';
  p.env.drawingChart=s=>s.activeChart===2?target.cx:p.cx;
  p.cx.bars=()=>{throw Error('wrong panel');};
  const result=await tasks.run(tasks.chartRequest(q,p.env).review(),p.env);
  assert.match(result.text,/Panel 2.*Passed touch.*Failed touch/s);
  assert.equal(p.state.activeChart,1);
  assert.deepEqual([...target.layers,...p.layers],[]);
});

test('retain unstated scope and repair an instrument or panel after the noun',()=>{
  assert.equal(voice.fix('Check panel one gold four hours for setups, sorry panel three, I meant silver'),
    'show me an opportunity on silver 4h on panel three');
  assert.equal(voice.fix('Show me an opportunity on, um, on gold one hour, actually market is ex ay gee you ess dee instead'),
    'show me an opportunity on silver 1h');
  assert.equal(voice.fix('Scan gold for a trade setup, make that panel two without changing charts'),
    'show me an opportunity on gold on panel two without switching');
});

test('repair either member or the side while keeping the comparison time',()=>{
  assert.equal(voice.fix('Compare panels one and two on supply at the last common close, sorry first one should be panel three, actually demand'),
    'compare panels 3 and 2 on demand at the last common close');
  assert.equal(voice.fix('Compare panels one and two, I meant the second panel is four'),
    'compare panels 1 and 4');
  assert.equal(voice.fix('Which checks failed on pannel number two, actually passed checks, sorry panel one?'),
    'what passed on panel 1');
});

test('leave ambiguous corrections, conflicting labels and actions alone',()=>{
  for(const q of [
    'Scan silver for a trade setup, actually two',
    'Scan gold for a trade setup, I meant market one hour',
    'Scan gold for a trade setup, actually interval silver',
    'Scan gold or silver for a trade setup, sorry panel one',
    'Scan gold for a trade setup, actually sell',
    'Scan gold for a trade setup, sorry panel two and delete that',
    'Compare panels one and three, actually panel two',
    'Compare panels one and three, sorry first one is three',
    'Which checks failed on panel one, I meant panel two and confirm',
    'Um, approve drawing','Uh, sell gold now'
  ])assert.equal(voice.fix(q),q);
});

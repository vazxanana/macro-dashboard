import test from 'node:test';
import assert from 'node:assert/strict';
import voice from '../assets/saturn-voice.js';
import {historyPage} from './helpers/setupHistory55.mjs';

test('spoken corrections keep unrelated scan fields and preserve the original chart',async()=>{
 const p=historyPage();
 p.state.layout=2;
 let reads=0;
 p.cx.bars=()=>{reads++;return p.bars;};
 const ask=async q=>(await p.ask(voice.fix(q))).text;
 assert.match(await ask('how close are we to a supply retest on gold?'),/Supply 12 to 15/);
 assert.match(await ask('Hey Saturn, what did you pick up for my scan?'),/Checked panel 1.*1h/);
 assert.match(await ask('For that scan, um, I meant panel two, actually silver fifteen minutes'),/Requested panel 2.*15m/);
 assert.match(await ask('What changed in my scan?'),/Panel 1 → 2.*Market xau → xag.*Interval 1h → 15m/);
 assert.match(await ask('What was my first scan request?'),/Original target.*panel 1.*1h/);
 assert.match(await ask('I meant the first panel？'),/Would use panel 1.*15m.*No scan or request changed/);
 assert.match(await ask('What if I meant gold and the interval should be four hours'),/Would use panel 2.*4h/);
 assert.match(await ask('Read me back my scan details'),/Requested panel 2.*15m/);
 assert.equal(reads,1);
 assert.equal(p.state.activeChart,1);
 assert.deepEqual(p.layers,[]);
});

test('dictated field lists merge only across explicit repairs',()=>{
 assert.equal(voice.fix('Sorry, I mean the second panel and the symbol was silver and interval em fifteen'),'i meant silver 15m on panel 2');
 assert.equal(voice.fix('Change my scan to gold, pannel three, aitch one, sorry the market is silver'),'i meant silver 1h on panel three');
 assert.equal(voice.fix('Make that x a u u s d on the fourth panel for this scan'),'i meant gold on panel 4');
 assert.equal(voice.fix('I meant the panel number should be two'),'i meant panel two');
 assert.equal(voice.fix('I meant silver, actually gold?'),'what if i meant gold?');
});

test('ambiguous lists, named field mismatch and action tails remain untouched',()=>{
 for(const q of ['I meant silver and gold','I meant panel two, panel three','I meant silver or gold',
  'I meant panel two, actually the interval was silver','I meant panel two and execute',
  'I meant panel two and switch charts','I meant panel five','I meant 15','I meant panel two\nand gold',
  'I meant gold, actually silver, actually oil, actually bitcoin, actually gold']){
   assert.equal(voice.fix(q),q);
 }
});

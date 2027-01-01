import test from 'node:test';
import assert from 'node:assert/strict';
import voice from '../assets/saturn-voice.js';
import tasks from '../assets/pet-tasks.js';
import {historyPage} from './helpers/setupHistory55.mjs';

test('preserve evidence requests through the live transcription repair and chart ownership route',async()=>{
 for(const [q,suffix] of [
  ['Hey Saturn, could you sho me a trade set up here and walk me through the criteria?', 'and explain why'],
  ['What trading set ups are forming on the one hour gold chart and show me which criteria failed?', 'and show which checks failed'],
  ['Check panel number one, gold haitch one for a trade oppurtunity and tell me which checks passed.', 'and show which checks passed'],
  ['Identify a possible trading set-up on x ay you you ess dee and explain what is missing', 'and show which checks failed']
 ]){
  const p=historyPage(),fixed=voice.fix(q),request=tasks.chartRequest(fixed,p.env);
  assert.ok(fixed.endsWith(suffix),fixed);
  assert.ok(request.owns(),q);
  const result=await tasks.run(request.review(),p.env);
  assert.match(result.text,/Panel 1.*UTC/s,q);
  assert.match(result.text,suffix.endsWith('passed')?/Passed/:/Failed/,q);
  assert.deepEqual(p.layers,[]);
 }
});
test('spoken panel and instrument restrictions must survive through the scan',async()=>{
 for(const [q,target] of [
  ['Find a trade set up on the fifteen-minute naz deck chart in panel two','NAS100 15m on panel two'],
  ['Review panel number three, nas daq one hundred haitch four for trading setups','NAS100 4h on panel three'],
  ['Could we look for trade opportunities on gold em five in panel one','gold 5m on panel one'],
  ['Scan the four hour chart for trade opportunities','4h']
 ]){
  const p=historyPage(),fixed=voice.fix(q);
  assert.equal(fixed,'show me an opportunity on '+target,q);
  let reads=0;p.cx.bars=()=>{reads++;return p.bars;};
  assert.equal((await p.ask(fixed)).ok,false);
  assert.equal(reads,0);
  assert.deepEqual(p.layers,[]);
 }
});
test('natural questions can revisit a measured chart outcome without changing the chart',async()=>{
 const p=historyPage();
 await p.ask('did price close above 1 over ten candles?');
 const q=voice.fix('Could you tell me what happened over the next two candle sticks following each price match?');
 assert.equal(q,'what happened 2 candles after price match');
 assert.match((await p.ask(q)).text,/8 of 10 complete/);
 assert.equal(voice.fix('Walk me through out come marker number twenty one'),'explain outcome marker 21');
 assert.equal(voice.fix('Tell me about the next out-come marker'),'next outcome marker');
 assert.equal(voice.fix('Show me the difference between outcome drawing one versus drawing two'),'compare outcome drawings 1 and 2');
 assert.equal(voice.fix('Tell me which outcome markers share the same point'),'which markers overlap');
 assert.deepEqual(p.layers,[]);
});
test('do not complete ambiguous numbers, compound actions, or invalid targets',()=>{
 for(const q of ['Compare out come drawings won and too','Show me the trade setup on panel five and explain why',
  'Find a trade opportunity on gold or silver and show which checks failed',
  'Show me a trade opportunity and explain why then buy','Show a trade setup on gold at 2010 and explain why',
  'What happened twenty one candles after each price match and approve drawing',
  'Never show me a trade setup on nas deck and explain why','Compare outcome drawings one and two then delete one',
  'Show me a trade set up on panel two gold in panel three'])assert.equal(voice.fix(q),q,q);
});

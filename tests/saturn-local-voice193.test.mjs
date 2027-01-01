import test from 'node:test';
import assert from 'node:assert/strict';
import voice from '../assets/saturn-voice.js';
import {historyPage} from './helpers/setupHistory55.mjs';

test('recover spoken search scopes without silently replacing the chosen candle',()=>{
  for(const [phrase,target] of [
    ['Hey Saturn, could you pull up past eg zamples for my pinned trial on the dee mand side?', 'find historical examples of the pinned trial for demand'],
    ['Show me some historical matches for the real candle on supply, actually demand instead','find historical examples of the real candle for demand'],
    ['Find past examples like this current scenario for demand, sorry I meant the pinned scenario, actually on the sup ply side','find historical examples of the pinned scenario for supply'],
    ['List earlier ex amples of this hypothetical candle for demand','find historical examples of the hypothetical candle for demand'],
    ['Have we seen similar re tests before on the suh ply side?','find similar setups for supply'],
    ['Have we seen this set up before, for dee mand?','find similar setups for demand']
  ])assert.equal(voice.fix(phrase),target,phrase);
});
test('numbered examples distinguish two slots from a replacement to one reference',()=>{
  for(const [phrase,target] of [
    ['Compare historical examples one hundred and two versus example twenty five','compare examples 102 and 25'],
    ['Compare the first example with the third example','compare examples 1 and 3'],
    ['Compare example one against example two, sorry the second one should be number four','compare examples 1 and 4'],
    ['Contrast examples two and five, actually the first is example nine, sorry second one seven','compare examples 9 and 7'],
    ['Walk me through the fifth example, actually number six instead','inspect example 6'],
    ['Find me the nearest body check contrast for example three, sorry I meant example two','find the body contrast for example 2'],
    ['Please find the closest approach contrast','find the approach contrast'],
    ['Read the next historical example','next example'],
    ['Go to the previous example','previous example']
  ])assert.equal(voice.fix(phrase),target,phrase);
});
test('inspect previous evidence and disclose outcomes only on request',async()=>{
  const p=historyPage(),before=p.bars;
  before[159].open=10;
  const bars=JSON.stringify(before);
  const ask=async raw=>(await p.ask(voice.fix(raw))).text;
  await p.ask('show a trade opportunity');
  assert.match(await ask('Find past examples of the actual candle for dee mand'),/actual demand.*historical matches/i);
  const result=await ask('Compare eg zamples number one and number three, sorry second should be two');
  assert.match(result,/Example 1 vs Example 2/);
  assert.doesNotMatch(result,/Next close/);
  assert.match(await ask('Compare the candles of both examples'),/Open .*high .*low .*close/);
  assert.match(await ask('Swap the order of these examples'),/Example 2 vs Example 1/);
  assert.match(await ask('Compare outcomes for both examples'),/Next close.*Next close/s);
  assert.match(await ask('Find examples with no shared history'),/no shared candles/);
  assert.equal(JSON.stringify(p.bars),bars);
  assert.deepEqual(p.layers,[]);
});
test('spoken historical context routes only narrowly identified follow-ups',()=>{
  for(const [raw,want] of [
    ['How much history do both examples share?', 'how much history do they share'],
    ['What happened right after the selected example?', 'what happened after that example'],
    ['How did you choose these examples?', 'how were these examples selected'],
    ['Show me the gaps in the examples','show example gaps'],
    ['Explain the touch check difference between these examples','explain their touch difference']
  ])assert.equal(voice.fix(raw),want,raw);
});
test('do not guess intent, silently replace a reference or turn a question into an action',()=>{
  for(const raw of [
    'Compare examples one hundred and two',
    'Compare examples one and two, actually three',
    'Compare examples one and two, sorry second is one',
    'Compare example zero versus example three',
    'Find earlier examples of the pinned trial for supply or demand',
    'Find past examples of the actual candle on panel two',
    'Find past examples of my pinned trial and draw a box',
    'What if you compare examples one and two?',
    'Can you draw the compared examples as a channel?',
    'Show me the next example and approve',
    'Remember example two',
    'Compare examples one and two\nthen sell'
  ])assert.equal(voice.fix(raw),raw,raw);
});

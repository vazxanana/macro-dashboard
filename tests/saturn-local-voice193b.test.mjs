import test from 'node:test';
import assert from 'node:assert/strict';
import voice from '../assets/saturn-voice.js';
import {historyPage} from './helpers/setupHistory55.mjs';

async function pair(){
  const p=historyPage();
  p.bars[159].open=10;
  p.bars[179].high=12;
  await p.ask('show a trade opportunity');
  await p.ask('have we seen this setup before?');
  await p.ask('compare examples 1 and 2');
  p.speak=async raw=>(await p.ask(voice.fix(raw))).text;
  return p;
}

test('geometry aliases preserve the endpoints and the chosen price source',()=>{
  for(const [style,target] of [
    ['a full range box','a range box'],['a candle body box','a body box'],
    ['a common range','a shared range'],['an overlapping body box','a shared body'],
    ['a line connecting the highs','a high line'],['a line between the lows','a low line'],
    ['a line through the closing prices','a close line'],['a high and low channel','a channel'],
    ['fee bo na chi','fibonacci'],['reverse fib','reversed fibonacci'],
    ['fib oh nachi extensions','fib extensions'],['a fib from the closes','a close fib']
  ])assert.equal(voice.fix('Preview the pair of examples with '+style),'preview example pair with '+target,style);
});
test('questions about creating or changing the preview remain illustrative',async()=>{
  const p=await pair();
  assert.match(await p.speak('Could you pre view the eg zample pair with a wick channel'),/Illustration only/);
  assert.equal((await p.ask('approve drawing')).ok,false);
  await p.speak('Preview both compared examples with labels');
  assert.match(await p.speak('What if we moved label bee to example number three'),/Illustration only.*B • example 3/s);
  assert.match(await p.speak('Use a line between the highs on this example preview？'),/Illustration only/);
  assert.match(await p.ask('review example preview').then(r=>r.text),/labels.*B • example 2/s);
  assert.deepEqual(p.layers,[]);
});
test('spoken anchor repairs keep the chosen label independent of chronological order',async()=>{
  const p=await pair();
  await p.speak('Show me a preview of the historical pair with labels');
  assert.match(await p.speak('Read example anchor ay'),/A • example 1 • later candle/);
  assert.match(await p.speak('Replace the older candle with example number four, sorry I meant three'),/B • example 2 → example 3/);
  assert.match(await p.speak('Swap the labels on this example preview'),/A • example 3.*B • example 1/s);
  assert.match(await p.speak('Which candles does the example preview use?'),/Earlier • example 3.*intervening candles excluded/);
  assert.deepEqual(p.layers,[]);
});
test('spoken changes and history refer only to the pending example preview',async()=>{
  const p=await pair();
  await p.speak('Preview the pair of examples as labels');
  await p.speak('Use a wick channel for the example preview');
  assert.match(await p.speak('What has changed in this example preview?'),/labels → a channel/);
  assert.match(await p.speak('Explain this example preview'),/High and low channel/);
  assert.match(await p.speak('Undo the last example preview edit'),/labels/);
  assert.match(await p.speak('Redo the change to this example preview'),/channel/);
  assert.match(await p.speak('Read the example preview history'),/Current • .*channel/);
  assert.match(await p.speak('Go back to the first example preview'),/labels/);
  assert.deepEqual(p.layers,[]);
});
test('ambiguous and mixed commands never become isolated preview changes',()=>{
  for(const raw of [
    'Preview the example pair with labels or zones',
    'Preview the pair of examples with a range box and approve',
    'Replace example bee with example two or three',
    'Replace the older candle with example three, sorry label A',
    'Replace the earlier candle with example zero',
    'Undo the last example preview edit and sell',
    'Use a channel in the example preview and save',
    'Do not swap the example labels A and B',
    'If I moved label A to example three what would happen?',
    'Preview the example pair with a high line\nthen approve',
    'Show the first example'
  ])assert.equal(voice.fix(raw),raw,raw);
});

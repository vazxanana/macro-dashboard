import test from 'node:test';
import assert from 'node:assert/strict';
import V from '../assets/saturn-voice.js';
import {historyPage} from './helpers/setupHistory55.mjs';

test('spoken setup nouns route to the chart reading without a chart change',async()=>{
 for(const q of [
  'Hey Saturn, can you sho me a trade set up?',
  'Are we seeing any trading setups here right now?',
  'Scan the active chart for oppor tunities.',
  'Check this chart for an opper tunity',
  'Could you find a trade oppor tune it tea?',
  'Show a trade opportunity'
 ]){
  const p=historyPage(),fixed=V.fix(q);
  assert.equal(fixed,'show me an opportunity on this chart',q);
  assert.match((await p.ask(fixed)).text,/Panel 1.*UTC/,q);
  assert.deepEqual(p.layers,[]);
 }
});
test('market accents, spelled intervals and panel restrictions survive normalization',async()=>{
 for(const [q,target] of [
  ['Show me a trade set-up on nas deck one hundred aitch four','NAS100 4h'],
  ['Scan the nas dak on the fifteen-minute chart for any oppurtunities','NAS100 15m'],
  ['Review gold em five for setups','gold 5m'],
  ['Do you see a trading set up in panel two?','panel two']
 ]){
  const p=historyPage(),fixed=V.fix(q);
  assert.equal(fixed,'show me an opportunity on '+target,q);
  let reads=0;p.cx.bars=()=>{reads++;return p.bars;};
  assert.equal((await p.ask(fixed)).ok,false);
  assert.equal(reads,0);assert.deepEqual(p.layers,[]);
 }
});
test('an explicit current target keeps its hour interval',async()=>{
 const p=historyPage(),fixed=V.fix('scan gold on the one hour chart for a set up');
 assert.equal(fixed,'show me an opportunity on gold 1h');
 assert.match((await p.ask(fixed)).text,/Panel 1.*UTC/);
 assert.deepEqual(p.layers,[]);
});
test('orders, prices, unclear sounds, multiple targets and unrelated setups remain untouched',()=>{
 for(const q of [
  'set up a trade on gold','show my setup','show me a set up','show a job opportunity',
  'show a trade setup on gold at 2000','show me a trade setup on gold at 1.5',
  'show me a trade setup on gold for hours','show a trade setup on gold or silver',
  'buy a trade setup on nas deck','show a trade set up and then buy',
  'approve a trade setup','scan this chart for a trade setup and place an order',
  'do not show a trade opportunity','show me a trade setup on panel 5',
  'show a trade setup on gold won minute','show a trade setup on gold or sell',
  'show me a trade setup on gold, actually silver','show me a trade setup on gold 1 h and delete it'
 ])assert.equal(V.fix(q),q);
});

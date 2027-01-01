import test from 'node:test';
import assert from 'node:assert/strict';
import voice from '../assets/saturn-voice.js';
import {marked,review} from './helpers/markedZones.mjs';

function check(cases){
  for(const [raw,want] of cases)assert.equal(voice.fix(raw),want,raw);
}
async function session(){
  const p=await marked(true);
  p.add(10,12);p.add(16,17);p.add(17,18,16,17);p.add(15.5,16);p.add(10,11,8);p.add(4,11,3);
  p.bars.at(-1).high=999;
  await p.ask(review);
  p.read=async q=>(await p.ask(voice.fix(q))).text;
  return p;
}
test('anchored spoken comparisons preserve each event type and the requested closed history',()=>{
  check([
    ['Hey Saturn, compare the first sup ply zone visit against the second supply visit for two completed bars','compare 1 and 2 supply visits over 2 closed candles'],
    ['Contrast the fourth with the most recent dee mand zone touches over the next twenty four candles','compare 4 and latest demand touches over 24 closed candles'],
    ['Compare marked supply breaks number five versus number seven using ten bars','compare 5 and 7 supply breaks over 10 closed candles'],
    ['Compare demand returns three with four after one closed bar','compare 3 and 4 demand returns over 1 closed candle'],
    ['Compare this touch versus the first demand zone touch over two candles','compare this touch with the 1 demand touch over 2 closed candles'],
    ['Compare the selected event against the previous one','compare this event with the previous one'],
    ['Compare these events over one hundred candles','compare them over 100 closed candles']
  ]);
});
test('repair only explicit fields and preserve the rest of the comparison',()=>{
  check([
    ['Compare first and second demand visits over thirty bars, sorry two candles, actually supply','compare 1 and 2 supply visits over 2 closed candles'],
    ['Compare first and second supply breaks, actually the second one should be the fourth','compare 1 and 4 supply breaks'],
    ['Contrast the fourth and latest supply touches, sorry first should be second, actually the window should be six bars','compare 2 and latest supply touches over 6 closed candles'],
    ['Compare this visit with the third demand visit, sorry the second is fifth, actually supply','compare this visit with the 5 supply visit']
  ]);
});
test('visit end, start and follow-up questions use real recorded events only',async()=>{
  const p=await session();
  assert.match(await p.read('Compare first and second suh ply zone visits using two closed bars'),/A • supply visit 1.*B • supply visit 2/s);
  assert.match(await p.read('Which compared event moved further?'),/B greater by 4\.5/);
  assert.match(await p.read('Which visit had more zone touches?'),/A greater by 1/);
  assert.match(await p.read('Measure from the finish of both visits'),/visit end.*close 16 → 15\.5/s);
  assert.match(await p.read('Which event closed back inside the zone first?'),/A reached an inside close/);
  assert.doesNotMatch(await p.read('Show me the bars behind this event comparison'),/999/);
  assert.match(await p.read('Compare from the beginning of each marked visit'),/event start/);
  assert.equal(p.layers.length,1);
});
test('a relative anchor and swapped pair keep a verifiable selection',async()=>{
  const p=await session();
  await p.ask('show second supply visit');
  assert.match(await p.read('Compare this visit against the previous visit for two candles'),/A • supply visit 2.*B • supply visit 1/s);
  assert.match(await p.read('Reverse the order of the compared events'),/A • supply visit 1/s);
  await p.read('Inspect the first event in the comparison');
  assert.match((await p.ask('what happened next')).text,/Close 10 to 16/);
  assert.equal(p.layers.length,1);
});
test('ambiguous anchors, mismatched event kinds and mixed commands remain unchanged',()=>{
  for(const phrase of [
    'Compare first and first supply visits',
    'Compare first demand touch with second supply touch',
    'Compare the first supply break against the second supply touch',
    'Compare the selected visit against the previous break',
    'Compare supply visits two and three over one hundred and one candles',
    'Compare first and second supply visits over ten bars, actually two',
    'Compare first and second supply visits, sorry second is three, actually second is four',
    'Compare these events over zero candles','Compare first and second supply visits and approve',
    'Compare first and second demand touches then sell','Reverse the event comparison?',
    'Compare the first and last supply visits\nthen draw a box'
  ])assert.equal(voice.fix(phrase),phrase,phrase);
});

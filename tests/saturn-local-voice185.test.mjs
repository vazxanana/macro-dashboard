import test from 'node:test';
import assert from 'node:assert/strict';
import voice from '../assets/saturn-voice.js';

test('scan diagnostics distinguish a fresh check from reviewing earlier evidence',()=>{
 for(const [raw,want] of [
  ['Saturn, could you check my trade set up data quality?','check setup data'],
  ['Do we have enough closed bars for an opportunity scan?','check setup data'],
  ['Why did my set up scan fail?','what blocked the scan'],
  ['How many more closed candles do we still need?','how many more candles do we need'],
  ['Are there gaps between those bars?','show candle gaps'],
  ['List the broken candles','show candle errors'],
  ['Read the next page of bad bars','next page of candle errors'],
  ['Show me the previous invalid candles','previous page of candle errors'],
  ['Is my scan data ready yet?','what changed in the scan data'],
  ['Why do we need fifty closed bars?','why do you need 50 candles'],
  ['Which candle are you leaving out?','which candle is excluded']
 ])assert.equal(voice.fix(raw),want,raw);
});
test('follow existing setup evidence, correct one named interval and keep recovery hypothetical',()=>{
 for(const [raw,want] of [
  ['Which setup pairs can we still use?','compare setup coverage'],
  ['Walk me through the next setup pair','show next setup pair'],
  ['Which time frame is blocking the most pairs?','show feed priorities'],
  ['Where did that reference close come from?','show reference evidence'],
  ['What if the haitch four feed came back?','what would restoring 4h unlock'],
  ['What would fixing the weekly feed unlock?','what would restoring 1w unlock'],
  ['Please explain the multi time frame setup evidence on dee one','show setup evidence on 1d'],
  ['Show me the set up check list for em fif teen','show setup checklist on 15m'],
  ['Read the set up criteria for one hour, sorry I meant four ours','show setup checklist on 4h'],
  ['Compare setup coverage between daily and four hours','compare setup evidence for 1d and 4h'],
  ['Compare the setup evidence across weekly versus daily, actually the second one should be haitch four','compare setup evidence for 1w and 4h']
 ])assert.equal(voice.fix(raw),want,raw);
});
test('ambiguous corrections and actions must not become read-only evidence requests',()=>{
 for(const raw of [
  'Show setup evidence on seven hours','Compare setup evidence on weekly and weekly',
  'Compare setup evidence for daily and one hour, sorry four hours',
  'Compare setup evidence for weekly and daily and four hours',
  'Show setup evidence on four hours, actually the second one is daily',
  'Show setup evidence for gold four hours','Fix the four hour feed now',
  'Check my setup data and approve','Show setup evidence on daily then buy',
  'Never inspect the setup candles','"Check setup data"','Review setup data\nthen switch panels'
 ])assert.equal(voice.fix(raw),raw,raw);
});

test('common opportunity mishearings use the read-only scan and preserve the evidence request',()=>{
 for(const [raw,want] of [
  ['Show a trade oppurtunity','show me an opportunity on this chart'],
  ['Hey Saturn, sho me a traid op por tune it y on naz dak one hundred h won','show me an opportunity on NAS100 1h'],
  ['Could you find a trade op er tune it y on gold four ours?','show me an opportunity on gold 4h'],
  ['Give me a chart set up on silver em fif teen','show me an opportunity on silver 15m'],
  ['Scan gold one hour for a trade set up, actually thirty mins and explain why','show me an opportunity on gold 30m and explain why'],
  ['Can we see an opportunity on gold 4 hrs, sorry I meant fifteen mins and show which checks failed','show me an opportunity on gold 15m and show which checks failed']
 ])assert.equal(voice.fix(raw),want,raw);
});
test('supply and demand corrections retain every untouched scan field',()=>{
 for(const [raw,want] of [
  ['How close are we to a sup ply re-test?','do you see a supply setup on this chart'],
  ['Do you see a de mand set up on gold one hour, actually supply','do you see a supply setup on gold 1h'],
  ['Show me a supply setup, sorry demand on gold one hour','do you see a demand setup on gold 1h'],
  ['Check silver one hour for a supply setup, I meant demand and four hours','do you see a demand setup on silver 4h'],
  ['Show me a trade opportunity on nasdaq one hundred 1h on panel two, sorry demand, actually thirty mins without switching charts','do you see a demand setup on NAS100 30m on panel two without switching'],
  ['Scan panel three for a demand retest, actually supply on gold 15m without changing panels','do you see a supply setup on gold 15m on panel three without switching'],
  ['Find a supply setup on gold 1h, sorry I meant demand on silver, make that 4h','do you see a demand setup on silver 4h']
 ])assert.equal(voice.fix(raw),want,raw);
});
test('no trade action, uncertain scope, secondary instruction or missing evidence is hidden',()=>{
 for(const raw of [
  'Buy the demand setup on gold','Show a trade opportunity and place an order',
  'Do not show me a supply setup','Show a supply setup or a demand setup',
  'Scan gold for a supply setup and approve','Show a supply setup on gold, actually demand and sell',
  'Show a supply setup on gold, sorry demand and draw a box','Show a demand setup without switching',
  'Show me a supply setup on gold and show which checks failed','Show a supply setup on gold, sorry fifteen',
  'Show a trade opportunity on gold, I meant 7h','Show a supply setup on gold, sorry panel five',
  '"Show a trade setup on gold"','Show a supply setup on gold\nthen switch to silver'
 ])assert.equal(voice.fix(raw),raw,raw);
});

import test from 'node:test';
import assert from 'node:assert/strict';
import tasks from '../assets/pet-tasks.js';

const parse=tasks.tradeControlIntent;
const group={action:'bulk',mode:'halfProtect',scope:'chart'};

test('dependent protection is one explicit half reduction followed by entry stops',()=>{
 for(const [text,side] of [
  ['close half of each short position then move the remaining stops to breakeven','sell'],
  ['close half of each short then move the remaining stops to breakeven','sell'],
  ['reduce all shorts by half then move their stops to entry','sell'],
  ['close 50% of every long trade, then move their remaining stops to break even','buy'],
  ['reduce each open buy trade by 50% and then move their stop losses to break-even','buy'],
  ['close half of all my open positions and move their stops to entry'],
  ['reduce all positions by half then move the remaining stop-losses to entry']
 ]){
  const expected={...group,...(side?{side}:{})};
  assert.deepEqual(parse(text),expected,text);
  assert.deepEqual(parse(text+' across all markets'),{...expected,scope:'all'},text);
  assert.deepEqual(parse('Saturn, please '+text+' on ES.'),{...expected,market:'es'},text);
 }
});
test('a market attached to the reduction applies to the same remaining stops',()=>{
 assert.deepEqual(parse('reduce all shorts on Gold by half then move their stops to entry'),
  {...group,market:'xau',side:'sell'});
 assert.deepEqual(parse('close half of each position on NQ then move the remaining stops to breakeven'),
  {...group,market:'nq'});
});
test('mixed scopes, unrelated groups, wrong sizes and independent stop instructions never become paired operations',()=>{
 for(const text of [
  'close half of each short position then move the remaining stops to breakeven?',
  'reduce all longs by half then move their stops to entry if profitable',
  'never reduce all shorts by half then move their stops to entry',
  'reduce all shorts by half then move their stops to entry on unknown',
  'reduce all shorts by half on NQ then move their stops to entry on ES',
  'reduce all shorts by half on NQ then move their stops to entry across all markets',
  'close half of each position then move all positions to breakeven',
  'reduce all longs by half then move all longs to entry',
  'reduce all shorts by half then move their stops to entry then close all longs',
  'reduce all longs by half and reduce all shorts by half then move their stops to entry',
  'close half of each short then move their stops to 0',
  'reduce all positions by 30% then move their stops to entry',
  'reduce all positions by half then move stops to entry',
  'close half of each short then move the remaining stops to breakeven and buy 1 lot',
  'close half of each pending order then move their stops to breakeven',
  'cancel all pending orders then move their stops to entry'
 ])assert.ok([undefined,'clarify'].includes(parse(text)?.action),text);
});
test('single reductions, single breakeven and disjoint independent requests preserve their routes',()=>{
 assert.deepEqual(parse('close half of each short position'),{...group,mode:'half',side:'sell'});
 assert.deepEqual(parse('move all longs to entry'),{...group,mode:'breakeven',side:'buy'});
 assert.deepEqual(parse('reduce all shorts by half then move all longs to entry'),
  {...group,mode:'combined',actions:[{mode:'half',side:'sell'},{mode:'breakeven',side:'buy'}]});
});

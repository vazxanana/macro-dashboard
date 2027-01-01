import test from 'node:test';
import assert from 'node:assert/strict';
import tasks from '../assets/pet-tasks.js';

const parse=tasks.tradeControlIntent;
const base={action:'bulk',scope:'chart',mode:'breakeven'};
const short={mode:'breakeven',side:'sell'};
const long={mode:'breakeven',side:'buy'};
test('breakeven groups preserve explicit direction and market scope',()=>{
 for(const [subject,side] of [['short positions','sell'],['shorts','sell'],['sell stops','sell'],['longs','buy'],['buy trades','buy'],['long stop losses','buy'],['positions'],['stops'],['my demo open trades']]){
  const expected={...base,...(side?{side}:{})};
  for(const price of ['entry','break even','break-even','breakeven']){
   assert.deepEqual(parse('move all '+subject+' to '+price),expected);
   assert.deepEqual(parse('Saturn, please move all '+subject+' to '+price+' across all markets.'),{...expected,scope:'all'});
   assert.deepEqual(parse('move all '+subject+' on ES to '+price),{...expected,market:'es'});
   assert.deepEqual(parse('move all '+subject+' to '+price+' on Gold'),{...expected,market:'xau'});
  }
 }
});
test('distinct positions and pending orders can be reviewed together in the stated order',()=>{
 const combined={action:'bulk',mode:'combined',scope:'chart'};
 assert.deepEqual(parse('move all longs to entry then close all shorts'),{
  ...combined,actions:[long,{mode:'positions',side:'sell'}]
 });
 assert.deepEqual(parse('move all short positions to breakeven and move all longs to entry across all markets'),{
  ...combined,scope:'all',actions:[short,long]
 });
 assert.deepEqual(parse('cancel all buy limits on ES then move all shorts on NQ to entry'),{
  ...combined,scope:'named',actions:[{mode:'cancel',side:'buy',orderKind:'limit',market:'es'},{...short,market:'nq'}]
 });
 assert.deepEqual(parse('move all shorts to entry on NQ then close all short positions on Gold'),{
  ...combined,scope:'named',actions:[{...short,market:'nq'},{mode:'positions',side:'sell',market:'xau'}]
 });
 assert.deepEqual(parse('move all stops to break even then cancel all pending orders'),{
  ...combined,actions:[{mode:'breakeven'},{mode:'cancel'}]
 });
});
test('overlap with a close or another stop move is rejected in either order',()=>{
 for(const text of [
  'move all stops to entry then close all longs',
  'close all shorts then move all sell positions to breakeven',
  'move all short positions to entry and move all stops to breakeven',
  'move all longs to entry and close all positions',
  'move all short positions on BTC to entry then close all shorts on Bitcoin'
 ])assert.equal(parse(text)?.action,'clarify',text);
});
test('invalid market scope, incomplete clauses and conditional requests never become a bulk action',()=>{
 for(const text of [
  'move all stops to entry on NQ across all markets','move all shorts to entry on NQ and close all longs',
  'move all stops on NQ and ES to entry','move all longs to entry and move all shorts to entry on unknown',
  'move all shorts to entry if price rises','move all short positions to entry?',
  'never move all positions to entry','move all stops to 19600','move all pending orders to entry',
  'move all buy limit orders to breakeven','move all stops to entry plus 2','move all stops to breakeven and sell NQ',
  'move all short positions to breakeven then flatten this chart','move all short positions to breakeven except Gold'
 ])assert.ok([undefined,'clarify'].includes(parse(text)?.action),text);
 assert.deepEqual(parse('move my stop to breakeven'),{action:'breakeven',unique:true});
});

import test from 'node:test';
import assert from 'node:assert/strict';
import tasks from '../assets/pet-tasks.js';

const parse=tasks.tradeControlIntent;
const short={mode:'half',side:'sell'},long={mode:'half',side:'buy'};
const chart={action:'bulk',scope:'chart'};
test('explicit half reductions preserve direction, market and scope',()=>{
 for(const [subject,step] of [
  ['close half of each short position',short],['close half of all long positions',long],
  ['close 50% of each open position',{mode:'half'}],['reduce all shorts by half',short],
  ['reduce each buy trade by 50%',long],['close half of every sell position',short],
  ['reduce all my open trades by half',{mode:'half'}],['close 50% of all longs',long]
 ]){
  assert.deepEqual(parse(subject),{...chart,...step},subject);
  assert.deepEqual(parse('Saturn, please '+subject+' for ES.'),{...chart,...step,market:'es'},subject);
  assert.deepEqual(parse(subject+' across all markets'),{...chart,...step,scope:'all'},subject);
 }
});
test('combined and named groups preserve half instructions and order',()=>{
 const combined={...chart,mode:'combined'};
 assert.deepEqual(parse('close half of each short position then cancel all buy limits'),{
  ...combined,actions:[short,{mode:'cancel',side:'buy',orderKind:'limit'}]
 });
 assert.deepEqual(parse('move all longs to entry and then reduce all shorts by half across all markets'),{
  ...combined,scope:'all',actions:[{mode:'breakeven',side:'buy'},short]
 });
 assert.deepEqual(parse('reduce all shorts on ES by half then cancel all pending orders on NQ'),{
  ...combined,scope:'named',actions:[{...short,market:'es'},{mode:'cancel',market:'nq'}]
 });
 assert.deepEqual(parse('close all long positions on ES then close 50% of each long trade on NQ'),{
  ...combined,scope:'named',actions:[{mode:'positions',market:'es',side:'buy'},{...long,market:'nq'}]
 });
 assert.deepEqual(parse('reduce all shorts by half and close half of each long position'),{
  ...combined,actions:[short,long]
 });
});
test('cannot reduce the same open positions twice or also move or close them',()=>{
 for(const text of [
  'reduce all shorts by half then close all short positions',
  'move all positions to breakeven then reduce all longs by half',
  'close half of all positions and close half of each short trade',
  'close half of all long positions then move all longs to entry',
  'reduce all shorts on Bitcoin by half and close all shorts on BTC',
  'close half of each short position on Gold then reduce each sell trade on XAUUSD by half'
 ])assert.equal(parse(text)?.action,'clarify',text);
});
test('unsupported fractions, pending orders and ambiguous qualifiers cannot broaden to a bulk action',()=>{
 for(const text of [
  'close half my long positions','close 50% of each pending order','close half of each position on ES then close all longs',
  'close half of all short trades?','reduce all shorts by 50 lots','reduce all positions by 25%',
  'close half of each short position only if profitable','never close half of all positions',
  'reduce all shorts by half then buy 1 lot','reduce all short positions on ES by half across all markets',
  'close 50% of each long position on unknown','reduce all sell trades by half unless stopped',
  'reduce all positions by half on ES and NQ','close all positions then close 30% of each trade'
 ])assert.ok([undefined,'clarify'].includes(parse(text)?.action),text);
 assert.deepEqual(parse('close half of my short trade on MNQ'),{action:'half',side:'sell',unique:true,market:'mnq'});
});

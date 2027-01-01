import test from 'node:test';
import assert from 'node:assert/strict';
import tasks from '../assets/pet-tasks.js';
const parse=tasks.tradeControlIntent;

test('chart picker reads only explicitly scoped ticket lists',()=>{
 for(const [line,filter,side] of [
  ['list my chart tickets','all'],
  ['show my orders on this chart','all'],
  ['list my pending orders on this chart','resting'],
  ['show open positions on this chart','open'],
  ['show my buy positions on this chart','open','buy'],
  ['Hey Saturn, please list all my demo waiting sell orders on the current chart.','resting','sell'],
  ['show me the active chart tickets','all'],
  ['bring up the ticket picker','all'],
  ['open demo order picker','all'],
  ['list my long positions for this market','open','buy'],
  ['display short trades on the active chart','all','sell'],
 ])assert.deepEqual(parse(line),{action:'pick',filter,...(side?{side}:{})},line);
});
test('questions about cancellation and closing can only list candidates',()=>{
 for(const [q,filter,side] of [
  ['which orders can I cancel on this chart?','resting'],
  ['what buy orders can I cancel on this market?','resting','buy'],
  ['which open positions can I close on the current chart?','open'],
  ['which short positions can I close on this chart？','open','sell'],
 ])assert.deepEqual(parse(q),{action:'pick',filter,...(side?{side}:{})},q);
});
test('picker never absorbs existing trade panel, bulk or unique routes',()=>{
 for(const q of ['show open orders','show my pending orders','open positions','show trades'])
  assert.deepEqual(parse(q),{action:'show',tab:'open'},q);
 assert.deepEqual(parse('cancel my pending order'),{action:'cancel',unique:true});
 assert.deepEqual(parse('close my buy position'),{action:'close',unique:true,side:'buy'});
 assert.equal(parse('cancel all pending orders').action,'bulk');
 assert.equal(parse('show my draft').action,'inspect');
});
test('mixed instructions and unrequested markets never become a picker or trade',()=>{
 for(const q of [
  'show my orders on this chart then cancel them','list my chart tickets and close all',
  'show orders on this chart and sell','show pending orders on ES','list positions across all markets',
  'list demo 1234 orders on this chart','list live orders on this chart','show my chart tickets except NQ',
  'which orders can I cancel on this chart and buy?','show my buy and sell orders on this chart',
  'show my pending positions on this chart','which open positions can I cancel on this chart?',
  'what pending orders can i close on this chart?','show pending orders on this chart\ncancel all orders',
  'show ticket picker for ES','which orders can i cancel on nq?'
 ])assert.ok([undefined,'clarify'].includes(parse(q)?.action),q);
});

import test from 'node:test';
import assert from 'node:assert/strict';
import tasks from '../assets/pet-tasks.js';
const parse=tasks.tradeControlIntent;

test('demo account labels preserve case, non-English words and leading zero suffixes',()=>{
 for(const [q,value] of [
  ['rename demo 0123 to London','London'],
  ['label demo account 0123 as London','London'],
  ['Hey Saturn, please label my demo account ending in 0123 as São Paulo A-2.','São Paulo A-2'],
  ['rename demo 0123 to '+'A'.repeat(36),'A'.repeat(36)],
  ['clear label on demo 0123',null],
  ['remove the label from my demo 0123',null]
 ])assert.deepEqual(parse(q),{action:'label',tail:'0123',scope:'account',value},q);
});

test('position labels preserve the exact side or require a unique chart match',()=>{
 for(const [q,value,side] of [
  ['label my buy position on demo 1234 as Breakout','Breakout','buy'],
  ['label my position on demo 1234 as Retest','Retest'],
  ['rename the SELL trade on my demo 1234 to NY Swing','NY Swing','sell'],
  ['clear the label on my sell position on demo 1234',null,'sell'],
  ['remove label from my trade for demo account 1234',null]
 ])assert.deepEqual(parse(q),{action:'label',tail:'1234',scope:'position',...(side?{side}:{}),value},q);
});

test('reject unsafe, ambiguous and compound labels with no settings or trade actions',()=>{
 for(const q of [
  'rename demo 1234 to '+'A'.repeat(37),'rename demo 1234 to','label live 1234 as London',
  'label account 1234 as London','rename demo 12345 to London','label demo 1234 as Paris?',
  'label demo 1234 as X\u202eParis','rename demo 1234 to A\u0007B','rename demo 1234 to A\tB',
  'clear demo 1234','clear label on demo 1234 and demo 2345','label demo 1234 as Paris demo 2345',
  'label demo 1234 as London and buy','rename demo 1234 to London then cancel orders',
  'rename demo 1234 to East; sell','rename demo 1234 to West close all positions',
  'label my positions on demo 1234 as Retest','label my buy position on demo 1234 as Breakout and set risk to 1%',
  'clear the label on my sell position on demo 1234 then close it','do not rename demo 1234 to London'
 ])assert.ok([undefined,'clarify'].includes(parse(q)?.action),q);
});

test('existing settings and order commands remain separate',()=>{
 assert.deepEqual(parse('show demo 1234'),{action:'account',tail:'1234',field:'show'});
 assert.deepEqual(parse('set risk on demo 1234 to 0.5%'),{action:'account',tail:'1234',field:'risk',value:50});
 assert.deepEqual(parse('show my draft'),{action:'inspect'});
});

test('a named demo account lookup is read only and scoped to a single label',()=>{
 for(const q of ['show demo account named London','find demo account labelled London',
  'open demo account called London','show me my demo account labeled London'])
  assert.deepEqual(parse(q),{action:'findLabel',value:'London'},q);
 for(const q of ['open live account called London','show demo account named London and sell',
  'find demo account labelled London then close','show demo account named '+ 'X'.repeat(37)])
  assert.ok([undefined,'clarify'].includes(parse(q)?.action),q);
});

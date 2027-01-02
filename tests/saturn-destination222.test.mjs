import test from 'node:test';
import assert from 'node:assert/strict';
import tasks from '../assets/pet-tasks.js';

const parse=q=>tasks.chartRoutineDestination(q);

test('a prefix and a suffix identify the same named chart routine, market and interval',()=>{
 for(const q of ['open Gold 1h and run chart routine London','run chart routine London on Gold 1h'])
  assert.deepEqual(parse(q),{market:'xau',frame:'1h',name:'London'},q);
});

test('optional frame, futures, crypto and mixed-case routine names resolve without changing the stored name',()=>{
 for(const [q,market,frame,name] of [
  ['pull up NQ 15m then apply my chart routine NY-1','nq','15m','NY-1'],
  ['load Bitcoin, run chart routine London AM','btc',null,'London AM'],
  ['switch to Gold and apply chart routine Morning 2','xau',null,'Morning 2'],
  ['apply my chart routine NY-1 on NQ 15m','nq','15m','NY-1']
 ])assert.deepEqual(parse(q),{market,frame,name},q);
});

test('invalid names, unsupported destinations and unrelated commands pass through',()=>{
 for(const q of ['','run chart routine London','list my chart routines','open Gold 1h',
  'open Gold and draw a blue box','save chart routine London on Gold','review chart routine London on Gold',
  'run chart routine on Gold','run chart routine London on','run chart routine London on 15m',
  'open Gold and run chart routine','open Gold then run chart routine '+('A'.repeat(33)),
  'run chart routine #London on Gold','run chart routine London on UnknownMarket',
  'open UnknownMarket 1h and run chart routine London','open Gold 42xyz and run chart routine London'])
  assert.equal(parse(q),null,q);
});

test('no partial destination for mixed, negated, trading or destructive commands',()=>{
 for(const q of ['do not run chart routine London on Gold','open Gold then run chart routine London then buy NQ',
  'open Gold and run chart routine London and remove RSI','open Gold then run chart routine London on Bitcoin',
  'run chart routine London on Gold and NQ','run chart routine London and sell gold on NQ',
  'run chart routine London on Gold then close all positions','run chart routine London on Gold then draw a box',
  'open Gold and run chart routine London and cancel orders','buy Gold then run chart routine London',
  'run chart routine London then run chart routine NY on Gold','open Gold and delete chart routine London'])
  assert.equal(parse(q),null,q);
});

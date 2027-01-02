import test from 'node:test';
import assert from 'node:assert/strict';
import api from '../assets/pet-tasks.js';

const drawing='mark a and v levels';
const prior=Object.freeze({drawing,market:null,frame:'4h'});

test('spoken hour and minute prefixes set the requested chart interval for A and V levels',()=>{
 for(const [prefix,frame] of [['go H four','4h'],['go h 4','4h'],['go M fifteen','15m'],['go H one','1h']]){
  const q=prefix+' and mark A and V levels';
  assert.deepEqual(api.swingChartRequest(q),{market:null,frame,drawing},q);
 }
});

test('a spoken timeframe can precede the drawing or follow the instrument',()=>{
 for(const q of ['go to H four and mark A & V levels on gold','mark A and V levels on gold H four'])
  assert.deepEqual(api.swingChartRequest(q),{market:'xau',frame:'4h',drawing},q);
});

test('follow-up timeframes reuse only the confirmed A and V request',()=>{
 assert.deepEqual(api.swingRetarget('gold H four',prior),{market:'xau',frame:'4h',drawing});
 assert.deepEqual(api.swingRetarget('now H one',prior),{market:null,frame:'1h',drawing});
 assert.equal(api.swingRetarget('gold H four',null),null);
 assert.equal(api.swingRetarget('now H one',{...prior,drawing:'draw a box'}),null);
});

test('negations, trading clauses and ambiguous markets never resolve as A and V requests',()=>{
 for(const q of ['do not go H four and mark A and V levels','go H one and do not mark A and V levels',
  'go H four and mark A and V levels then buy gold','mark A and V levels on gold H four and cancel orders',
  'mark A and V levels on gold and NQ H four','go H four and mark A and V levels on Gold H one',
  'go Gold and mark A and V levels on Bitcoin'])
  assert.equal(api.swingChartRequest(q),null,q);
 for(const q of ['not gold H four','now H one then sell gold','gold H four and cancel orders',
  'gold and Nasdaq H four','now H one or H four','gold H four?'])
  assert.equal(api.swingRetarget(q,prior),null,q);
});

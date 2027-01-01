import test from 'node:test';
import assert from 'node:assert/strict';
import tasks from '../assets/pet-tasks.js';

const matches=q=>tasks.lastDrawingUndoIntent(q);

test('explicit references to the previous drawing reply resolve to one group undo',()=>{
 for(const q of ['undo everything you just drew','remove your last drawings',
  'undo all drawings from your last reply','undo those drawings','remove the marks you just made',
  'please undo those drawings.'])
  assert.equal(matches(q),true,q);
});

test('generic undo, clear and manual or named removals stay on their own routes',()=>{
 for(const q of ['undo','undo drawing','undo last action','clear','clear drawings','clear all drawings',
  'remove all your drawings','remove my last drawings','undo my manual drawings','remove my marks',
  'remove the marks I just made','remove your last box','remove the last Fibonacci','undo my last trade'])
  assert.equal(matches(q),false,q);
});

test('negated, conditional, mixed and question forms cannot authorize an undo',()=>{
 for(const q of ['do not undo those drawings',"don't remove your last drawings",
  'undo those drawings if price falls','undo those drawings and draw a box',
  'undo everything you just drew then buy gold','remove your last drawings and cancel orders',
  'remove the marks you just made then clear the chart','undo those drawings?',
  'can you undo those drawings?','how do I remove your last drawings?','what did you just draw?'])
  assert.equal(matches(q),false,q);
});

test('unrelated text and non-string inputs return false',()=>{
 for(const q of ['', '  ','open Gold','show my calendar','deshacer esos dibujos',
  null,undefined,42,false,{},['undo those drawings'],{text:'undo those drawings'}])
  assert.equal(matches(q),false,JSON.stringify(q));
});

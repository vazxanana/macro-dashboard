import test from 'node:test';
import assert from 'node:assert/strict';
import tasks from '../assets/pet-tasks.js';
const parse=tasks.chartScriptAlertsIntent;

test('script alert lists are separate from saved scripts and background watches',()=>{
 for(const q of ['list my script alerts','show me my chart script alerts','Saturn, please open the script alerts.','What are my script alerts?'])
  assert.deepEqual(parse(q),{action:'list'},q);
 for(const q of ['list my background script alerts','show background script alerts','background script alerts'])
  assert.deepEqual(parse(q),{action:'backgroundList'},q);
});
test('one choice at a time, indexed by row not number of enabled alerts',()=>{
 for(const [q,action,index] of [
  ['enable script alert 1','enable',1],['disable script alert 1','disable',1],
  ['Turn on the script alert #2','enable',2],['turn script alert 42 off','disable',42],
  ['pause chart script alert number 4','disable',4],['resume my script alert 3','enable',3],
  ['watch script alert 1 in the background','background',1],['watch script alert #2 with this page closed','background',2],
  ['stop background script alert 1','stopBackground',1],['switch off background script alert 3','stopBackground',3]
 ])assert.deepEqual(parse(q),{action,index},q);
});
test('chart sound requires explicit direction',()=>{
 for(const q of ['turn chart alert sound on','enable chart alert sounds','set the chart alert sound to on','unmute chart alert sound'])
  assert.deepEqual(parse(q),{action:'sound',on:true},q);
 for(const q of ['turn chart alert sound off','mute chart alert sounds','switch off the chart alert sound'])
  assert.deepEqual(parse(q),{action:'sound',on:false},q);
});
test('invalid, chained and ambiguous actions stop locally',()=>{
 for(const q of ['watch script alert 1','enable background script alert 1','stop script alert 2','disable script alert -1',
  'enable script alert 0','enable script alert 01','enable script alert 1.2','disable script alert 9007199254740993',
  'enable script alert 1 then buy','watch script alert 1 in the background and delete script 1','list my script alerts and sell',
  'turn chart alert sound on or off','turn chart alert sound', 'pause script alert\n1',
  'disable script alert 2 on','watch script alert 1 on','turn on script alert 1 in the background',
  'stop background script alert 1 then pause condition alert 1','remove script alert '+'a'.repeat(250)])
  assert.deepEqual(parse(q),{action:'invalid'},q);
});
test('other chart and trading routes retain their own commands',()=>{
 for(const q of [null,5,'list my chart scripts','edit script 1','check script 1','open alert history','list my alerts',
  'alert me when price crosses 500','delete condition alert 1','show my condition alerts','show saved script named Price alerts',
  'set watchlist row 1 note to enable script alert 1','paper buy','cancel order 3','turn sound off','what is a script alert?'])
  assert.equal(parse(q),null,q);
});

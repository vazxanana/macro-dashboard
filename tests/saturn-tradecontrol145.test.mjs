import test from 'node:test';
import assert from 'node:assert/strict';
import tasks from '../assets/pet-tasks.js';
const parse=tasks.tradeControlIntent;
const ticket='Al_89p0X-M2KpqR3';
test('X Charts demo panels are independent from drawing and analysis commands',()=>{
 for(const [q,tab] of [['place a trade','ticket'],['create a new demo order','ticket'],['open the trade panel','ticket'],['show order ticket','ticket'],['show open orders','open'],['show my pending orders','open'],['open demo accounts','accounts'],['show trading accounts','accounts']]){
  assert.deepEqual(parse(q),{action:'show',tab},q);
 }
});
test('market and pending tickets require explicit stops, exact market and prices',()=>{
 for(const [q,expected] of [
  ['buy NQ at market with stop 20000',{side:'buy',market:'nq',kind:'market',stop:20000}],
  ['buy limit NQ at 8 stop 6 target 12',{side:'buy',market:'nq',kind:'limit',entry:8,stop:6,target:12}],
  ['sell stop NQ at 8 stop 10 target 6',{side:'sell',market:'nq',kind:'stop',entry:8,stop:10,target:6}],
  ['sell NQ stop at 23400 target 22000',{side:'sell',market:'nq',kind:'market',stop:23400,target:22000}],
  ['Saturn, please prepare a demo sell limit on NAS100 at 22,000.50 stop 22,055 target 21,800 0.5 lots.',{side:'sell',market:'nas100',kind:'limit',entry:22000.5,stop:22055,target:21800,lots:.5}],
  ['buy 0.10 lots EUR/USD stop loss 1.01 take profit 1.11',{side:'buy',market:'eurusd',kind:'market',lots:.1,stop:1.01,target:1.11}],
  ['place a buy limit at 21500 SL 21450 TP 21600 lots 0.5',{side:'buy',kind:'limit',stop:21450,entry:21500,target:21600,lots:.5}],
  ['sell with stop 22000',{side:'sell',kind:'market',stop:22000}],
 ])assert.deepEqual(parse(q),{action:'draft',...expected},q);
});
test('ticket review preserves case and scopes a single action to the full ID',()=>{
 for(const [q,action,params] of [
  ['cancel order #'+ticket,'cancel'],['close position '+ticket,'close'],
  ['close half of trade '+ticket,'half'],['move ticket '+ticket+' to break even','breakeven'],
  ['modify order '+ticket+' on NQ stop 7 target 11','modify',{market:'nq',stop:7,target:11}],
  ['edit ticket '+ticket+' set entry to 12','modify',{entry:12}]
 ])assert.deepEqual(parse(q),{action,ticket,...params},q);
});
test('no partial or guessed orders, malformed prices, conflicting scope or missing IDs',()=>{
 for(const q of ['buy','buy NQ','buy at 8 stop 6','buy limit NQ stop 6','buy MNQ with SL -5','sell NQ stop 21,5',
 'sell NQ stop 10 stop 11','sell NQ stop 10 target 12 target 13','buy NQ stop 8.5.0','sell NQ stop 0',
 'cancel order','cancel all orders','close trade #1234','close order '+ticket,'modify ticket '+ticket,
 'cancel order '+ticket+' and sell NQ','buy abc stop 12','buy NQ stop 11 lots 0'])
  assert.equal(parse(q)?.action,'clarify',q);
});
test('negative, educational, hypothetical and unrelated requests stay out of demo controls',()=>{
 for(const q of ['do not cancel order '+ticket,'what is a buy limit','buy NQ stop 8?','draw trade idea then plot fibonacci',
 'sell side liquidity','buy-side liquidity','buy NQ if it hits 8','show a trade opportunity','undo Saturn drawing',
 'show orders then cancel order '+ticket,'please never sell NQ','cancel drawing','mark liquidity','open charts',null])
  assert.equal(parse(q),undefined,q);
});

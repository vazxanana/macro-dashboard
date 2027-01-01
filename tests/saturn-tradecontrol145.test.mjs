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
test('natural requests constrain a unique ticket for review on the selected chart',()=>{
 for(const [q,expected] of [
  ['Cancel my pending order',{action:'cancel'}],
  ['cancel my order',{action:'cancel'}],
  ['cancel my buy limit on NQ',{action:'cancel',side:'buy',kind:'limit',market:'nq'}],
  ['cancel my sell stop order for EUR/USD',{action:'cancel',side:'sell',kind:'stop',market:'eurusd'}],
  ['cancel my pending limit order on NAS100',{action:'cancel',kind:'limit',market:'nas100'}],
  ['close my position',{action:'close'}],
  ['close half my long position',{action:'half',side:'buy'}],
  ['close half of my short trade on MNQ',{action:'half',side:'sell',market:'mnq'}],
  ['move my stop to breakeven',{action:'breakeven'}],
  ['move my stop loss on ES to break even',{action:'breakeven',market:'es'}],
  ['move my stop to 123',{action:'modify',stop:123}],
  ['change my target to 456',{action:'modify',target:456}],
  ['change my take profit to 21,000.50 on NQ',{action:'modify',market:'nq',target:21000.5}]
 ])assert.deepEqual(parse(q),{unique:true,...expected},q);
});
test('a description cannot silently discard a qualifier or select multiple trades',()=>{
 for(const q of ['cancel my stop','cancel my buy limit on invalid','cancel my pending orders','close my position on ES and NQ',
 'close half my long positions','move my stop to 0','change my target to breakeven','move my stop on ES to 123 on NQ',
 'move my stop to 12,32','move my stop to -5','change my target to 20 and stop to 10','cancel my pending order and close my position'])
  assert.equal(parse(q)?.action,'clarify',q);
 for(const q of ['do not close my position','cancel my pending order if price falls','should I move my stop to breakeven?'])
  assert.equal(parse(q),undefined,q);
});
test('bulk reviews default to the active chart and retain exact market and action',()=>{
 for(const [q,mode,market] of [
  ['cancel all pending orders','cancel'],['cancel all my orders','cancel'],
  ['Cancel all orders on NQ.','cancel','nq'],['cancel all working orders on NAS100','cancel','nas100'],
  ['close all positions','positions'],['close all my open trades','positions'],
  ['close all open positions on EUR/USD','positions','eurusd'],
  ['close all positions and cancel all pending orders','flatten'],
  ['cancel all my pending orders and close all positions on MNQ','flatten','mnq'],
  ['flatten this chart','flatten'],['flatten on NQ','flatten','nq'],
  ['Saturn, please close all positions on this chart.','positions']
 ])assert.deepEqual(parse(q),{action:'bulk',mode,scope:'chart',...(market?{market}:{})},q);
});
test('only an explicit all-market suffix expands the bulk scope',()=>{
 for(const [q,mode] of [
  ['cancel all pending orders across all markets','cancel'],
  ['close all my open trades across all markets','positions'],
  ['flatten across all markets','flatten'],
  ['close all positions and cancel all pending orders across all markets','flatten']
 ])assert.deepEqual(parse(q),{action:'bulk',mode,scope:'all'},q);
 for(const q of ['cancel all orders','cancel all buy orders','close all positions on ES and NQ',
  'cancel all pending orders on NQ across all markets','close all trades on for NQ',
  'close all positions on ES and cancel all pending orders on NQ','close all positions and buy NQ',
  'flatten this chart across all markets','flatten this chart on NQ','cancel all pending orders on unknown',
  'cancel all my orders except one','close all positions if price drops','do not flatten this chart',
  'never cancel all pending orders','how do I close all positions?','flatten','close all positions for all markets'])
  assert.notEqual(parse(q)?.action,'bulk',q);
 for(const q of ['cancel all drawings','close all panels','clear all marks'])assert.equal(parse(q),undefined,q);
});

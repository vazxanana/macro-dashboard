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
 assert.deepEqual(parse('close all positions on ES and cancel all pending orders on NQ'),{
  action:'bulk',mode:'combined',scope:'named',actions:[{mode:'positions',market:'es'},{mode:'cancel',market:'nq'}]
 });
 for(const q of ['cancel all orders','cancel all buy orders','close all positions on ES and NQ',
  'cancel all pending orders on NQ across all markets','close all trades on for NQ',
  'close all positions and buy NQ',
  'flatten this chart across all markets','flatten this chart on NQ','cancel all pending orders on unknown',
  'cancel all my orders except one','close all positions if price drops','do not flatten this chart',
  'never cancel all pending orders','how do I close all positions?','flatten','close all positions for all markets'])
  assert.notEqual(parse(q)?.action,'bulk',q);
 for(const q of ['cancel all drawings','close all panels','clear all marks'])assert.equal(parse(q),undefined,q);
});
test('size checks and discards apply only to an unsent ticket',()=>{
 for(const q of ['check the size on each account','check my ticket','preview my order','preview the draft ticket',
  'Saturn, please recheck my trade ticket.','check my order size for every account'])
  assert.deepEqual(parse(q),{action:'preview'},q);
 for(const q of ['discard my draft order','clear the unsent ticket','reset my trade draft','discard this draft ticket'])
  assert.deepEqual(parse(q),{action:'discard'},q);
});
test('a draft correction changes exactly one field, leaving existing positions alone',()=>{
 for(const [q,expected] of [
  ['change the draft stop to 123',{stop:123}],
  ['set ticket size to 0.2 lots',{lots:0.2}],
  ['set the draft target to 2R',{r:2}],
  ['set my ticket take profit to 3 R',{r:3}],
  ['move this draft tp to 1r',{r:1}],
  ['remove the draft target',{target:null}],
  ['clear this ticket size',{lots:null}],
  ['use account risk on this ticket',{lots:null}],
  ['change my draft entry to 123',{entry:123}],
  ['modify my draft order entry price to 20,210.25',{entry:20210.25}],
  ['update the trade ticket lot size to .15',{lots:.15}],
  ['move the draft stop-loss to 95.25',{stop:95.25}],
  ['set draft ticket target to 2',{target:2}]
 ])assert.deepEqual(parse(q),{action:'adjust',...expected},q);
 assert.deepEqual(parse('move my stop to 123'),{action:'modify',unique:true,stop:123});
 assert.deepEqual(parse('edit ticket '+ticket+' set entry to 12'),{action:'modify',ticket,entry:12});
});
test('draft commands never accept partial instructions, remove a stop, or submit an order',()=>{
 for(const q of ['clear my draft stop','set draft size to 0','change ticket stop to -2','set ticket size to 1,00',
  'set ticket size to 1001','set ticket entry to 0.1 lots','set the draft target to 4R','change draft target to 5 and stop to 2',
  'set the draft stop to 80 then buy','check my order and send','do not discard my draft order','discard my order',
  'preview my order if it fills','send the ticket','place the draft order','set my position size to 1 lot',
  'remove draft target to 2','change my draft stop to 2R','clear the ticket','clear my draft','check my ticket?'])
  assert.ok(!['adjust','preview','discard','send'].includes(parse(q)?.action),q);
});
test('one explicit sizing preview can follow a fully specified draft',()=>{
 for(const [q,expected] of [
  ['prepare and check a buy limit NQ at 8 stop 6 target 12',{side:'buy',kind:'limit',market:'nq',entry:8,stop:6,target:12}],
  ['buy NQ stop 7 target 14 then check the size',{side:'buy',kind:'market',market:'nq',stop:7,target:14}],
  ['preview a demo buy NQ stop 7',{side:'buy',kind:'market',market:'nq',stop:7}],
  ['Saturn, please prepare a sell stop NQ at 8 stop 10, then check the size on each account.',{side:'sell',kind:'stop',market:'nq',entry:8,stop:10}],
  ['sell EUR/USD stop 1.14 lots 0.2 and check my order size',{side:'sell',kind:'market',market:'eurusd',stop:1.14,lots:.2}]
 ])assert.deepEqual(parse(q),{action:'draft',preview:true,...expected},q);
 for(const q of ['cancel my order then check the size','preview my order then check the size','close my position and check my size',
  'buy NQ stop 7 then sell NQ stop 14 then check the size','buy NQ stop 7 then check size then place it',
  'prepare and check a buy NQ stop 7 then check the size','preview a demo buy NQ stop 7 then send',
  'preview a demo buy NQ stop 7 and sell NQ stop 14','buy NQ stop 7 then check the size if price drops',
  'never buy NQ stop 7 then check the size','preview a buy limit NQ stop 7','preview a buy NQ',
  'buy NQ then check the size','prepare and check a buy NQ stop 7 and cancel all orders'])
  assert.ok([undefined,'clarify'].includes(parse(q)?.action),q);
});
test('demo account settings preserve four digits and convert explicit percentages to exact basis points',()=>{
 for(const [q,field,value] of [
  ['set risk per trade on demo 1234 to 0.25%','risk',25],
  ['set the daily loss limit to 2% on demo account 1234','day',200],
  ['change my risk to .29 percent for demo account ending in 1234','risk',29],
  ['update daily limit for demo 1234 to 10 %','day',1000],
  ['set risk on demo 1234 to 0.05%','risk',5],
  ['set risk on demo 1234 to 1%','risk',100],
  ['set daily loss limit on demo 1234 to 0.5%','day',50],
  ['make demo 1234 the master','role','master'],
  ['set demo 1234 as follower','role','slave'],
  ['set demo account 1234 to slave','role','slave'],
  ['turn off demo account 1234','role','off'],
  ['turn demo 1234 off','role','off'],
  ['Saturn, please disable demo 1234.','role','off']
 ])assert.deepEqual(parse(q),{action:'account',tail:'1234',field,value},q);
 assert.deepEqual(parse('show demo 1234'),{action:'account',tail:'1234',field:'show'});
 assert.deepEqual(parse('show me my demo account 0007'),{action:'account',tail:'0007',field:'show'});
});
test('demo changes reject malformed suffixes, live scope, out-of-range values and combined requests',()=>{
 for(const q of ['make account 1234 the master','make live account 1234 the master','make demo 123 the master',
  'make demo 12345 the master','turn off demo account 12a4','disable demo 1234 and 4321','disable all demo accounts',
  'show demo 1234 and demo 5678','turn off demo 1234 if it hits the limit','do not turn off demo 1234',
  'set demo 1234 as master?','what if I make demo 1234 the master','set risk on demo 1234 to 0.25',
  'set risk on demo 1234 to 0.250%','set risk on demo 1234 to 0.01%','set risk on demo 1234 to 1.01%',
  'set risk on demo 1234 to -0.8%','set risk on demo 1234 to 0,50%','set risk on demo 1234 to 0.5% on demo 4321','set risk on demo 1234 to 0.5% on demo',
  'set daily limit on demo 1234 to 10.01%','set daily limit on demo 1234 to 0.49%',
  'set daily limit on demo 1234 to 1% and buy','make demo 1234 master then close all positions'])
  assert.ok([undefined,'clarify'].includes(parse(q)?.action),q);
});

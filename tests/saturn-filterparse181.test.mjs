import test from 'node:test';
import assert from 'node:assert/strict';
import tasks from '../assets/pet-tasks.js';
const parse=tasks.tradeControlIntent;

test('pending order filters preserve side, order type and the exact scope',()=>{
 for(const [words,side] of [['buy','buy'],['long','buy'],['sell','sell'],['short','sell']]){
  for(const [suffix,scope,target] of [['','chart',{}],[' on NQ','chart',{market:'nq'}],[' across all markets','all',{}]]){
   const expected={action:'bulk',mode:'cancel',scope,...target,side};
   assert.deepEqual(parse('cancel all pending '+words+' orders'+suffix),expected);
   for(const orderKind of ['limit','stop']){
    for(const body of [words+' '+orderKind+' orders',words+' '+orderKind+'s','my demo waiting '+words+' '+orderKind+' orders']){
     const request='cancel all '+body+suffix;
     assert.deepEqual(parse(request),{...expected,orderKind},request);
    }
   }
  }
 }
 assert.deepEqual(parse('cancel all limit orders for Gold'),{action:'bulk',mode:'cancel',scope:'chart',market:'xau',orderKind:'limit'});
 assert.deepEqual(parse('cancel all working stop orders'),{action:'bulk',mode:'cancel',scope:'chart',orderKind:'stop'});
});
test('long and short describe positions without changing market scope',()=>{
 for(const [request,side] of [['close all short positions','sell'],['close all my open long trades','buy'],
  ['close all demo shorts','sell'],['close all longs','buy'],['close all buy positions','buy'],['close all sell trades','sell']]){
  const expected={action:'bulk',mode:'positions',side};
  assert.deepEqual(parse(request),{...expected,scope:'chart'});
  assert.deepEqual(parse(request+' across all markets'),{...expected,scope:'all'});
  assert.deepEqual(parse('Saturn, please '+request+' on ES.'),{...expected,scope:'chart',market:'es'});
 }
});
test('combined groups retain each qualifier in spoken order and share one trailing scope',()=>{
 const shorts={mode:'positions',side:'sell'},longs={mode:'positions',side:'buy'};
 const buys={mode:'cancel',side:'buy',orderKind:'limit'},sells={mode:'cancel',side:'sell',orderKind:'stop'};
 const cancel={mode:'cancel'},close={mode:'positions'};
 for(const [text,actions] of [
  ['close all short positions and cancel all pending orders',[shorts,cancel]],
  ['cancel all buy limit orders and close all positions',[buys,close]],
  ['cancel all pending orders and close all longs',[cancel,longs]],
  ['cancel all buy limits and cancel all sell stops',[buys,sells]],
  ['cancel all buy limits and close all shorts',[buys,shorts]],
  ['cancel all pending orders then close all positions',[cancel,close]],
  ['close all demo longs and then cancel all buy limits then close all shorts',[longs,buys,shorts]],
  ['cancel all buy limits then close all shorts and cancel all sell stops and then close all longs',[buys,shorts,sells,longs]],
  ['cancel all limit orders and cancel all stop orders',[{...cancel,orderKind:'limit'},{...cancel,orderKind:'stop'}]],
  ['cancel all pending buy orders and cancel all sell stops',[{...cancel,side:'buy'},sells]]
 ]){
  for(const [suffix,scope,market] of [['','chart',{}],[' for ES','chart',{market:'es'}],[' across all markets','all',{}]])
   assert.deepEqual(parse(text+suffix),{action:'bulk',mode:'combined',scope,...market,actions},text+suffix);
 }
 assert.deepEqual(parse('close all positions and cancel all pending orders'),{action:'bulk',scope:'chart',mode:'flatten'});
});
test('conflicting scopes and overlapping groups never degrade into broader actions',()=>{
 for(const request of [
  'cancel all buy limits and cancel all pending buy orders','cancel all buy limits and cancel all limit orders',
  'cancel all buy limits and cancel all long limits','close all longs and close all positions',
  'close all shorts then cancel all sell stops then close all open sell positions',
  'cancel all buy limits then cancel all sell limits and cancel all buy stops and cancel all sell stops and close all longs',
  'close all shorts then cancel all buy limits for NQ then close all longs',
  'cancel all buy limits and then close all shorts on NQ if price rises','close all shorts then buy 1 lot',
  'close all shorts then flatten this chart','cancel all buy limits then close all longs except Gold',
  'flatten all short positions','cancel all sell stops on NQ across all markets','cancel all pending buy orders on NQ and ES',
  'cancel all pending buy orders on unknown','cancel all stop loss orders','cancel all buy orders','cancel all sell orders',
  'cancel all pending buy sell orders','cancel all stops','close all sell limit positions','close all longs except Gold',
  'do not cancel all buy limits','never close all shorts','cancel all sell stops if gold rises','cancel all sell stops?',
  'close all shorts across all markets then cancel all buy limits','close all long positions on NQ for ES'
 ])assert.ok([undefined,'clarify'].includes(parse(request)?.action),request);
});

test('each named group retains its own market, filter and order',()=>{
 const base={action:'bulk',mode:'combined',scope:'named'};
 const buys={mode:'cancel',side:'buy',orderKind:'limit',market:'es'};
 const shorts={mode:'positions',side:'sell',market:'nq'};
 for(const join of [' then ',' and ',' and then ']){
  assert.deepEqual(parse('cancel all buy limits on ES'+join+'close all shorts on NQ'),{...base,actions:[buys,shorts]});
  assert.deepEqual(parse('close all shorts for NQ'+join+'cancel all buy limits on ES'),{...base,actions:[shorts,buys]});
 }
 assert.deepEqual(parse('cancel all pending orders on NQ and close all positions on ES'),{
  ...base,actions:[{mode:'cancel',market:'nq'},{mode:'positions',market:'es'}]
 });
 assert.deepEqual(parse('cancel all buy limits on ES then cancel all buy limits for Bitcoin then close all shorts on NQ'),{
  ...base,actions:[buys,{...buys,market:'btc'},shorts]
 });
 assert.deepEqual(parse('close all shorts on NQ and close all longs on NQ then close all shorts for Gold and then close all shorts on ES'),{
  ...base,actions:[shorts,{...shorts,side:'buy'},{...shorts,market:'xau'},{...shorts,market:'es'}]
 });
});
test('named groups reject conflicting scopes and overlapping aliases before review',()=>{
 for(const text of [
  'cancel all buy limits on ES then close all shorts',
  'cancel all buy limits on ES then close all shorts on this chart',
  'cancel all buy limits on ES then close all shorts on UNKNOWN',
  'cancel all buy limits on ES then close all shorts for on NQ',
  'cancel all buy limits on ES then close all shorts on NQ across all markets',
  'close all shorts on NQ and cancel all pending orders across all markets',
  'close all shorts on NQ and close all long positions and cancel all pending orders on ES',
  'close all shorts on BTC then close all positions for Bitcoin',
  'cancel all buy limit orders on Gold then cancel all pending orders on XAUUSD',
  'cancel all pending orders on NQ and close all positions on ES then cancel all buy limits on NQ',

  'close all shorts on NQ then close all shorts on ES then close all shorts on ETH then close all shorts on BTC then close all shorts on Gold'
 ])assert.equal(parse(text)?.action,'clarify',text);
 assert.equal(parse('close all shorts on NQ then close all shorts on ES if price rises'),undefined);
});

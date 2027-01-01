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
test('conflicting scopes and mixed filtered groups never degrade into broader actions',()=>{
 for(const request of [
  'close all short positions and cancel all pending orders','cancel all buy limit orders and close all positions',
  'cancel all pending orders and close all longs','cancel all buy limits and cancel all sell stops',
  'flatten all short positions','cancel all sell stops on NQ across all markets','cancel all pending buy orders on NQ and ES',
  'cancel all pending buy orders on unknown','cancel all stop loss orders','cancel all buy orders','cancel all sell orders',
  'cancel all pending buy sell orders','cancel all stops','close all sell limit positions','close all longs except Gold',
  'do not cancel all buy limits','never close all shorts','cancel all sell stops if gold rises','cancel all sell stops?',
  'close all shorts across all markets then cancel all buy limits','close all long positions on NQ for ES'
 ])assert.ok([undefined,'clarify'].includes(parse(request)?.action),request);
});

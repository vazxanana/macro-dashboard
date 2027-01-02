import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import vm from 'node:vm';
const source=readFileSync(new URL('../assets/global-companion.js',import.meta.url),'utf8');
const preview=vm.runInNewContext(source.slice(source.indexOf('function drawingPreviewText('),source.indexOf('function foldReply('))+'\ndrawingPreviewText');
const receipt=body=>'Added a temporary overlay. gbpusd 4h • '+body+'. Say \u201cundo Saturn drawing\u201d to remove it.';

test('summaries preserve the verified instrument, interval, side and filter',()=>{
 for(const [body,summary] of [
  ['3 A highs and 3 V lows over 100 completed candles','3 A highs, 3 V lows'],
  ['1 V low over 20 completed candles','1 V low'],
  ['intact levels over 100 completed candles. Showing 2 of 5 levels · A 112, V 94','Showing intact levels'],
  ['50 candles • high at 110.25','Marked high at 110.25'],
  ['50 candles • high and low • 115 and 105','Marked high and low'],
  ['50 candles • swing low trend line • 90 to 100','Marked low trend line'],
  ['50 candles • Fibonacci retracement • 110 back to 90','Marked Fibonacci retracement'],
  ['50 visible candles • pivot wick zones • supply 100 to 102, demand 90 to 92','Marked supply and demand'],
  ['50 candles • pivot wick zones • demand 90 to 92','Marked demand']
 ])assert.equal(preview(receipt(body)),'GBPUSD 4h · '+summary);
 const monthly=receipt('100 candles • range box • 110 and 90').replace('4h','1M');
 assert.equal(preview(monthly),'GBPUSD 1M · Marked range box');
});

test('partial actions, mixed outcomes and unsupported receipts are never abbreviated',()=>{
 const regular=receipt('3 A highs and 3 V lows over 100 completed candles');
 for(const text of [
  receipt('50 candles • pivot wick zones • supply 100 to 102, no confirmed demand'),
  receipt('50 candles • Fibonacci retracement • missing anchors'),
  receipt('50 candles • range box • 110 and 90. Warning'),
  receipt('No data over 10 completed candles'),
  'First action failed. '+regular,regular+' Watch failed.',regular.replace('gbpusd','Panel 2 drawing'),
  'No confirmed levels.',receipt('50 candles • unsupported • 100 and 102')
 ])assert.equal(preview(text),null);
});

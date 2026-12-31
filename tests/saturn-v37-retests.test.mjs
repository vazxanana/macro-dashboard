import {test} from 'node:test';
import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
const {zoneRetests}=createRequire(import.meta.url)('../assets/pet-tasks.js');
const zone=Object.freeze({from:1,to:2,low:10,high:12});
const bars=(...candles)=>[[11,11],...candles].map(([open,close,low=Math.min(open,close),high=Math.max(open,close)],i)=>({time:i+2,open,close,low,high}));
test('Demand records only the first bullish rejection in each distinct visit',()=>{
  const data=bars([11,12],[12,13],[11,14],[14,15],[13,16,12],[11,9]);
  assert.deepEqual(zoneRetests(data,zone,'demand'),{visits:2,broken:false,events:[
    {time:4,price:13,side:'up'},{time:7,price:16,side:'up'}
  ]});
});
test('Supply ignores wrong-direction closes and stops at the first completed break',()=>{
  const data=bars([8,9,8,10],[12,9],[8,8],[11,13],[8,8],[11,7],[8,8]);
  assert.deepEqual(zoneRetests(data,zone,'supply'),{visits:2,broken:true,events:[{time:4,price:9,side:'down'}]});
});
test('A completed non-touch and the forming candle cannot trigger rejection signals',()=>{
  assert.deepEqual(zoneRetests(bars([11,11],[13,14],[11,15]),zone,'demand'),{visits:1,broken:false,events:[]});
  assert.deepEqual(zoneRetests(bars([11,9]),zone,'supply'),{visits:0,broken:false,events:[]});
});
test('Retests need a completed anchor and valid history and side',()=>{
  assert.equal(zoneRetests(null,zone,'supply'),null);
  assert.equal(zoneRetests(bars(),zone,'supply'),null);
  assert.equal(zoneRetests(bars([10,10]),zone,'other'),null);
  assert.equal(zoneRetests(bars([11,9,11,12],[11,12]),zone,'supply'),null);
  assert.equal(zoneRetests(bars([11,12]),{...zone,to:3},'demand'),null);
});

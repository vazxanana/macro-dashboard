import test from 'node:test';
import assert from 'node:assert/strict';
import {classify,compare} from '../council/obsidian-v3-compare-oanda-origin.mjs';
const edge=1797823500000;
const candle=(t,complete,o=100)=>({time:new Date(t).toISOString(),complete,
 volume:2,mid:{o,h:110,l:90,c:102}});
const doc=candles=>({instrument:'NAS100_USD',granularity:'M5',candles});
test('both current and previous candles retain strict source and boundary identity',()=>{
 const closed=candle(edge-300000,true), current=candle(edge,false);
 assert.equal(classify(doc([closed,current]),edge).state,'current');
 assert.equal(classify(doc([closed]),edge).state,'previous');
 for(const d of [doc([current]),doc([closed,candle(edge,true)]),
   {...doc([closed,current]),instrument:'SPX500_USD'}, doc([candle(edge-600000,true)])])
   assert.equal(classify(d,edge).state,'invalid');
 const a=classify(doc([closed,current]),edge), b=classify(doc([closed,candle(edge,false,101)]),edge);
 assert.deepEqual(compare(a,a),{prefixMatch:true,openMatch:true});
 assert.deepEqual(compare(a,b),{prefixMatch:true,openMatch:false});
 assert.deepEqual(compare(a,classify(doc([closed]),edge)),{prefixMatch:true,openMatch:null});
});

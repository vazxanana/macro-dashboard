import {createRequire} from 'node:module';
import path from 'node:path';
import {pathToFileURL} from 'node:url';
import assert from 'node:assert/strict';
const req=createRequire(import.meta.url);
if(!process.env.PINETS_MODULE||!path.isAbsolute(process.env.PINETS_MODULE))throw Error('Set PINETS_MODULE to a separate PineTS module path.');
const {PineTS,MapImportResolver}=await import(pathToFileURL(req.resolve(process.env.PINETS_MODULE)).href);
const MK=Math.max;
const MS=req('../../assets/ms-script.js');
const lib=`//@version=6
library("Fixture")
BASE = 2
const float SCALE = BASE * 1.25
export type Measure
    float value = 1.0
export method read(Measure self, float bias = 0.0) => self.value + bias
export shifted(float x, float bias = 0.0) => x + SCALE + bias
export cnt() =>
    var int n = 0
    n += 1
    n + BASE
`;
const libs={'fixture/Measure/1':lib,'fixture/Measure/2':lib.replace('BASE = 2','BASE = 3')};
const src=`//@version=6
indicator("External library fixture")
import fixture/Measure/1 as f
import fixture/Measure/2 as g
float SCALE = 1000.0
var f.Measure p = f.Measure.new(3.0)
var g.Measure q = g.Measure.new(5.0)
plot(f.shifted(close), "shifted")
plot(g.shifted(close), "second version")
plot(f.read(p, bias=3.5), "alias call")
plot(q.read(), "dot call")
plot(100 * f.cnt() + f.cnt(), "separate call states")
plot(SCALE, "chart symbol")
`;
const bars=Array.from({length:48},(_,i)=>{
  const open=100+i*.25,close=100+i*.5;
  return {time:1704067200+i*60,open,high:MK(open,close)+1,low:open-.5,close,volume:5};
});
const klines=bars.map(b=>({...b,openTime:b.time*1000,closeTime:(b.time+60)*1000-1,quoteAssetVolume:0,numberOfTrades:1,takerBuyBaseAssetVolume:0,takerBuyQuoteAssetVolume:0,ignore:0}));
const oracle=new PineTS(klines,'MOCK:FIXTURE','1');
oracle.setImportResolver(new MapImportResolver({libraries:libs}));
const reference=await oracle.run(src);
const actual=MS.run('pine',src,bars,{librarySources:libs});
for(const p of actual.plots)assert.deepEqual(p.v,reference.plots[p.title].data.map(z=>Number.isFinite(z.value)?z.value:null),p.title);
assert.equal(actual.plots.length,6);
console.log(`Matched ${actual.plots.length*bars.length}/${actual.plots.length*bars.length} historical slots across six imported-library series.`);

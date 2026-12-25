import test from 'node:test';
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import C from '../assets/cp-core.js';
import bars from '../api/bars.js';
import research from '../assets/charts-pro-research.js';

async function read(query) {
  const res = {setHeader(){},status(code){this.code=code;return this;},json(body){return {code:this.code,...body};}};
  return bars({query,headers:{}},res);
}
test('X Charts keeps both delayed contracts distinct from cash and spot',()=>{
  const cells=[{k:'nq',tf:'5m'},{k:'gc',tf:'15m'}];
  const state=C.normState({n:2,cells});
  for(const [i,{k,tf}] of cells.entries()){
    assert.equal(C.matchMarkets(k.toUpperCase())[0].k,k);
    assert.equal(C.BY[k].group,'futures');
    assert.equal(C.noStream(k),true);
    assert.equal(C.tfOk(k,'5s'),false);
    assert.equal(C.tfOk(k,'1w'),false);
    assert.equal(state.cells[i].k,k);
    assert.equal(state.cells[i].tf,tf);
  }
  assert.equal(research.feedSource('CNBC'),'CNBC');
});
test('CNBC front contracts, sorted and deduplicated 15m OHLCV with no broker fallback', async t=>{
  const time=Date.UTC(2026,5,2,14)/1000;
  const bar=(n,p)=>({tradeTimeinMills:(time+n*300)*1000,open:p,high:p+2,low:p-1,close:p+1,volume:10});
  const mock=t.mock.method(globalThis,'fetch',async url=>({ok:true,json:async()=>({barData:{priceBars:[bar(2,12),bar(0,10),bar(1,11),bar(2,12),bar(3,50)]}})}));
  const F=createRequire(import.meta.url)('../api/_chart-futures.js'), all=Object.keys(C.FUT).map(k=>[k,F.instOf(k)]);
  assert.equal(all[0][1],'@ND.1'); assert.equal(F.instOf('constructor'),null); assert.equal(F.instOf('mgc'),'@GC.1');
  for(const [sym,inst] of all){
    const result=await read({sym,tf:'15m',from:time,to:time+899});
    assert.equal(result.code,200);
    assert.equal(result.inst,inst);
    assert.equal(result.delayed,true);
    assert.ok(mock.mock.calls.at(-1).arguments[0].includes('/'+encodeURIComponent(inst)+'/5M/'));
    assert.deepEqual(result.bars,[{time,open:10,high:14,low:9,close:13,volume:30}]);
  }
  assert.equal((await read({sym:'gc',tf:'5s'})).code,400);
  assert.equal(mock.mock.callCount(),all.length);
  mock.mock.mockImplementation(async()=>({ok:false}));
  assert.equal((await read({sym:'nq',tf:'1h'})).code,502);
});
test('the page and the feed list the same contracts; a micro is its big contract, a tenth or a fifth of the size',()=>{
  const F=createRequire(import.meta.url)('../api/_chart-futures.js');
  assert.deepEqual(Object.keys(C.FUT).sort(),[...Object.keys(F.INST),...Object.keys(F.MICRO)].sort());
  for(const [k,[label,,dec,pv,tick,of]] of Object.entries(C.FUT)){
    assert.equal(F.MICRO[k],of,k); assert.equal(C.matchMarkets(label)[0].k,k,'typing '+label+' finds it first'); assert.ok(C.FUTURES.has(k));
    assert.ok(Math.abs(tick-+tick.toFixed(dec))<1e-12,k+' shows its smallest step');
    if(of){assert.equal(C.FUT[of][3]/pv,k==='sil'?5:10,k);assert.equal(C.FUT[of][4],tick);assert.equal(C.FUT[of][2],dec);}
  }
});

import test from 'node:test';
import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
const {compare}=createRequire(import.meta.url)('../scripts/athos-platform-parity.cjs');
const make=platform=>({platform,candlesSha256:'a'.repeat(64),strategySha256:'b'.repeat(64),settings:{symbol:'XAUUSD',timeframe:'M15',timezone:'UTC',from:0,to:900000,initialBalance:10000,commission:0,spread:0,slippage:0,fillModel:'next-open',currency:'USD',positionSizing:'fixed'},trades:[{entryTime:0,exitTime:900000,side:'long',entryPrice:2000,exitPrice:2001,quantity:1,netPnl:1}]});
test('identical normalized fixture passes each comparator, not live platform certification',()=>{
 for(const p of ['tradingview','ctrader'])assert.equal(compare(make('aureumdesk'),make(p),p).passed,true);
});
test('different candles, strategy or execution settings are rejected',()=>{
 for(const mutate of [x=>x.candlesSha256='c'.repeat(64),x=>x.strategySha256='d'.repeat(64),x=>x.settings.spread=1]){
  const b=make('tradingview');mutate(b);assert.throws(()=>compare(make('aureumdesk'),b,'tradingview'));
 }
});
test('mismatched fill or PnL fails parity even when trade count matches',()=>{
 const b=make('ctrader');b.trades[0].entryPrice+=.1;b.trades[0].netPnl-=.1;
 const r=compare(make('aureumdesk'),b,'ctrader');assert.equal(r.passed,false);assert.ok(r.differences.some(x=>x.field==='entryPrice'));assert.ok(r.differences.some(x=>x.field==='totalNetPnl'));
});
test('empty and malformed reference cannot pass',()=>{
 const b=make('ctrader');b.trades=[];assert.throws(()=>compare(make('aureumdesk'),b,'ctrader'));
});

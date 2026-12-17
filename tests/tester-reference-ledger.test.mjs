import test from 'node:test';
import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
const require=createRequire(import.meta.url);
const S=require('../assets/cp-strategy.js'), P=require('../assets/ms-script.js');
const bars=Array.from({length:90},(_,i)=>({time:1700000000+i*60,open:100,high:100.5,low:99.5,close:100}));
Object.assign(bars[61],{high:104,close:103});
Object.assign(bars[62],{open:100,high:100.5,low:99.5,close:100});
Object.assign(bars[71],{low:98,close:99});
const near=(a,b)=>assert.ok(Math.abs(a-b)<1e-8, `${a} != ${b}`);
test('independent fixed-price ledger: Pine next-open entries and unambiguous exits',()=>{
 const source='//@version=5\nstrategy("Reference ledger")\nif bar_index == 60\n    strategy.entry("L", strategy.long)\nif bar_index == 70\n    strategy.entry("S", strategy.short)\nstrategy.exit("LX","L",stop=99,limit=103)\nstrategy.exit("SX","S",stop=101,limit=98)\n';
 const r=P.run('pine',source,bars,{atrN:14,stopK:1.5,maxBars:0,mintick:.01});
 assert.deepEqual(r.strategy.trades.map(t=>[t.i,t.j,t.dir,t.entry,t.exit]),[[61,61,1,100,103],[71,71,-1,100,98]]);
 const out=S.fromScript(bars,{costPct:0,slipPct:0,riskPct:.5,startBal:10000},r);
 near(out.stats.total,5);near(out.account.ret,1.015*1.01-1);
});
test('independent native ledger: fixed ATR, costs and compounding',()=>{
 const b=Array.from({length:90},(_,i)=>({time:1700000000+i*60,open:100,high:100.5,low:99.5,close:100}));
 Object.assign(b[61],{high:103,close:100});
 Object.assign(b[71],{high:102,close:100});
 const sig=b.map((_,i)=>i===60?1:i===70?-1:0);
 const r=S.run(b,{rule:'signals',side:'both',atrN:2,stopK:1,targetR:2,costPct:10,slipPct:0,spreadPts:0,riskPct:1,startBal:10000,leverage:100,maxBars:10},sig);
 // First risk is one price unit. Second ATR differs after the earlier high;
 // derive it independently by Wilder recursion, rather than using engine output.
 let a=1;for(let i=3;i<=70;i++)a=(a+Math.max(b[i].high-b[i].low,Math.abs(b[i].high-b[i-1].close),Math.abs(b[i].low-b[i-1].close)))/2;
 assert.equal(r.trades.length,2);near(r.trades[0].entry,100);near(r.trades[0].exit,102);near(r.trades[0].R,1.9);
 near(r.trades[1].exit,100+a);near(r.trades[1].R,-1.1);
 near(r.account.ret,1.019*.989-1);near(r.account.maxDD,.011);
});

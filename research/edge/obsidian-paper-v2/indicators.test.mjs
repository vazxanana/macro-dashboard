import test from 'node:test';
import assert from 'node:assert/strict';
import {features,parseVix,priorVix,flags,decisions,qualifies} from './indicators.mjs';
const bars=Array.from({length:60},(_,i)=>({time:i*300,high:i+2,low:i,close:i+1,volume:1}));
test('indicators use only completed candles and population deviation',()=>{
 const f=features(bars).get(15000);
 assert.ok(f.ema>0);
 assert.equal(f.vwap,24.5);
 assert.ok(Math.abs(f.z-9.5/Math.sqrt(33.25))<1e-10);
 assert.deepEqual(features(bars.slice(0,50)).get(15000),f);
 assert.ok(Math.abs(f.stoch)<1e-10);
});
test('VWAP resets at UTC midnight, no invented volume',()=>{
 const a={...bars[59],time:86400};
 assert.equal(features([...bars,a]).get(86700).vwap,0);
 assert.ok(Number.isNaN(features([...bars,{...a,volume:0}]).get(86700).vwap));
});
test('VIX excludes today, bridges weekend and rejects stale observations',()=>{
 const csv='DATE,OPEN,HIGH,LOW,CLOSE\n01/02/2026,1,1,1,18\n01/05/2026,1,1,1,25';
 const v=parseVix(csv);
 assert.equal(priorVix(v,Date.UTC(2026,0,5,23)/1000),18);
 assert.equal(priorVix(v,Date.UTC(2026,0,11)/1000),null);
});
test('limit uses signal, not later fill, and shorts reverse bands',()=>{
 const f={ema:1,vwap:2,stoch:3,z:2},t={id:'a',t:900};
 const [r]=decisions([t],new Map([['a',{time:300,side:1}]]),new Map([[300,f],[900,{...f,z:-2}]]),new Map());
 assert.ok(r.flags.breakout&&!r.flags.avoid);
 assert.ok(flags(f,-1,22).pullback);
 assert.equal(flags(f,1,null).lowVix,null);
 assert.throws(()=>decisions([t],new Map([['a',{time:1200,side:1}]]),new Map(),new Map()));
});
test('no shortlist with missing features or a thin sample',()=>{
 const x={base:{n:100,net:1,double:0,dd:10},ema:{n:25,net:2,double:1,dd:9}};
 assert.ok(qualifies([x,x,x],'ema',false));
 assert.ok(!qualifies([x,x,x],'ema',true));
 x.ema.n=24;
 assert.ok(!qualifies([x,x,x],'ema',false));
});

test('absent signal candle passes through technical filters without reading a later bar',()=>{
 const [r]=decisions([{id:'b',t:900}],new Map([['b',{time:300,side:-1}]]),
   new Map([[900,{ema:-2,vwap:2,stoch:-5,z:3}]]),new Map([['1969-12-31',17]]));
 for(const k of ['ema','vwap','stoch','avoid','pullback','breakout','combo'])assert.equal(r.flags[k],null);
 assert.equal(r.flags.lowVix,true);
 assert.equal(r.flags.base,true);
});

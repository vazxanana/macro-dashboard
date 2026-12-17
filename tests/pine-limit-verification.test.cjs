'use strict';
const test=require('node:test'),assert=require('node:assert/strict'),MS=require('../assets/ms-script.js');
const bars=Array.from({length:7},(_,i)=>({time:i*60,open:100,high:i===1?101:i===2?102:i===3?110:i===4?111:105,low:i===1?98:i===2?97:99,close:100}));
const code='//@version=6\nstrategy("Verify",backtest_fill_limits_assumption=2)\nif bar_index == 0\n    strategy.entry("E",strategy.long,qty=1,limit=99)\n    strategy.exit("X","E",stop=90,limit=110)\nplot(strategy.position_size)';
const opts={baseSec:60,scriptFirst:true,pointValue:1,mintick:0.5};
test('limit entry and target require extra ticks but retain their requested prices',()=>{
 const r=MS.run('pine',code,bars,opts),t=r.strategy.trades[0];
 assert.equal(t.i,1);assert.equal(t.entry,99);assert.equal(t.j,4);assert.equal(t.exit,110);
 const unverified=MS.run('pine',code.replace('assumption=2','assumption=0'),bars,opts).strategy.trades[0];assert.equal(unverified.j,3);
});
test('touch alone does not fill; short entry and exit verify in opposite directions',()=>{
 const flipped=bars.map(b=>({...b,open:200-b.open,close:200-b.close,high:200-b.low,low:200-b.high}));
 const short=code.replace('strategy.long','strategy.short').replace('limit=99','limit=101').replace('stop=90,limit=110','stop=110,limit=90');
 const t=MS.run('pine',short,flipped,opts).strategy.trades[0];assert.equal(t.i,1);assert.equal(t.j,4);assert.equal(t.entry,101);assert.equal(t.exit,90);
 const noTouch=bars.map((b,i)=>i===1?{...b,low:99}:b);
 assert.equal(MS.run('pine',code,noTouch,opts).strategy.trades[0].i,2);
});
test('verification rejects invalid settings or missing tick size',()=>{
 assert.throws(()=>MS.run('pine',code,bars,{...opts,mintick:undefined}),/verified minimum tick size/);
 assert.throws(()=>MS.run('pine',code.replace('assumption=2','assumption=-1'),bars,opts),/nonnegative integer/);
});

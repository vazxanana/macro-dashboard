'use strict';
const test=require('node:test'),assert=require('node:assert/strict'),{compare}=require('../scripts/pine-conformance.cjs');
const B=Array.from({length:24},(_,i)=>({time:1700006400+60*i,open:100+i,high:102+i,low:99+i,close:101+i}));
test('reference oracle detects an actual value mismatch rather than comparing engine against itself',()=>{
 const fixture={id:'oracle-sma',source:'indicator("SMA")\nplot(ta.sma(close,3))',baseSec:60,bars:B,provenance:{kind:'analytic',origin:'Arithmetic mean of three successive unit-spaced closes'},reference:{plots:[B.map((b,i)=>i<2?null:b.close-1)]}};
 const q=compare(fixture);assert.equal(q.passed,true);assert.equal(q.checks,26);assert.equal(q.mismatches,0);assert.match(q.sourceSHA256,/^[a-f0-9]{64}$/);
 fixture.reference.plots[0][10]+=1;const wrong=compare(fixture);assert.equal(wrong.passed,false);assert.equal(wrong.mismatches,1);
});
test('conformance requires provenance and actual reference assertions',()=>{assert.throws(()=>compare({id:'no-reference',bars:B,source:'indicator("x")\nplot(close)'}),/origin/);});
const {checkChart,chartFixture}=require('../scripts/pine-chart-export.cjs');
const chartSource='//@version=6\nindicator("Example")\nplot(ta.sma(close, 2), "SMA, 2")\nplot(close-open,"Body")';
const spec={id:'unit',origin:'Analytic test candles',baseSec:60,plots:['SMA, 2','Body']};
const csv='\uFEFFtime,open,high,low,close,"SMA, 2",Body\r\n'+B.map((b,i)=>[new Date(b.time*1000).toISOString(),b.open,b.high,b.low,b.close,i?b.close-.5:'',1].join(',')).join('\r\n');
test('chart comparison uses the supplied OHLC and reports the earliest mismatch across plots',()=>{
 const r=checkChart(csv,chartSource,spec);
 assert.ok(r.passed);assert.equal(r.rows,24);assert.equal(r.referenceParityVerified,false);
 const broken=csv.replace('104.5,1','100.5,1').replace('101,,1','101,,2');
 const q=checkChart(broken,chartSource,spec);
 assert.equal(q.mismatches,2);assert.equal(q.firstMismatch.bar,0);assert.equal(q.firstMismatch.time,B[0].time);
});
test('chart comparison rejects missing, ambiguous or unordered evidence',()=>{
 for(const bad of [csv.replace('Body','Close'),csv.replace('00:01:00','00:00:00'),csv.replace('101,,1','101,,no'),csv.replace('.000Z',''),csv.replace('100,102','100,90')]){
  assert.throws(()=>chartFixture(bad,chartSource,spec));
 }
 assert.throws(()=>checkChart(csv,chartSource,{...spec,plots:['close']}),/independent/);
});
test('a one-second fill discrepancy fails even at modern epoch timestamps',()=>{
 const fixture={id:'timestamps',source:'strategy("Time")\nif bar_index==0\n    strategy.entry("E",strategy.long)\nif bar_index==2\n    strategy.close("E")',baseSec:60,bars:B,options:{scriptFirst:true},provenance:{origin:'Manual next-open fills'},reference:{trades:[{i:1,j:3,t0:B[1].time,t1:B[3].time+1}]}};
 const r=compare(fixture);assert.equal(r.mismatches,1);assert.equal(r.firstMismatch.path,'trade 0 t1');
});
test('an exported position path catches a stop that happened before the entry',()=>{
 const options={id:'breakout',baseSec:60,origin:'Hand-calculated intrabar path',plots:['Position','Trade count']};
 const code='//@version=6\nstrategy("Breakout")\nif bar_index == 0\n    strategy.entry("E",strategy.long,stop=104)\n    strategy.exit("X","E",stop=96,limit=108)\nplot(strategy.position_size,"Position")\nplot(strategy.closedtrades,"Trade count")';
 const chart=['time,open,high,low,close,Position,Trade count',
 '1700006400,100,101,99,100,0,0','1700006460,100,106,95,105,1,0',
 '1700006520,105,109,104,108,0,1','1700006580,108,109,106,107,0,1','1700006640,107,110,106,109,0,1'].join('\n');
 assert.equal(checkChart(chart,code,options).passed,true);
 const wrong=checkChart(chart,code,{...options,options:{executionModel:'conservative'}});
 assert.equal(wrong.firstMismatch.time,1700006460);
});
test('reference reports cannot pass with empty or malformed expected trade and plot rows',()=>{
 const fixture={id:'non-vacuous',source:'indicator("Test")\nplot(close)',bars:B,baseSec:60,provenance:{origin:'Analytic fixture'}};
 for(const reference of [{},{plots:[]},{plots:[[1]]},{plots:[B.map(()=>NaN)]},{trades:[{}]},{trades:[{notAField:2}]},{trades:[{qty:null}]}]){
  assert.throws(()=>compare({...fixture,reference}),/reference/i);
 }
});

test('third-party comparisons retain a pinned engine identity and cannot claim TradingView parity', () => {
 const fixture={id:'label-regression',source:'indicator("Test")\nplot(close)',bars:B,baseSec:60,
  provenance:{origin:'Analytical test of report metadata',kind:'independent-engine',engine:'pinets',version:'0.13.1'},
  reference:{plots:[B.map(b=>b.close)]}};
 const report=compare(fixture);
 assert.equal(report.passed,true);
 assert.equal(report.referenceEngine,'pinets');
 assert.equal(report.referenceVersion,'0.13.1');
 assert.equal(report.referenceParityVerified,false);
 for(const version of ['latest','main',undefined])assert.throws(()=>compare({...fixture,provenance:{...fixture.provenance,version}}),/pinned version/);
 assert.throws(()=>compare({...fixture,provenance:{...fixture.provenance,engine:'tradingview'}}),/reference engine/);
 const hash=(options)=>compare({...fixture,options}).settingsSHA256;
 assert.equal(hash({mintick:0.01,pointValue:2}),hash({pointValue:2,mintick:0.01}));
 assert.notEqual(hash({mintick:0.01,pointValue:2}),hash({mintick:0.01,pointValue:3}));
});

const last=B[B.length-1];
const realtimeFixture={
 id:'analytic-realtime',
 source:'//@version=6\nindicator("Replay")\nplot(close)\nplot(barstate.isconfirmed)',
 baseSec:60,bars:B,provenance:{kind:'analytic',origin:'Hand-calculated opening and closing snapshots'},
 options:{realtimeTicks:[{open:last.open,high:last.open,low:last.open,close:last.open,confirmed:false},{...last,confirmed:true}]},
 reference:{realtimeTrace:[
  {bar:23,time:last.time,confirmed:false,values:[123,0]},
  {bar:23,time:last.time,confirmed:true,values:[124,1]},
 ]},
};
test('realtime conformance catches the first divergent tick even if the close matches',()=>{
 const fixture=structuredClone(realtimeFixture);
 const correct=compare(fixture);
 assert.equal(correct.passed,true);
 assert.equal(correct.checks,13);
 assert.match(correct.referenceSHA256,/^[a-f0-9]{64}$/);
 fixture.reference.realtimeTrace[0].values[0]++;
 const wrong=compare(fixture);
 assert.equal(wrong.mismatches,1);
 assert.equal(wrong.firstMismatch.path,'realtime update 0 plot 0');
 assert.equal(wrong.firstMismatch.bar,23);
 assert.equal(wrong.firstMismatch.time,last.time);
 assert.equal(wrong.settingsSHA256,correct.settingsSHA256);
 assert.notEqual(wrong.referenceSHA256,correct.referenceSHA256);
});
test('realtime reference identity fields are exact and missing evidence fails',()=>{
 const fixture=structuredClone(realtimeFixture);
 fixture.reference.realtimeTrace[1].time++;
 fixture.reference.realtimeTrace[1].confirmed=false;
 const wrong=compare(fixture);
 assert.deepEqual(wrong.diffs.map(d=>d.path),['realtime update 1 time','realtime update 1 confirmed']);
 for(const realtimeTrace of [[],[{bar:23,time:last.time,confirmed:true,values:[]}],[{bar:23,time:last.time,confirmed:true,values:[Infinity]}]]){
  assert.throws(()=>compare({...realtimeFixture,reference:{realtimeTrace}}),/realtime reference/i);
 }
 assert.throws(()=>compare({...realtimeFixture,options:{}}),/require explicit replay/);
});

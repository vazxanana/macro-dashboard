'use strict';
const test=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const vm=require('node:vm');
const MS=require('../assets/ms-script.js');
const bars=[100,101,102,103,104].map((x,i)=>({time:i*60,open:x,high:x,low:x,close:x})).concat({time:300,open:105,high:109,low:104,close:104});
const realtimeTicks=[
 {open:105,high:105,low:105,close:105,confirmed:false},
 {open:105,high:109,low:105,close:109,confirmed:false},
 {open:105,high:109,low:104,close:104,confirmed:true},
];
const options={baseSec:60,realtimeTicks};
// Analytical fixture from the documented Pine execution model, not an observed TradingView run.
const source=[
 '//@version=6',
 'indicator("Realtime")',
 'var int closed = 0',
 'varip int updates = 0',
 'closed += 1',
 'if barstate.isnew',
 '    updates := 0',
 'updates += 1',
 'plot(closed)',
 'plot(updates)',
 'plot(ta.ema(close, 3))',
 'plot(close[1])',
 'plot(barstate.islastconfirmedhistory[1])',
 'plot(barstate.isconfirmed)',
 'plot(barstate.isrealtime)',
 'plot(barstate.isnew)',
].join('\n');
const trace=r=>r.realtimeTrace.map(t=>[t.bar,t.time,t.confirmed,t.values]);
const expected=[
 [5,300,false,[6,1,104.03125,104,1,0,1,1]],
 [5,300,false,[6,2,106.03125,104,1,0,1,0]],
 [5,300,true,[6,3,103.53125,104,1,1,1,0]],
];
test('provisional updates roll back variables and EMA; varip persists until close',()=>{
 const r=MS.run('pine',source,bars,options);
 assert.deepEqual(trace(r),expected);
 assert.deepEqual(r.plots[0].v,[1,2,3,4,5,6]);
 assert.deepEqual(r.plots[1].v,[1,1,1,1,1,3]);
 assert.equal(r.plots[2].v[5],103.53125);
 const historical=MS.run('pine',source,bars,{baseSec:60});
 assert.equal(historical.realtimeTrace,undefined);
 assert.equal(historical.plots[1].v[5],1);
 assert.equal(historical.plots[2].v[5],103.53125);
});
test('unconfirmed final snapshot stays tentative and never mutates chart input',()=>{
 const snapshot=[...realtimeTicks.slice(0,2),{...realtimeTicks[2],confirmed:false}];
 const input=bars.map(x=>Object.freeze({...x}));
 const result=MS.run('pine',source,Object.freeze(input),{...options,realtimeTicks:snapshot});
 assert.deepEqual(trace(result)[2],[5,300,false,[6,3,103.53125,104,1,0,1,0]]);
 assert.deepEqual(input,bars);
});
test('rejects malformed, cross-market, and unsupported replay modes',()=>{
 for(const any of [[],[{},realtimeTicks[2]],[{...realtimeTicks[0],confirmed:true},realtimeTicks[2]],[realtimeTicks[1],realtimeTicks[0],realtimeTicks[2]]])
  assert.throws(()=>MS.run('pine',source,bars,{...options,realtimeTicks:any}),/Realtime|realtime/);
 assert.throws(()=>MS.run('pine',source,bars,{...options,realtimeTicks:realtimeTicks.slice(0,2)}),/match its chart candle/);
 assert.throws(()=>MS.run('pine',source,bars,{...options,externalSeries:{}}),/external data/);
 for(const body of ['strategy("test")','indicator("test")\nalert("x")','indicator("test")\na=matrix.new<float>(1, 1)','indicator("test")\nlabel.new(bar_index,close)'])
  assert.throws(()=>MS.run('pine','//@version=6\n'+body,bars,options),/does not yet support/);
});
test('the browser engine global reports the same deterministic tick trace',()=>{
 const sandbox={window:{}};
 vm.runInNewContext(fs.readFileSync(require.resolve('../assets/ms-script.js'),'utf8'),sandbox);
 const result=sandbox.window.MS_SCRIPT.run('pine',source,bars,options);
 assert.deepEqual(JSON.parse(JSON.stringify(trace(result))),expected);
});

const nextTicks=[
 {open:104,high:104,low:104,close:104,confirmed:false},
 {open:104,high:108,low:104,close:107,confirmed:true},
];
const extendedBars=[...bars,{time:360,open:104,high:108,low:104,close:107}];
const sequential="//@version=6\nindicator(\"Sequential updates\")\nvar int closed = 0\nvarip int total = 0\nvarip int perbar = 0\nclosed += 1\ntotal += 1\nif barstate.isnew\n    perbar := 0\nperbar += 1\nema = ta.ema(close, 3)\nplot(closed)\nplot(total)\nplot(perbar)\nplot(ema)\nplot(ema[1])\nplot(barstate.islastconfirmedhistory[1])\nplot(barstate.isrealtime[1])\nplot(barstate.isconfirmed[1])\nplot(barstate.isnew[1])\n";
test('successive realtime candles commit only their closes and preserve prior bar states',()=>{
 const r=MS.run('pine',sequential,extendedBars,{baseSec:60,realtimeBars:[realtimeTicks,nextTicks]});
 assert.deepEqual(trace(r),[
  [5,300,false,[6,6,1,104.03125,103.0625,1,0,1,1]],
  [5,300,false,[6,7,2,106.03125,103.0625,1,0,1,1]],
  [5,300,true,[6,8,3,103.53125,103.0625,1,0,1,1]],
  [6,360,false,[7,9,1,103.765625,103.53125,0,1,1,0]],
  [6,360,true,[7,10,2,105.265625,103.53125,0,1,1,0]],
 ]);
 assert.deepEqual(r.plots[0].v,[1,2,3,4,5,6,7]);
 assert.deepEqual(r.plots[1].v,[1,2,3,4,5,8,10]);
});
test('a later realtime candle requires earlier replay bars to be confirmed',()=>{
 const open=realtimeTicks.map(row=>({...row,confirmed:false}));
 assert.throws(()=>MS.run('pine',sequential,extendedBars,{baseSec:60,realtimeBars:[open,nextTicks]}),/Malformed realtime/);
 assert.throws(()=>MS.run('pine',sequential,extendedBars,{baseSec:60,realtimeTicks,realtimeBars:[nextTicks]}),/not both/);
 const tooMany=Array(513).fill(realtimeTicks[0]);
 assert.throws(()=>MS.run('pine',sequential,bars,{baseSec:60,realtimeBars:[tooMany]}),/512/);
});
test('the closing update is a new bar when it is its first and only update',()=>{
 const r=MS.run('pine',source,extendedBars,{baseSec:60,realtimeBars:[[realtimeTicks[2]],[nextTicks[1]]]});
 assert.deepEqual(r.realtimeTrace.map(t=>[t.bar,t.confirmed,t.values[1],t.values[7]]),[[5,true,1,1],[6,true,1,1]]);
});

const arrayBodies=["var a = array.new_float(0)\nalias(ref) =>\n    var b = ref\n    b\nref = alias(a)\na.push(close)\nref.push(close + 100)\nplot(a.size())\nplot(ref.size())\nplot(a.last())\nplot(a.sum())","var a = array.from(10, 20)\nif barstate.isrealtime\n    if close > 104\n        a.remove(0)\n        a.set(0, close)\n    else\n        a.unshift(close)\nplot(a.size())\nplot(a.sum())","varip a = array.from(1)\nplot(a.size())","varip a = 0\na := array.from(1)\nplot(1)","foo() =>\n    varip a = array.from(1)\n    a.size()\nplot(foo())","varip a = if close > 0\n    array.from(1)\nelse\n    array.from(2)\nplot(a.size())"];
const replayArray=body=>MS.run('pine','//@version=6\nindicator("Arrays")\n'+body,extendedBars,{baseSec:60,realtimeBars:[realtimeTicks,nextTicks]});
test('realtime scalar arrays roll back once by identity across local and global aliases',()=>{
 const result=replayArray(arrayBodies[0]);
 assert.deepEqual(result.realtimeTrace.map(t=>t.values),[
  [12,12,205,1830],[12,12,209,1838],[12,12,204,1828],[14,14,204,2136],[14,14,207,2142],
 ]);
 assert.deepEqual(result.plots[0].v,[2,4,6,8,10,12,14]);
});
test('realtime array replacements, removal and insertion roll back independently of closing commits',()=>{
 const result=replayArray(arrayBodies[1]);
 assert.deepEqual(result.realtimeTrace.map(t=>t.values),[[1,105],[1,109],[3,134],[4,238],[2,127]]);
});
test('varip arrays remain explicitly unsupported, including indirect reassignments and local declarations',()=>{
 for(const body of arrayBodies.slice(2))assert.throws(()=>replayArray(body),/varip array references/);
});
test('thousands of writes on one array snapshot do not copy it once per change',()=>{
 const result=replayArray([
  'var a = array.new_float(9000, 0)',
  'if barstate.isrealtime',
  '    for i = 0 to 1999',
  '        a.set(0, i)',
  'plot(a.get(0))',
 ].join('\n'));
 assert.deepEqual(result.realtimeTrace.map(t=>t.values),[[1999],[1999],[1999],[1999],[1999]]);
});

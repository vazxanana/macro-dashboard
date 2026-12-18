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
 for(const body of ['strategy("test")','indicator("test")\nalertcondition(close > open, "up", "x")','indicator("test")\nlabel.new(bar_index,close)'])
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

test('maps restore removed keys and insertion order across aliased realtime updates',()=>{
 const r=replayArray([
  'var m = map.new<int, float>()',
  'alias(ref) =>',
  '    var persistent = ref',
  '    persistent',
  'other = alias(m)',
  'if barstate.isfirst',
  '    m.put(1, 10.0)',
  '    m.put(2, 20.0)',
  'if barstate.isrealtime',
  '    if close > 104',
  '        other.remove(1)',
  '        other.put(3, close)',
  '    else',
  '        other.clear()',
  '        other.put(4, close)',
  'keys = m.keys()',
  'values = m.values()',
  'plot(keys.first())',
  'plot(keys.last())',
  'plot(values.sum())',
 ].join('\n'));
 assert.deepEqual(r.realtimeTrace.map(t=>t.values),[
  [2,3,125],[2,3,129],[4,4,104],[4,4,104],[4,3,211],
 ]);
 assert.deepEqual(r.plots[0].v,[1,1,1,1,1,4,4]);
});
test('matrix fill and cell edits roll back across aliases, while copies are independent',()=>{
 const r=replayArray([
  'var m = matrix.new<float>(2, 2, 1.0)',
  'alias = m',
  'if barstate.isrealtime',
  '    if close > 104',
  '        alias.fill(close)',
  '    else',
  '        alias.set(0, 0, close)',
  'duplicate = m.copy()',
  'duplicate.set(1, 1, 77)',
  'plot(m.get(0, 0))',
  'plot(m.get(1, 1))',
  'plot(duplicate.get(1, 1))',
 ].join('\n'));
 assert.deepEqual(r.realtimeTrace.map(t=>t.values),[
  [105,105,77],[109,109,77],[104,1,77],[104,1,77],[107,107,77],
 ]);
});
test('persistent intrabar maps and matrices are rejected instead of approximated',()=>{
 assert.throws(()=>replayArray('varip m = map.new<int, float>()\nplot(m.size())'),/varip map references/);
 assert.throws(()=>replayArray('varip m = 0\nm := matrix.new<float>(2, 2)\nplot(m.rows())'),/varip matrix references/);
});

test('replay alert events preserve provisional executions and respect call frequencies',()=>{
 const r=replayArray([
  'alert("default " + str.tostring(close))',
  'alert("loop close " + str.tostring(close), alert.freq_once_per_bar_close)',
  'if close > 104',
  '    alert("above " + str.tostring(close), alert.freq_once_per_bar_close)',
  '    for i = 1 to 2',
  '        alert("tick " + str.tostring(i), alert.freq_all)',
  'plot(close)',
 ].join('\n'));
 assert.deepEqual(r.historicalAlerts,[]);
 assert.deepEqual(r.replayAlertEvents.map(x=>[x.bar,x.time,x.update,x.confirmed,x.message]),[
  [5,300,0,false,'default 105'],[5,300,0,false,'tick 1'],[5,300,0,false,'tick 2'],
  [5,300,1,false,'tick 1'],[5,300,1,false,'tick 2'],[5,300,2,true,'loop close 104'],
  [6,360,0,false,'default 104'],[6,360,1,true,'loop close 107'],[6,360,1,true,'above 107'],
  [6,360,1,true,'tick 1'],[6,360,1,true,'tick 2'],
 ]);
 assert.ok(r.replayAlertEvents.every(x=>Number.isInteger(x.line)&&x.line>0));
});
test('a tentative final bar never records close-only alerts',()=>{
 const provisional=realtimeTicks.map(row=>({...row,confirmed:false}));
 const r=MS.run('pine','//@version=6\nindicator("Replay alerts")\nalert("close", alert.freq_once_per_bar_close)\nplot(close)',bars,{baseSec:60,realtimeTicks:provisional});
 assert.deepEqual(r.replayAlertEvents,[]);
 assert.deepEqual(r.historicalAlerts,[]);
});

test('conformance compares replay alert messages, bar, update and empty streams exactly',()=>{
 const {compare}=require('../scripts/pine-conformance.cjs');
 const fixture={id:'offline-alert',source:'//@version=6\nindicator("Replay alerts")\nalert("close", alert.freq_once_per_bar_close)\nplot(close)',bars,baseSec:60,options,provenance:{origin:'documentation-derived'},reference:{
  replayAlertEvents:[{bar:5,time:300,update:2,confirmed:true,line:3,message:'close',frequency:'alert.freq_once_per_bar_close'}],
 }};
 assert.equal(compare(fixture).checks,8);
 assert.equal(compare(fixture).passed,true);
 const wrong=structuredClone(fixture);wrong.reference.replayAlertEvents[0].update=1;
 assert.equal(compare(wrong).firstMismatch.path,'replay alert 0 update');
 wrong.reference.replayAlertEvents=[];
 assert.equal(compare(wrong).passed,false);
 wrong.options.realtimeTicks=wrong.options.realtimeTicks.map(t=>({...t,confirmed:false}));
 assert.equal(compare(wrong).passed,true);
 wrong.reference.replayAlertEvents=[{bar:5,message:'low evidence'}];
 assert.throws(()=>compare(wrong),/replay alert reference/);
});

// TradingView's Objects guide describes field-level varip separately from
// variable persistence. This fixture spells out the two timelines by hand.
// https://www.tradingview.com/pine-script-docs/language/objects/
test('ordinary object fields roll back while scalar varip fields retain each update',()=>{
 const r=replayArray([
  'type Count',
  '    int barsSeen = 0',
  '    varip int ticksSeen = 0',
  'var Count counter = Count.new()',
  'counter.barsSeen += 1',
  'counter.ticksSeen += 1',
  'plot(counter.barsSeen)',
  'plot(counter.ticksSeen)',
 ].join('\n'));
 assert.deepEqual(r.realtimeTrace.map(t=>t.values),[[6,6],[6,7],[6,8],[7,9],[7,10]]);
 assert.deepEqual(r.plots[0].v,[1,2,3,4,5,6,7]);
 assert.deepEqual(r.plots[1].v,[1,2,3,4,5,8,10]);
});
test('field rollback is by identity through local aliases, nested fields and independent copies',()=>{
 const r=replayArray([
  'type Leaf',
  '    float value = 0.0',
  '    varip int edits = 0',
  'type Branch',
  '    Leaf leaf',
  'var Leaf leaf = Leaf.new()',
  'var Branch branch = Branch.new(leaf)',
  'hold(Leaf ref) =>',
  '    var Leaf kept = ref',
  '    kept',
  'alias = hold(branch.leaf)',
  'alias.value += close',
  'leaf.edits += 1',
  'clone = alias.copy()',
  'clone.value += 10',
  'clone.edits += 100',
  'plot(leaf.value)',
  'plot(branch.leaf.value)',
  'plot(leaf.edits)',
  'plot(clone.value)',
  'plot(clone.edits)',
 ].join('\n'));
 assert.deepEqual(r.realtimeTrace.map(t=>t.values),[
  [615,615,6,625,106],[619,619,7,629,107],[614,614,8,624,108],
  [718,718,9,728,109],[721,721,10,731,110],
 ]);
});
test('varip object references do not prevent rollback of ordinary fields',()=>{
 const r=replayArray([
  'type State',
  '    int normal = 0',
  '    varip int persistent = 0',
  'varip State state = State.new()',
  'state.normal += 1',
  'state.persistent += 1',
  'plot(state.normal)',
  'plot(state.persistent)',
 ].join('\n'));
 assert.deepEqual(r.realtimeTrace.map(t=>t.values),[[6,6],[6,7],[6,8],[7,9],[7,10]]);
 assert.throws(()=>replayArray('type Bad\n    varip array values\nplot(1)'),/scalar type/);
});

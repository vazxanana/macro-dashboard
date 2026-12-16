import {test} from 'node:test';
import assert from 'node:assert/strict';
import {spawnSync} from 'node:child_process';
import {createRequire} from 'node:module';
const S = createRequire(import.meta.url)('../assets/cp-strategy.js');
const cases = {cross:{fast:9,slow:21},macd:{fast:12,slow:26,sig:9},rsi:{n:8,lo:35,hi:65},bb:{n:15,k:1.5},donch:{n:7}};
const bars = Array.from({length:600},(_,i)=>{
  const close = 100 + Math.sin(i/6)*5 + Math.cos(i/21)*2;
  return {time:i*60,open:close,close,high:close+.1,low:close-.1};
});
test('Python export rejects invalid periods and untrusted source',()=>{
  for(const n of [2.5,999,'3\nprint(0)']) assert.throws(()=>S.pythonSource({rule:'donch',p:{n}}));
  assert.throws(()=>S.pythonSource({rule:'py',p:{}}));
});
for (const [rule,p] of Object.entries(cases)) test('Python signals, fills and plots agree for '+rule,()=>{
  const src=S.pythonSource({rule,p});
  const inputs=[[],bars.slice(0,2),Array(70).fill(bars[0]),bars.slice(0,151),bars];
  const py=spawnSync(process.env.PYTHON || 'python3',['-I','-c',src+`
import sys,json
print(json.dumps([[signals(b),indicator(b)] for b in json.load(sys.stdin)],allow_nan=False))
`],{input:JSON.stringify(inputs),encoding:'utf8',timeout:10000});
  assert.equal(py.status,0,py.stderr || String(py.error));
  // The native label describes a formula. Imported signals have a generic label.
  const fills = result => result.trades.map(({read,...execution})=>execution);
  const results=JSON.parse(py.stdout);
  for(const [i,B] of inputs.entries()){
    const [events,chart]=results[i];
    assert.deepEqual(events,S.RULES[rule].sig(B,p));
    assert.equal(chart.overlay,!['macd','rsi'].includes(rule));
    assert.ok(chart.plots.length>=2 && chart.plots.every(line=>line.values.length===B.length));
    if(B.length>=60) assert.deepEqual(fills(S.run(B,{rule:'signals'},events)),fills(S.run(B,{rule,p})));
  }
  assert.ok(results[4][0].some(Boolean));
  assert.deepEqual(results[3][0],results[4][0].slice(0,151));
});

function sequenceFixture() {
  const B=Array.from({length:70},(_,i)=>({time:i*60,open:100,high:100.1,low:99.9,close:100}));
  function put(i,o,c){ Object.assign(B[i],{open:o,close:c,high:Math.max(o,c)+.1,low:Math.min(o,c)-.1}); }
  put(0,104,103); put(14,102,101); put(15,100,101); put(29,103,105);
  put(30,104,103); put(31,103,102); put(34,103,102);
  put(35,101,102); put(39,103,105); put(40,102,103);
  put(41,104,101); put(42,101,105);
  return B;
}
for (const [rule,p] of [['engulf',{}],['sweep',{n:5}],['sequence',{expiry:30}]]) test('price action parity: '+rule,()=>{
  const B=sequenceFixture();
  B[55].low=90;B[55].close=100.05;
  const events=S.RULES[rule].sig(B,p);
  assert.ok(events.some(Boolean));
  if(rule==='sequence'){
    assert.equal(events[42],1);
    assert.equal(S.run(B,{rule,p}).trades[0].i,43);
    const missing=B.filter((_,i)=>i!==31);
    assert.equal(S.RULES.sequence.sig(missing,p).filter(Boolean).length,0);
    assert.ok(S.run(B.map(b=>({...b,time:b.time*5})),{rule,p}).error);
    assert.equal(S.RULES.sequence.sig(B,{expiry:10})[42],0);
  }
  const py=spawnSync(process.env.PYTHON || 'python3',['-I','-c',S.pythonSource({rule,p})+'\nimport sys,json\nprint(json.dumps(signals(json.load(sys.stdin))))'],{input:JSON.stringify(B),encoding:'utf8',timeout:10000});
  assert.equal(py.status,0,py.stderr); assert.deepEqual(JSON.parse(py.stdout),events);
});

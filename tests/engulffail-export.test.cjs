'use strict';
const test=require('node:test'),assert=require('node:assert/strict'),{spawnSync}=require('node:child_process'),S=require('../assets/cp-strategy.js');
test('engulfing failure Python export agrees with native rule; cTrader export uses failure window, no orders',()=>{
 const B=Array.from({length:100},(_,i)=>{const p=[{open:102,close:100,high:103,low:99},{open:99,close:103,high:104,low:98},{open:103,close:97,high:104,low:96}][i%3];return {time:i*60,...p};});
 const p={expiry:5},spec={rule:'engulffail',p},expected=S.RULES.engulffail.sig(B,p),r=spawnSync('python3',['-I','-c',S.pythonSource(spec)+'\nimport json,sys\nprint(json.dumps(signals(json.load(sys.stdin))))'],{input:JSON.stringify(B),encoding:'utf8'});
 assert.equal(r.status,0,r.stderr);assert.deepEqual(JSON.parse(r.stdout),expected);assert.ok(expected.some(Boolean));
 const cs=S.cTraderSource(spec,'1m');assert.match(cs,/i-start>5/);assert.match(cs,/events\[i\]=-dir/);assert.doesNotMatch(cs,/ExecuteMarketOrder|PlaceLimitOrder/);
});

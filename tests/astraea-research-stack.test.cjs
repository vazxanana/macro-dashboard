const test=require('node:test'),assert=require('node:assert/strict');
const stack=require('../assets/astraea-research-stack'),H=require('../api/_hyperion');
const request={type:'researchSweep',targets:[1,2,3],stops:[1,1.5,2],candles:1000};
const candles=Array.from({length:1000},(_,i)=>{const close=100+8*Math.sin(i/3);return {time:1600000000+60*i,open:close-.1,high:close+.3,low:close-.3,close};});
const spec={rule:'cross',p:{fast:3,slow:7},side:'both',stopK:1,targetR:2,oos:30,costPct:5,maxBars:12,riskPct:.25};
test('research action validated and local shortcut costs no AI call',async()=>{
 assert.deepEqual((await H.plan('research current setup',{})).actions,[{...request,candles:5000}]);
 assert.throws(()=>stack.validate({...request,targets:[Infinity]}));
 assert.throws(()=>stack.validate({...request,stops:[0]}));
 assert.throws(()=>stack.validate({...request,candles:500000}));
 assert.throws(()=>stack.validate({...request,extra:true}));
});
test('ranking and selection do not read holdout, source settings stay unchanged',async()=>{
 const original=JSON.stringify(spec),a=await stack.run(candles,spec,request);
 const modified=candles.map((c,i)=>i<700?c:{...c,open:200,close:200,high:201,low:199});
 const b=await stack.run(modified,spec,request);
 assert.equal(a.tested,9);assert.equal(a.trainCandles,700);assert.equal(a.holdoutCandles,300);
 assert.deepEqual(a.rows,b.rows);assert.deepEqual(a.winner,b.winner);assert.equal(JSON.stringify(spec),original);
 assert.ok(a.winner,'fixture should have enough training trades');assert.ok(a.validation);assert.ok(b.validation);
});
test('research rejects cancelled, scripted or anchored setups',async()=>{
 await assert.rejects(stack.run(candles,spec,request,{active:()=>false}),/cancelled/);
 await assert.rejects(stack.run(candles,{...spec,rule:'signals'},request),/native strategy/);
 await assert.rejects(stack.run(candles,{...spec,rule:'sequence',targetMode:'m15-extreme'},request),/fixed-R/);
});

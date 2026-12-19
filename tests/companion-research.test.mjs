import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';
import library from '../api/_companion-library.js';
const ctx={window:{}};
vm.runInNewContext(fs.readFileSync('assets/companion-research.js','utf8'),ctx);
const {dayStress,prioritize,compare,localReview}=ctx.window.AureumResearch;
test('memory stays account-scoped and revisioned, stores only allowed summaries and clears',async()=>{
 const map=new Map(),companionStore={get:async k=>map.get(k),put:async(k,v)=>map.set(k,{value:v})};
 const call=(u,fields={})=>library.service({u},{action:'companionMemoryRead',expectedUser:u,...fields},{},{companionStore});
 const save={action:'companionMemorySave',operation:'goal',goal:'Compare 15 minute sweeps',focus:'cost',revision:0};
 assert.equal((await call('owner',save)).memory.goal,save.goal);
 assert.equal((await call('fred')).memory.goal,'');
 await assert.rejects(call('fred',{expectedUser:'owner'}),e=>e.status===409);
 await assert.rejects(call('owner',save),e=>e.status===409);
 await assert.rejects(call('owner',{path:'another'}),e=>e.status===400);
 const run={market:'XAU',frame:'15m',engine:'pine',n:30,start:100,end:900,mean:0.2,dd:3,secret:'omit'};
 const pinned=await call('owner',{...save,revision:1,operation:'pin',run});
 assert.equal(pinned.memory.runs[0].secret,undefined);
 assert.equal((await call('owner',{...save,revision:2,operation:'clear'})).memory.runs.length,0);
 assert.equal((await call('owner')).memory.goal,'');
});
test('stress resamples whole days and respects user focus',()=>{
 const trades=Array.from({length:40},(_,i)=>({t0:(1+Math.floor(i/2))*86400,R:i%2?1:-1}));
 const run={trades};
 assert.match(dayStress(run).text,/ 0 of 400/);
 assert.equal(dayStress({trades:trades.slice(0,20)}),null);
 assert.equal(prioritize({topic:'cost'},run,{focus:'risk',runs:[]}).topic,'stress');
 const ref={market:'XAU',frame:'5m',n:30,engine:'native',start:100,end:200,mean:0.3,dd:2};
 assert.equal(compare({...ref,start:50},[ref]),null);
 assert.match(compare({...ref,dd:4},[ref]).text,/deeper/);
});
test('a local review checks availability, isolates independent reasoning and destroys sessions',async()=>{
 const inputs=[];let destroyed=0;
 const model={availability:async()=>'available',create:async()=>({prompt:async x=>{inputs.push(x);return 'opinion '+inputs.length;},destroy:()=>destroyed++})};
 const controller=new AbortController(),args=['avoid overfitting',[{text:'fact',detail:'details'}],controller.signal,()=>{}];
 const result=await localReview(model,...args);
 assert.equal(result.length,3);assert.equal(destroyed,3);assert.doesNotMatch(inputs[1],/opinion 1/);assert.match(inputs[2],/opinion 1/);
 await assert.rejects(localReview({availability:async()=>'downloadable'},...args),/No ready/);
 controller.abort();await assert.rejects(localReview(model,...args));assert.equal(inputs.length,3);
});

test('the shared stylesheet includes the pet and its research controls',()=>{
 const css=fs.readFileSync('assets/companion.css','utf8');
 for(const selector of ['.ac-pet','.ac-eyes','.ac-voice','.ac-insight','.ac-research'])assert.ok(css.includes(selector),selector);
});

test('research follow-up and explicit feedback are isolated and reset together',async()=>{
 const map=new Map(),companionStore={get:async k=>map.get(k),put:async(k,v)=>map.set(k,{value:v})};
 const save=(revision,fields)=>library.service({u:'owner'},{action:'companionMemorySave',expectedUser:'owner',revision,...fields},{},{companionStore});
 await save(0,{operation:'follow',next:'Repeat on different dates'});
 await assert.rejects(save(1,{operation:'feedback',topic:'unknown',vote:1}),e=>e.status===400);
 const {memory}=await save(1,{operation:'feedback',topic:'cost',vote:1});
 assert.equal(memory.next,'Repeat on different dates');
 const item={angles:[{topic:'stress'},{topic:'cost'}]};
 assert.equal(prioritize(item,{},memory).topic,'cost');
 const reset=await save(2,{operation:'clear'});
 assert.equal(reset.memory.next,'');assert.deepEqual(reset.memory.ratings,{});
});

const {scenario}=ctx.window.AureumResearch;
test('what-if questions calculate on the current sample without changing trades',()=>{
 const trades=[4,-1,-2,1].map((R,i)=>Object.freeze({R,t0:Date.UTC(2026,0,[5,6,12,12][i])/1000}));
 const get=()=>({trades:Object.freeze(trades),executionCount:4});
 assert.match(scenario('What if we remove the biggest winner?',get),/2 R to -2 R across 3/);
 assert.match(scenario('Would this still work without the best week?',get),/2026-01-05.*2 R to -1 R across 2/);
 assert.match(scenario('What if we lose our best week?',()=>({trades:[trades[0],trades[2]]})),/1 remaining trade\./);
 assert.match(scenario('Drop the best day',get),/2026-01-05.*-2 R/);
 assert.match(scenario('Add 0.25 R costs per trade',get),/2 R to 1 R.*0.25 R/);
 assert.match(scenario('Add zero point zero five are per trade',get),/2 R to 1.8 R/);
 assert.match(scenario('What about the best week instead?',get),/2 R to -1 R/);
 assert.match(scenario('Add .5R',get),/breaks even/);
 assert.match(scenario('How much extra cost can it absorb?',get),/0.5 R per trade/);
 assert.equal(scenario('Remove the best day and trade live',get),'');
 assert.equal(scenario('Add 1% fees',get),'');
});
test('what-if answers require complete live evidence and valid grouping',()=>{
 for(const r of [null,{trades:[{R:2},{R:1,why:'end'}]},{trades:[{R:1},{R:1}],executionCount:3},{trades:[{R:1},{R:NaN}]}]){
  assert.match(scenario('Without the best trade',()=>r),/current, completed/);
 }
 const run=t=>()=>({trades:[{R:1,t0:t},{R:-1,t0:t}]});
 assert.match(scenario('Without the best week',run(123)),/one week/);
 assert.match(scenario('Without the best day',run(null)),/entry times/);
 assert.match(scenario('What is my cost buffer?',run(123)),/no positive/);
});

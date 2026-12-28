import {test} from 'node:test';
import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
const tasks=createRequire(import.meta.url)('../assets/pet-tasks.js');
async function page(){
 const bars=Array.from({length:110},(_,i)=>({time:1700000000+i*60,open:10,close:10+i/100,high:12,low:9,volume:i+1}));
 const layers=[],state={market:'xau',frame:'1h',ready:true,activeChart:1,layout:2};
 const cx={market:()=>state.market,interval:()=>state.frame,TZ:0,replay:()=>false,bars:()=>bars,
   series:{attachPrimitive:l=>layers.push(l),detachPrimitive:l=>layers.splice(layers.indexOf(l),1)}};
 const env={drawingChart:()=>cx,chartState:()=>state,now:()=>1000};
 const plan=q=>tasks.planContext(q,env)||tasks.plan(q);
 const ask=q=>tasks.run(plan(q),env);
 const ok=async q=>{const r=await ask(q);assert.ok(r.ok,q+' • '+r.text);return r.text;};
 for(const recipe of ['EMA 20 on high','EMA 50 on close','EMA 20 on low','SMA 20 on open']){
   await ok('add a custom '+recipe);await ok('approve drawing');
 }
 assert.equal(layers.length,4);
 return {bars,layers,state,cx,env,ask,plan,ok};
}
test('chain method, period and price changes on the specific average',async()=>{
 const p=await page(),original=p.layers.slice();
 await p.ok('change the 50-period EMA to 40');
 await p.ok('actually make it 35');
 await p.ok('shorten it by 5');
 await p.ok('switch it to a WMA');
 await p.ok('base it on high');
 assert.match(await p.ok('review the study edit'),/Drawing 2.*EMA 50 on CLOSE.*WMA 30 on HIGH/);
 assert.deepEqual(p.layers,original);
 await p.ok('approve drawing');
 assert.equal(p.layers.length,4);assert.ok(!p.layers.includes(original[1]));
 for(const i of [0,2,3])assert.ok(p.layers.includes(original[i]));
 assert.match(await p.ok('list my custom studies'),/WMA 30 on HIGH/);
});
test('select a duplicate by source and change to a comparison copy',async()=>{
 const p=await page(),original=p.layers.slice();
 const offered=await p.ask('change custom EMA 20 to 25');
 assert.equal(offered.ok,false);assert.match(offered.text,/Which study.*drawing 1/);
 assert.equal((await p.ask('drawing 4')).ok,false);
 assert.match(await p.ok('the low one'),/drawing 3/);
 await p.ok('make it a copy');
 await p.ok('switch to SMA');
 await p.ok('approve drawing');
 assert.equal(p.layers.length,5);for(const l of original)assert.ok(p.layers.includes(l));
 assert.match(await p.ok('list my custom studies'),/SMA 25 on LOW/);
});
test('narrow by period then restore individual fields',async()=>{
 const p=await page();
 assert.equal((await p.ask('switch custom EMA to WMA')).ok,false);
 assert.equal((await p.ask('the 20 period one')).ok,false);
 await p.ok('the 50 period one');
 await p.ok('make it 42');
 await p.ok('use high');
 await p.ok('restore original type');
 await p.ok('keep the original source');
 assert.match(await p.ok('which average are you changing'),/EMA 42 on CLOSE/);
 assert.match(await p.ok('use original period'),/Cancelled/);
 assert.equal((await p.ask('approve drawing')).ok,false);
});
test('invalid length keeps draft and delayed answers cannot overwrite a revision',async()=>{
 const p=await page();await p.ok('change custom EMA 50 to 30');
 const old=p.plan('make it 22');
 assert.equal((await p.ask('make it 301')).ok,false);
 await p.ok('switch to SMA');
 assert.equal((await tasks.run(old,p.env)).ok,false);
 assert.match(await p.ok('review study edit'),/SMA 30 on CLOSE/);
});
for(const [name,change] of Object.entries({panel:p=>p.state.activeChart=2,expiry:p=>p.env.now=()=>31000,
 replay:p=>p.cx.replay=()=>true,candle:p=>p.bars[5].close++}))test('reject stale follow-up after '+name,async()=>{
 const p=await page();await p.ok('change custom EMA 50 to 30');
 change(p);const r=await p.ask('make it 21');
 assert.equal(r.ok,false);assert.match(r.text,/changed/);assert.equal(p.layers.length,4);
 assert.equal((await p.ask('approve drawing')).ok,false);
});
test('source-qualified switch respects isolation and changes only the requested average',async()=>{
 const p=await page(),original=p.layers.slice();
 await p.ok('hide study 3');
 const blocked=await p.ask('switch the EMA 20 on low to a 21-period WMA');
 assert.equal(blocked.ok,false);assert.match(blocked.text,/isolated/);
 assert.deepEqual(p.layers,original);
 await p.ok('show all my drawings');
 assert.match(await p.ok('switch the EMA 20 on low to a 21-period WMA'),/drawing 3.*WMA 21 on LOW/);
 await p.ok('approve drawing');
 assert.match(await p.ok('list my custom studies'),/WMA 21 on LOW/);
 for(const i of [0,1,3])assert.ok(p.layers.includes(original[i]));
});
test('choose by drawing and toggle copy back to replacement',async()=>{
 const p=await page();
 assert.equal((await p.ask('change custom EMA 20 to 25')).ok,false);
 await p.ok('drawing 1');
 await p.ok('keep the original');
 await p.ok('replace it');
 await p.ok('make that twenty one');
 assert.match(await p.ok('review study edit'),/EMA 21 on HIGH.*replacing/);
 await p.ok('approve drawing');assert.equal(p.layers.length,4);
});
test('expired choice cannot resolve to a new target',async()=>{
 const p=await page();
 assert.equal((await p.ask('change custom EMA 20 to 25')).ok,false);
 p.env.now=()=>32000;
 assert.equal((await p.ask('drawing 3')).ok,false);
 assert.equal((await p.ask('approve drawing')).ok,false);assert.equal(p.layers.length,4);
});
test('switch a pending period change to a volume weighted average without losing its source',async()=>{
 const p=await page();
 await p.ok('change custom EMA 50 to 24');
 await p.ok('switch it to VWMA');
 assert.match(await p.ok('review study edit'),/VWMA 24 on CLOSE/);
 await p.ok('approve drawing');
 assert.match(await p.ok('list my custom studies'),/VWMA 24 on CLOSE/);
});

import {test} from 'node:test';
import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
const tasks=createRequire(import.meta.url)('../assets/pet-tasks.js');

function page(){
 const bars=Array.from({length:60},(_,i)=>({time:1700000000+i*60,open:10,close:10,high:11,low:9,
  ...({52:{open:12,close:11,high:15.5,low:10},54:{close:9},55:{open:8,close:9,high:10,low:5},57:{close:11}})[i]}));
 const layers=[],state={market:'xau',frame:'1h',ready:true,activeChart:2,layout:2};
 const cx={market:()=>state.market,interval:()=>state.frame,TZ:0,replay:()=>false,bars:()=>bars,
   series:{attachPrimitive:l=>layers.push(l),detachPrimitive:l=>layers.splice(layers.indexOf(l),1)}};
 const env={drawingChart:()=>cx,chartState:()=>state,now:()=>1000};
 const plan=q=>tasks.planContext(q,env)||tasks.plan(q);
 const ask=q=>tasks.run(plan(q),env);
 return {bars,layers,state,cx,env,ask,plan};
}
async function ok(p,q){
 const r=await p.ask(q);assert.ok(r.ok,q+' • '+r.text);return r.text;
}
async function preview(q='mark supply and demand',customize=()=>{}){
 const p=page();
 for(const i of [28,40]){
  Object.assign(p.bars[i],{open:13,high:i===40?17:18,low:10,close:11});
  p.bars[i+1].close=9;
  Object.assign(p.bars[i+4],{open:8,close:9,high:10,low:i===40?4:3});
  p.bars[i+5].close=11;
 }
 customize(p);await ok(p,q);return p;
}
test('spoken correction reads exact panel, range and pivot before attaching',async()=>{
 const p=await preview('mark demand');
 assert.match(await ok(p,'a little further back'),/demand pivot 2 of 3.*demand pivot .*confirm demand 4 to 8 on panel 2/);
 assert.equal(p.layers.length,0);
 assert.equal((await p.ask('confirm demand 5 to 8 on panel 2')).ok,false);
 await ok(p,'confirm demand 4 to 8 on panel 2');assert.equal(p.layers.length,1);
});
test('repeated older steps and forward navigation',async()=>{
 const p=await preview('mark supply');
 assert.match(await ok(p,'the older one'),/13 to 17/);
 assert.match(await ok(p,'the one before that'),/13 to 18/);
 assert.match(await ok(p,'the one after that'),/13 to 17/);
 assert.match(await ok(p,'the latest one'),/12 to 15.5/);
});
test('two sides require disambiguation',async()=>{
 const p=await preview();assert.match((await p.ask('a little further back')).text,/Choose supply or demand/);
 assert.match(await ok(p,'review zone preview'),/supply 12.*demand 5/);
});
test('follow the discussed side and explain its revised evidence',async()=>{
 const p=await preview();await ok(p,'why demand there?');
 assert.match(await ok(p,'the older one'),/supply 12.*demand 4/);
 assert.match(await ok(p,'why there?'),/^demand 4 to 8.*14 completed candles/);
 assert.match(await ok(p,'what invalidates it?'),/strictly below 4/);
});
test('independent corrections survive narrowing and undo',async()=>{
 const p=await preview();await ok(p,'use the previous demand pivot');
 assert.match(await ok(p,'oldest supply'),/supply 13 to 18 and demand 4/);
 assert.match(await ok(p,'just show demand instead'),/confirm demand 4/);
 assert.match(await ok(p,'undo zone preview edit'),/supply 13 to 18 and demand 4/);
 assert.match(await ok(p,'undo zone preview edit'),/supply 12 to 15.5 and demand 4/);
 assert.match(await ok(p,'undo zone preview edit'),/supply 12 to 15.5 and demand 5/);
});
test('do not wrap or extend the deadline at end of history',async()=>{
 const p=await preview('mark demand');await ok(p,'the oldest one');
 p.env.now=()=>26000;
 assert.match((await p.ask('one back')).text,/No older confirmed/);
 assert.match(await ok(p,'review zone preview'),/5 seconds left.*demand 3/);
});
test('skip later invalidated pivot',async()=>{
 const p=await preview('mark supply',p=>Object.assign(p.bars[48],{high:17.5,close:17.5}));
 assert.match(await ok(p,'the previous one'),/2 of 2.*13 to 18/);
});
test('exclude pivots relying on a forming confirmation',async()=>{
 const p=await preview('mark supply',p=>{
  Object.assign(p.bars[57],{high:16,open:12,low:10,close:11});p.bars[59].close=9;
 });
 assert.match(await ok(p,'the latest one'),/1 of 3.*12 to 15\.5/);
});
test('shorter window cannot substitute a different pivot',async()=>{
 const p=await preview('mark demand');await ok(p,'oldest demand');
 assert.equal((await p.ask('use 20 candles')).ok,false);
 assert.match(await ok(p,'review zone preview'),/50 candles.*demand 3/);
});
test('changed historical candle blocks first correction',async()=>{
 const p=await preview('mark supply');p.bars[28].high++;
 assert.match((await p.ask('one back')).text,/history changed/);
 assert.equal((await p.ask('approve drawing')).ok,false);
});
test('approval catches unrelated history change even with the same zone edges',async()=>{
 const p=await preview('mark demand');await ok(p,'one back');p.bars[20].high++;
 assert.equal((await p.ask('approve drawing')).ok,false);assert.equal(p.layers.length,0);
});
test('synchronous change during attachment rolls the layer back',async()=>{
 const p=await preview('mark demand');await ok(p,'one back');
 p.cx.series.attachPrimitive=l=>{p.layers.push(l);p.bars[20].high++;};
 assert.equal((await p.ask('approve drawing')).ok,false);assert.equal(p.layers.length,0);
});
test('queued correction cannot retarget a different topic or panel',async()=>{
 const p=await preview();await ok(p,'why supply there');const step=p.plan('one back');
 await ok(p,'why demand there');assert.equal((await tasks.run(step,p.env)).ok,false);
 p.state.activeChart=1;assert.equal((await p.ask('one back')).ok,false);
 assert.equal((await p.ask('approve drawing')).ok,false);
});

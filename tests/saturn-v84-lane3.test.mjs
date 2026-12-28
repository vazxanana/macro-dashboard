import {test} from 'node:test';
import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
const tasks=createRequire(import.meta.url)('../assets/pet-tasks.js');
const both='mark supply and demand zones over the last 20 candles';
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
async function preview(){
 const p=page(),r=await p.ask(both);
 assert.ok(r.ok,r.text);assert.match(r.text,/supply 12 to 15.5, demand 5 to 8/);
 assert.equal(p.layers.length,0);return p;
}
test('revise side and count, compare and undo before confirming both',async()=>{
 const p=await preview();
 assert.match((await p.ask('actually demand only over 30 candles')).text,/30 candles.*demand 5 to 8/);
 assert.match((await p.ask('use 5 fewer candles')).text,/25 candles/);
 assert.match((await p.ask('compare zone preview edits')).text,/Before.*30 candles.*Now.*25 candles/);
 assert.match((await p.ask('undo zone preview edit')).text,/30 candles/);
 assert.match((await p.ask('undo zone preview edit')).text,/20 candles.*supply/);
 assert.equal(p.layers.length,0);
 assert.match((await p.ask('review zone preview')).text,/supply pivot.*demand pivot.*confirm supply 12 to 15.5 and demand 5 to 8 on panel 2/);
 const done=await p.ask('confirm demand 5 to 8 and supply 12 to 15.50 on panel 2');
 assert.ok(done.ok,done.text);assert.equal(p.layers.length,1);
 await p.ask('undo Saturn drawing');assert.equal(p.layers.length,0);
});
test('wrong confirmations leave both sides pending',async()=>{
 const p=await preview();
 for(const q of ['supply 12 to 15.5 on panel 2','supply 12 to 15.5 and demand 5 to 8 on panel 1',
 'supply 12 to 15.500000000000001 and demand 5 to 8 on panel 2','demand 5 to 8 and demand 5 to 8 on panel 2']){
  const r=await p.ask('confirm '+q);assert.equal(r.ok,false);assert.match(r.text,/Nothing drawn/);assert.equal(p.layers.length,0);
 }
 assert.ok((await p.ask('approve drawing')).ok);assert.equal(p.layers.length,1);
});
test('reject invalid window, then edit and cancel',async()=>{
 const p=await preview();
 assert.match((await p.ask('use 299 more candles')).text,/10 to 300/);
 assert.match((await p.ask('switch to supply')).text,/20 candles.*supply/);
 assert.ok((await p.ask('cancel zone preview')).ok);
 assert.equal((await p.ask('approve drawing')).ok,false);assert.equal(p.layers.length,0);
});
for(const [name,change] of Object.entries({panel:p=>p.state.activeChart=1,expiry:p=>p.env.now=()=>31000,
 replay:p=>p.cx.replay=()=>true,pivot:p=>p.bars[52].high++}))test('invalidate after '+name,async()=>{
 const p=await preview();change(p);
 const r=await p.ask('confirm supply 12 to 15.5 and demand 5 to 8 on panel 2');
 assert.equal(r.ok,false);assert.match(r.text,/Preview the drawing again/);
 assert.equal(p.layers.length,0);
});
test('a late contextual reply cannot approve the next preview',async()=>{
 const p=await preview();
 const step=p.plan('confirm supply 12 to 15.5 and demand 5 to 8 on panel 2');
 assert.ok((await p.ask('actually demand')).ok);
 assert.equal((await tasks.run(step,p.env)).ok,false);
 assert.equal(p.layers.length,0);
 assert.ok((await p.ask('confirm demand 5.0 to 8.00 on panel 2')).ok);
 assert.equal(p.layers.length,1);
});
test('insufficient data keeps the old draft without extending its deadline',async()=>{
 const p=await preview();p.env.now=()=>26000;
 assert.equal((await p.ask('try 200 candles')).ok,false);
 assert.match((await p.ask('review zone preview')).text,/20 candles.*5 seconds left/);
 assert.equal(p.layers.length,0);
});
test('explicit standalone edit works and precise approval is one use',async()=>{
 const p=await preview();
 assert.match((await p.ask('change zone preview to supply only')).text,/supply 12 to 15.5/);
 const q='approve supply 12 to 15.5 on panel 2';
 assert.ok((await p.ask(q)).ok);assert.equal((await p.ask(q)).ok,false);
 assert.equal(p.layers.length,1);
});

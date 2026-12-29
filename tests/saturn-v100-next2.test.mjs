import {test} from 'node:test';
import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
const tasks=createRequire(import.meta.url)('../assets/pet-tasks.js');
const command='draw 2 support levels and 2 resistance levels over 20 bars';
async function page(repeat=false,approve=true){
 const bars=Array.from({length:21},(_,i)=>({time:1700000000+i*60,open:100,close:100,low:99,high:101,
   ...({3:{low:94},6:{high:106},9:{low:96},12:{high:104},20:{high:120,low:80,close:100}})[i]}));
 const layers=[],state={market:'xau',frame:'1h',ready:true,activeChart:2,layout:2};
 const cx={market:()=>state.market,interval:()=>state.frame,TZ:0,replay:()=>false,bars:()=>bars,
   series:{attachPrimitive:l=>layers.push(l),detachPrimitive:l=>layers.splice(layers.indexOf(l),1)}};
 const env={drawingChart:()=>cx,chartState:()=>state,now:()=>1000};
 const plan=q=>tasks.planContext(q,env)||tasks.plan(q);
 const ask=q=>tasks.run(plan(q),env);
 const ok=async q=>{const r=await ask(q);assert.ok(r.ok,q+' - '+r.text);return r.text;};
 if(repeat)bars[15].low=96; if(approve){await ok(command);await ok('approve drawing');}
 return {bars,layers,state,env,plan,ok};
}
const line='draw a trendline through marked support 2 and resistance 1';
import {talk35} from './helpers/talk.mjs';
async function session(t,{trend=false,repeat=false}={}){
 const a=await page(repeat);
 if(trend){await a.ok(line);await a.ok('approve drawing');}
 let now=1000;a.env.now=()=>now;
 const p=await talk35(false,{setup(w){w.Date=class extends Date{static now(){return now;}};},
  chartState:()=>a.state,speechChart:()=>a.state,receipt:async(q,guard)=>{
   assert.ok(!guard||guard());const plan=a.plan(q);
   return plan?tasks.run(plan,a.env):{ok:false,text:'No route.'};
  }});
 t.after(()=>p.live.dispose());
 return {...a,...p,expire:()=>now+=30000};
}
const source='Preview fib a nachi from marked support two to resistance one';
const fromLine='Could you show me a Fibonacci retracement on my most recent approved two anchor trent line?';
const canonical='preview fib from support 2 to resistance 1';
test('compact preview reads source, prices, direction, panel, midpoint and deadline',async t=>{
 const p=await session(t);
 const text=await p.voice(source);
 assert.match(text,/panel 2.*support 2.*resistance 1.*rising.*low 94.*17 bars ago.*high 104.*8 bars ago.*50 percent at 99.*30 seconds/i);
 assert.doesNotMatch(text,/confirm fib/i);assert.deepEqual(p.asked,[canonical]);assert.equal(p.layers.length,1);
});
test('preserve order even when the second pivot is older',async t=>{
 const p=await session(t);assert.match(await p.voice('Draw fib between resistance one and support two'),/falling.*104.*94/i);
 assert.equal(p.layers.length,1);
});
test('select the first occurrence of a repeated price',async t=>{
 const p=await session(t,{repeat:true});
 assert.match(await p.voice('Preview Fibonacci from the earliest pivot of support one to resistance two'),/first support 1.*11 bars ago/i);
});
test('repair a rank in the same sentence',async t=>{
 const p=await session(t);await p.voice('preview fib from support one, sorry two to resistance one');
 assert.deepEqual(p.asked,[canonical]);
});
test('change another pivot while resolving an uncertain rank',async t=>{
 const p=await session(t);
 assert.match(await p.voice('preview fib from support one to resistance won'),/which marked resistance number/i);
 assert.match(await p.voice('replace the first pivot with support two'),/support 2.*missing number/i);
 assert.equal(p.asked.length,0);
 await p.voice('one');assert.deepEqual(p.asked,[canonical]);
});
test('an uncertain side cannot become a trendline',async t=>{
 const p=await session(t);
 assert.match(await p.voice('preview fib from sup port two to resistance one'),/support or resistance/i);
 await p.voice('support');assert.deepEqual(p.asked,[canonical]);
});
test('approved two-anchor source survives accent variation',async t=>{
 const p=await session(t,{trend:true});
 assert.match(await p.voice(fromLine),/approved two-anchor trendline.*94.*104/i);
 assert.equal(p.layers.length,2);
 assert.match(await p.voice('read back the fib endpoints'),/low 94.*high 104/i);
});
test('reverse and undo then redo a sourced preview',async t=>{
 const p=await session(t,{trend:true});await p.voice(fromLine);
 assert.match(await p.voice('no, flip the Fibonacci direction'),/falling/i);
 assert.match(await p.voice('undo the last fib change'),/rising/i);
 const redo=await p.voice('redo my fib reversal');assert.match(redo,/falling.*104.*94/i);assert.doesNotMatch(redo,/confirm fib/i);
 assert.match(await p.voice('confirm fib retracement from 94 to 104 on panel 2'),/did not match.*nothing drawn/i);assert.equal(p.layers.length,2);
 await p.voice('confirm fib retracement from 104 to 94 on panel 2');assert.equal(p.layers.length,3);
});
test('cancel a sourced preview without detaching either source',async t=>{
 const p=await session(t,{trend:true});const before=p.layers.slice();await p.voice(fromLine);
 assert.match(await p.voice('discard just the Fibonacci preview'),/cancelled/i);
 await p.voice('approve drawing');assert.deepEqual(p.layers,before);
});
test('cancel the pending pivot question locally',async t=>{
 const p=await session(t);await p.voice('preview fib from support two to resistance won');
 assert.match(await p.voice('cancel the Fibonacci question'),/cancelled/i);
 assert.deepEqual(p.asked,[]);assert.equal(p.layers.length,1);
});
for(const q of ['preview fib from support one to support two and resistance one','preview fib from support two to resistance one then approve drawing','preview fib from first support one to latest support one','preview fib on the first approved trendline']){
 test('reject '+q,async t=>{
  const p=await session(t);await p.voice(q);assert.deepEqual(p.asked,[]);assert.equal(p.layers.length,1);
 });
}
for(const mode of ['expiry','panel','approval'])test('clarification blocks '+mode,async t=>{
 const p=await session(t);await p.voice('show fib from support two to resistance won');
 if(mode==='expiry')p.expire();if(mode==='panel')p.state.activeChart++;
 await p.voice(mode==='approval'?'approve drawing':'one');assert.deepEqual(p.asked,[]);assert.equal(p.layers.length,1);
});
test('bundled cancellation does not cancel or approve a preview',async t=>{
 const p=await session(t);await p.voice(source);
 assert.match(await p.voice('cancel the fib preview and approve drawing'),/separately/i);
 assert.deepEqual(p.asked,[canonical]);assert.match(await p.ok('review fib anchors'),/from 94 to 104/);
 assert.equal(p.layers.length,1);
});
test('a source replacement cannot overwrite an active preview',async t=>{
 const p=await session(t,{trend:true});await p.voice(fromLine);
 assert.match(await p.voice('preview fib from resistance two to support one'),/finish or cancel/i);
 assert.match(await p.ok('review fib anchors'),/from 94 to 104/);
 assert.equal(p.layers.length,2);
});
test('no approved trendline means no substitute',async t=>{
 const p=await session(t);
 assert.match(await p.voice(fromLine),/choose an approved/i);assert.equal(p.layers.length,1);
});

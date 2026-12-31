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
 const ok=async q=>{const r=await ask(q);assert.ok(r.ok,q+' ? '+r.text);return r.text;};
 if(repeat)bars[15].low=96; if(approve){await ok(command);await ok('approve drawing');}
 return {bars,layers,state,env,plan};
}
import {talk35} from './helpers/talk.mjs';
async function session(t,repeat=false,approve=true){
 const a=await page(repeat,approve);
 let now=1000;
 a.env.now=()=>now;
 const p=await talk35(false,{setup(w){w.Date=class extends Date{static now(){return now;}};},
  speechChart:()=>a.state,chartState:()=>a.state,zonePreview:()=>tasks.zonePreviewToken(a.env),receipt:async(q,guard)=>{
   assert.ok(!guard||guard());const plan=a.plan(q);return plan?tasks.run(plan,a.env):{ok:false,text:'Unrecognized.'};
  }});
 t.after(()=>p.live.dispose());
 return {...a,...p,expire:()=>now+=30000};
}
const line='Could you preview a trent line from marked support two to resistance one?';
const canonical='connect support 2 to resistance 1';
test('preview from spoken sides and ranks, approval stays separate',async t=>{
 const p=await session(t);
 assert.match(await p.voice(line),/preview only.*support 2.*94.*resistance 1.*104/i);
 assert.equal(p.layers.length,1);assert.deepEqual(p.asked,[canonical]);
 await p.voice('approve drawing');assert.equal(p.layers.length,2);
});
test('oldest and most recent occurrences at the same price',async t=>{
 const p=await session(t,true);
 assert.match(await p.voice('Join the earliest touch of support one to the most recent pivot of support one'),/first of 2.*latest of 2/i);
 assert.equal(p.layers.length,1);
});
test('multi pivot preview stays sorted by completed candle',async t=>{
 const p=await session(t);
 assert.match(await p.voice('Sketch a trend lyne through resistance one, support two, resistance two and support one'),/support 2.*resistance 2.*support 1.*resistance 1/i);
 assert.equal(p.layers.length,1);
});
test('inline rank correction',async t=>{
 const p=await session(t);
 await p.voice('Connect support one, sorry two to resistance one');assert.deepEqual(p.asked,[canonical]);
});
test('inline side correction',async t=>{
 const p=await session(t);
 await p.voice('Link support two and support one, no I meant resistance one');assert.deepEqual(p.asked,[canonical]);
});
test('fill a missing rank without changing the other pivot',async t=>{
 const p=await session(t);
 assert.match(await p.voice('connect support to resistance one'),/which marked support number/i);
 assert.match(await p.voice('what did you hear?'),/resistance 1/i);
 assert.deepEqual(p.asked,[]);
 await p.voice('two');assert.deepEqual(p.asked,[canonical]);
});
test('clarify each side in turn',async t=>{
 const p=await session(t);
 assert.match(await p.voice('connect sup port two and resist ants one'),/support or resistance/i);
 assert.match(await p.voice('support'),/point 2.*support or resistance/i);
 assert.deepEqual(p.asked,[]);
 await p.voice('I meant resistance');assert.deepEqual(p.asked,[canonical]);
});
test('ambiguous homophone needs an explicit number',async t=>{
 const p=await session(t);
 assert.match(await p.voice('connect support two to resistance won'),/which marked resistance number/i);
 await p.voice('one');assert.deepEqual(p.asked,[canonical]);
});
test('revise second anchor by ordinal then revise first by number',async t=>{
 const p=await session(t);await p.voice(line);
 assert.match(await p.voice('Move the second anchor onto support one'),/low 11 bars ago at 96/i);
 await p.voice('Change pivot one to resistance two');
 assert.deepEqual(p.asked.slice(1),['replace point 2 with support 1','replace point 1 with resistance 2']);
 assert.equal(p.layers.length,1);
});
test('revise occurrence in repeated level',async t=>{
 const p=await session(t,true);await p.voice('connect support two to support one');
 assert.match(await p.voice('Replace point two with the earliest pivot of support one'),/first of 2/i);
 assert.equal(p.layers.length,1);
});
for(const op of ['approval','panel','expiry','cancel'])test('do not complete clarification after '+op,async t=>{
 const p=await session(t);await p.voice('connect support to resistance one');
 if(op==='panel')p.state.activeChart=1;if(op==='expiry')p.expire();
 await p.voice(op==='approval'?'approve drawing':op==='cancel'?'cancel':'two');
 assert.deepEqual(p.asked,[]);assert.equal(p.layers.length,1);
});
for(const q of ['connect support one to support one','connect support two and resistance one then approve drawing','move point for to support one','connect support 1.5 to resistance two'])
 test('reject '+q,async t=>{
 const p=await session(t);await p.voice(q);assert.deepEqual(p.asked,[]);assert.equal(p.layers.length,1);
});
test('only the current exact audit matches after a pivot change',async t=>{
 const p=await session(t);await p.voice(line);
 const preview=await p.voice('replace the second point with support one');
 assert.match(preview,/panel 2.*support 2.*support 1.*approval on screen.*30 seconds/i);
 assert.doesNotMatch(preview,/confirm line on panel/i);
 await p.voice('confirm line on panel 2 low 17 at 94, high 8 at 104');
 assert.equal(p.layers.length,1);
 await p.voice('confirm line on panel 2 low 17 at 94, low 11 at 96');
 assert.equal(p.layers.length,2);
});
test('clarification of a replacement never approves it',async t=>{
 const p=await session(t);await p.voice(line);
 await p.voice('replace the second point with some port one');
 assert.deepEqual(p.asked,[canonical]);await p.voice('support');
 assert.deepEqual(p.asked,[canonical,'replace point 2 with support 1']);
 assert.equal(p.layers.length,1);
});
test('unapproved source levels are rejected by the drawing engine',async t=>{
 const p=await session(t,false,false);
 assert.match(await p.voice(line),/approve numbered support/i);assert.equal(p.layers.length,0);
});
test('a changed pivot neighbour blocks final approval',async t=>{
 const p=await session(t);await p.voice(line);p.bars[2].low=93;
 await p.voice('approve drawing');assert.equal(p.layers.length,1);
});
test('a mistaken rank remains reversible before approval',async t=>{
 const p=await session(t);await p.voice(line);
 await p.voice('replace point two with support one');
 assert.match(await p.voice('undo pivot edit'),/resistance 1.*104/i);
 assert.match(await p.voice('redo pivot edit'),/support 1.*96/i);
 assert.equal(p.layers.length,1);
});
test('a new uncertain number never inherits a prior number',async t=>{
 const p=await session(t);
 await p.voice('connect sup port one to resistance one');
 assert.match(await p.voice('support too'),/which marked support number/i);
 assert.deepEqual(p.asked,[]);
 await p.voice('two');assert.deepEqual(p.asked,[canonical]);
});

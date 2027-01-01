import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {runInNewContext} from 'node:vm';
import {talk35} from './helpers/talk.mjs';
const engine=readFileSync(new URL('../assets/pet-tasks.js',import.meta.url),'utf8').includes('function agreementZoneTurn(')?'../assets/pet-tasks.js':'../../saturn81-3/assets/pet-tasks.js';
const {default:tasks}=await import(engine);

const src=readFileSync(new URL('../assets/global-companion.js',import.meta.url),'utf8');
const routeStart=src.indexOf('  const routeStatus=single==='),routeEnd=src.indexOf('  const spokenLead=',routeStart);
assert.ok(routeStart>=0&&routeEnd>routeStart,'Missing routing decision');
const route=src.slice(routeStart,routeEnd);
const handoff=runInNewContext('(steps,done,reply=done.text,before="")=>{const single=!before&&steps.length===1?steps[0].do:null;'+route+'return routeStatus;}',{window:{AureumPetTasks:tasks}});
function page(prices=[100,100,100,110,110,110,90,90,90,110,110,110,90,90,90,110,110]){
 const bars=[...prices,999].map((close,i)=>({time:1700000000+i*60,open:close,close,low:close-1,high:close+1}));
 const layers=[],state={market:'xau',frame:'1m',ready:true,activeChart:2,layout:2};
 const cx={market:()=>state.market,interval:()=>state.frame,TZ:0,replay:()=>false,bars:()=>bars,
 chart:{timeScale:()=>({timeToCoordinate:t=>(t-bars[0].time)/60})},
 series:{priceToCoordinate:p=>200-p,attachPrimitive:l=>layers.push(l),detachPrimitive:l=>layers.splice(layers.indexOf(l),1)}};
 const env={drawingChart:()=>cx,chartState:()=>state,now:()=>1000};
 return {bars,layers,state,cx,env};
}
async function session(t,host=handoff){
 const p=page(),heard=[],routes=[];
 let now=1000,freeze=false,late;
 const s=await talk35(false,{speechChart:()=>p.state,chartState:()=>p.state,frameSize:320,
 setup(w){w.Date=class extends Date{static now(){return now;}};},
 receipt:async q=>{
  now+=80;const plan=tasks.setupReviewTurn(q,p.env)||tasks.planContext(q,p.env)||tasks.plan(q);
  const kind=plan?.[0]?.kind;routes.push(kind);
  return plan?.length===1&&['jointStudy','approve'].includes(kind)?await tasks.run(plan,p.env).then(r=>host(plan,r)??{text:r.text}):{ok:false,text:'Wrong route.'};
 },player:{quiet(){},aloud(text,done){now+=40;heard.push(text);if(freeze){late=done;freeze=false;}else done(true);return true;}}});
 t.after(()=>{s.live.dispose();for(const k of routes)assert.ok(['jointStudy','approve'].includes(k),k);});
 return {...p,...s,heard,routes,clock:()=>now,late:()=>late(true),expire(){now+=30000;},async say(q,hold=false){
  heard.length=0;freeze=hold;await s.voice(q);return heard.join(' ');
 }};
}
const request='find the last agreement then propose a matching supply or demand zone and watch it for returns',approve='approve drawing',plain='find last agreement and mark the matching zone';
async function studies(t){
 const p=await session(t);
 for(const [i,n] of [[5,109.5],[8,90.5],[11,109.75],[14,90.75]])p.bars[i].open=n;
 p.ask=async q=>tasks.run(tasks.planContext(q,p.env)||tasks.plan(q),p.env);
 for(const q of ['plot EMA 3 plus minus 0.6 ATR 3',approve,'plot EMA 2 minus EMA 3',approve])assert.ok((await p.ask(q)).ok);
 return p;
}
const watches=async p=>(await p.ask('list marker zone watches')).text;
async function preview(t,hold=false){
 const p=await studies(t);
 assert.match(await p.say(request,hold),/Agreement 1 of 4.*22:28:20 UTC.*demand 89 to 90.75.*strictly below 89.*Watch for retests/);
 assert.equal(p.layers.length,2);return p;
}
test('real host single preview without live rule',async t=>{
 const p=await preview(t);assert.deepEqual(p.routes,['jointStudy']);assert.match(await watches(p),/No marker/);
});
test('why separates aligned event from originating candle and study settings',async t=>{
 const p=await preview(t);
 assert.match(await p.say('why that agreement?'),/Spread -1.509.*2.459.*up cross and upper break.*110 beyond 107.68/);
 assert.match(await p.say('why that zone'),/opposing down.*22:27:20 UTC.*open 90.75/);
 assert.match(await p.say('which studies'),/EMA 3.*Wilder ATR 3.*EMA 2 minus EMA 3/);
 await p.say(approve);assert.equal(p.layers.length,2);
});
test('spoken second most recent inside supply pool',async t=>{
 const p=await studies(t);assert.match(await p.say('find the second most recent agreement, preview a some ply zone'),/2 of 2.*22:19:20 UTC.*supply 109.5/);
});
test('explicit newest-first number',async t=>{
 const p=await studies(t);assert.match(await p.say('find number three joint agreement and preview its matching zone'),/3 of 4.*22:22:20/);
});
test('correct side preserves watch and changes edge',async t=>{
 const p=await preview(t);assert.match(await p.say('no I meant bearish instead'),/1 of 2.*supply 109.75 to 111.*above 111.*retests/);
});
test('previous within side, boundary failure, recovery and next',async t=>{
 const p=await preview(t);await p.say('switch to demand');assert.match(await p.say('previous one'),/2 of 2.*22:22:20/);
 await p.say('previous one');assert.match(await p.say('read it back'),/2 of 2.*22:22:20/);
 assert.match(await p.say('next agreement'),/1 of 2.*22:28:20/);
});
test('draft filter changes do not activate watches',async t=>{
 const p=await preview(t);assert.match(await p.say('remove the watch'),/No watch planned/);
 assert.match(await p.say('add a watch for invalidations'),/Watch for invalidations/);
 assert.match(await watches(p),/No marker/);
});
test('two approvals with independent effects',async t=>{
 const p=await preview(t);await p.say('confirm watch');assert.equal(p.asked.length,1);
 await p.say('review plan');assert.match(await p.say(approve),/Zone added.*off/);assert.equal(p.layers.length,3);assert.match(await watches(p),/No marker/);
 await p.say('confirm watch');assert.match(await watches(p),/watching.*retests/);
});
test('skip retains drawing',async t=>{
 const p=await preview(t);await p.say(approve);assert.match(await p.say('skip watch'),/Drawing retained/);
 assert.equal(p.layers.length,3);assert.match(await watches(p),/No marker/);
});
test('plain drawing has no proposed watch',async t=>{
 const p=await studies(t);assert.match(await p.say(plain),/No watch planned/);
 assert.match(await p.say(approve),/No watch started/);assert.match(await watches(p),/No marker/);
});
test('cancel draft leaves studies',async t=>{
 const p=await preview(t);assert.match(await p.say('cancel plan'),/cancelled/);assert.equal(p.layers.length,2);
});
test('late interrupted plan requires fresh verified review',async t=>{
 const p=await preview(t,true);await p.say('stop');p.late();await p.say(approve);assert.equal(p.layers.length,2);
 await p.say('show plan');await p.say(approve);assert.equal(p.layers.length,3);
});
test('interrupted offer cannot start until repeated',async t=>{
 const p=await preview(t);await p.say(approve,true);await p.say('stop');p.late();await p.say('confirm watch');assert.match(await watches(p),/No marker/);
 await p.say('repeat watch');await p.say('confirm watch');assert.match(await watches(p),/watching/);
});
test('contradictory and compound plans never dispatch',async t=>{
 const p=await studies(t);for(const q of ['find last up agreement then propose a supply zone',plain+' and approve drawing',plain+' then buy',request+'?'])await p.say(q);
 assert.equal(p.asked.length,0);
});
test('mixed approvals and questions stay blocked',async t=>{
 const p=await preview(t);await p.say('approve drawing and confirm watch');await p.say('approve drawing?');assert.equal(p.layers.length,2);
 await p.say('review plan');await p.say(approve);await p.say('confirm watch?');await p.say('yes');assert.match(await watches(p),/No marker/);
});
test('panel and age guard drawing, changed candles guard watch',async t=>{
 for(const change of [p=>p.expire(),p=>p.state.activeChart=1]){
  const p=await preview(t);change(p);await p.say(approve);assert.equal(p.layers.length,2);
 }
 const p=await preview(t);await p.say(approve);p.bars[8].high++;await p.say('confirm watch');assert.match(await watches(p),/No marker/);
});
test('historical invalidation survives replay and cannot be watched',async t=>{
 const p=await studies(t),b=p.bars.at(-1),q='find last up agreement and preview a demand zone';
 Object.assign(b,{open:88,close:88,high:89,low:87});p.bars.push({...b,time:b.time+60,close:999,high:999});
 assert.match(await p.say(q+' and watch it'),/Already invalidated/);
 assert.match(await p.say(q),/Invalidated at/);
 assert.match(await p.say('read it back'),/Invalidated at/);
 assert.match(await watches(p),/No marker/);
});

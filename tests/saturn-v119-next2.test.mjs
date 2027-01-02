import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {runInNewContext} from 'node:vm';
import {talk35} from './helpers/talk.mjs';
import tasks from '../assets/pet-tasks.js';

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
const start='compare A T R band brakes with E M A crossovers';
async function ready(t,approved=true){
 const p=await session(t);
 for(const q of ['plot EMA 3 plus minus 0.6 ATR 3','approve drawing','plot EMA 2 minus EMA 3',...(approved?['approve drawing']:[])]){
  const r=await tasks.run(tasks.planContext(q,p.env)||tasks.plan(q),p.env);assert.ok(r.ok,r.text);
 }
 return p;
}
const lag='cross then break within four bars',approve='approve drawing';
async function selected(t,ordered=false){
 const p=await ready(t);await p.say(ordered?lag:start);await p.say('first match');return p;
}
test('starting and ending close without full recap',async t=>{
 const p=await selected(t,true);assert.equal(await p.say('what was the starting close?'),'Starting close 90.');
 assert.equal(await p.say('and the ending close'),'Ending close 110.');
});
test('signed and percentage change in both directions',async t=>{
 const p=await selected(t,true);assert.equal(await p.say('net move'),'Net change 20.');
 assert.equal(await p.say('percentage change'),'Change 22.222222222%.');
 await p.say('next match');assert.equal(await p.say('net move'),'Net change -20.');
});
test('time and count exclude the endpoint bars',async t=>{
 const p=await selected(t,true);assert.match(await p.say('endpoint times'),/22:19:20 UTC through .*22:22:20 UTC/);
 assert.equal(await p.say('elapsed time'),'180 seconds.');
 assert.equal(await p.say('how many in between'),'2 intervening candles.');
});
test('relative navigation never wraps into endpoint candles',async t=>{
 const p=await selected(t,true);await p.say('first middle bar');
 assert.match(await p.say('next candle'),/bar 2 .*22:21:20/);
 assert.match(await p.say('next bar'),/1 to 2/);
 assert.equal(await p.say('its close'),'Bar 2, close 90.');
 assert.match(await p.say('previous candle'),/bar 1 .*22:20:20/);
});
test('jump directly to last internal bar and repeat',async t=>{
 const p=await selected(t,true);assert.match(await p.say('last intervening candle'),/bar 2 .*22:21:20/);
 assert.match(await p.say('repeat bar'),/bar 2 .*22:21:20/);
});
test('short facets also follow existing numbered inspection',async t=>{
 const p=await selected(t,true);await p.say('inspect middle candle two');
 assert.equal(await p.say('high'),'Bar 2, high 91.');assert.equal(await p.say('and low'),'Bar 2, low 89.');
 assert.equal(await p.say('its range'),'Bar 2, low 89, high 91.');
 assert.match(await p.say('time'),/22:21:20 UTC/);
});
test('correct just the bar and ask for study values',async t=>{
 const p=await selected(t,true);await p.say('bar two');await p.say('no I meant candle one');
 assert.equal(await p.say('spread'),'Bar 1, spread -2.5064300412.');
 assert.equal(await p.say('bands'),'Bar 1, bands 90.598611111 to 98.776388889.');
});
test('tied interior extreme and full range use different scopes',async t=>{
 const p=await selected(t,true);assert.match(await p.say('inner high'),/91 .*first of 2 ties/);
 assert.match(await p.say('full high'),/111 at .*22:22:20/);
 assert.equal(await p.say('inner range'),'Between endpoints range 2.');
 assert.equal(await p.say('full range'),'Full span range 22.');
});
test('independent endpoint studies keep selected middle bar',async t=>{
 const p=await selected(t,true);await p.say('bar one');
 assert.equal(await p.say('spread change'),'MA spread -2.8317901235 to 2.4037994399.');
 assert.match(await p.say('ATR change'),/^ATR \S+ to \S+\.$/);
 assert.match(await p.say('width change'),/^Band width \S+ to \S+\.$/);
 assert.equal(await p.say('close'),'Bar 1, close 90.');
});
test('new event drops prior bar focus',async t=>{
 const p=await selected(t,true);await p.say('bar one');await p.say('next match');
 assert.match(await p.say('high'),/Choose a middle candle/);
});
test('completed preview remains approvable through narrow questions',async t=>{
 const p=await selected(t,true);await p.say('preview span');await p.say('bar one');await p.say('its bands');await p.say('end price');
 assert.equal(p.layers.length,2);await p.say(approve);assert.equal(p.layers.length,3);
});
test('ambiguity disarms but preserves draft and bar',async t=>{
 const p=await selected(t,true);await p.say('preview span');await p.say('bar one');
 assert.match(await p.say('bar one or two'),/single intervening/);assert.equal(await p.say('its close'),'Bar 1, close 90.');
 await p.say(approve);assert.equal(p.layers.length,2);await p.say('review annotation');await p.say(approve);assert.equal(p.layers.length,3);
});
test('interrupt preview for endpoint does not inherit approval',async t=>{
 const p=await selected(t,true);await p.say('preview span',true);assert.equal(await p.say('wait end price'),'Ending close 110.');
 p.late();await p.say(approve);assert.equal(p.layers.length,2);
});
test('expired bar and modified candle cannot be recalled',async t=>{
 for(const change of [p=>p.expire(),p=>p.bars[4].high++]){
  const p=await selected(t,true);await p.say('preview span');await p.say('bar one');change(p);
  assert.doesNotMatch(await p.say('high'),/Bar 1, high 91/);await p.say(approve);assert.equal(p.layers.length,2);
 }
});
test('unresolved origin has no guessed middle candle',async t=>{
 const p=await selected(t,true);await p.say('latest unresolved');
 assert.match(await p.say('first middle candle'),/completed delayed match/);
});

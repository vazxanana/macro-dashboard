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
  if(q.includes("gardening"))return {text:"Plants need light."};now+=80;const plan=tasks.setupReviewTurn(q,p.env)||tasks.planContext(q,p.env)||tasks.plan(q);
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
 const p=await session(t);p.bars[5].open=109.5;p.bars[8].open=90.5;
 for(const q of ['plot EMA 3 plus minus 0.6 ATR 3','approve drawing','plot EMA 2 minus EMA 3',...(approved?['approve drawing']:[])]){
  const r=await tasks.run(tasks.planContext(q,p.env)||tasks.plan(q),p.env);assert.ok(r.ok,r.text);
 }
 return p;
}
const lag='cross then break within four bars',approve='approve drawing';
const make='create a live joint indicator for agreements';
async function draft(t,hold=false){
 const p=await ready(t);
 assert.match(await p.say(make,hold),/Panel 2.*Joint indicator preview.*agreements.*15 completed readings.*4 matches, 4 close markers/);
 assert.equal(p.layers.length,2);return p;
}
async function installed(t){
 const p=await draft(t);assert.match(await p.say(approve),/indicator added/);assert.equal(p.layers.length,3);return p;
}
const zone='preview demand from that joint marker',level='draw resistance from that marker for four bars';
async function picked(t,direction='up'){
 const p=await installed(t);await p.say('first '+direction+' joint marker');return p;
}
test('demand preview and explicit approval through page',async t=>{
 const p=await picked(t);assert.match(await p.say(zone),/89 to 90.5.*22:22:20 UTC.*strictly below 89/);
 assert.equal(p.layers.length,3);assert.match(await p.say(approve),/zone added/);assert.equal(p.layers.length,4);
});
test('supply homophone and invalidation',async t=>{
 const p=await picked(t,'down');assert.match(await p.say('mark some ply on this marker'),/supply zone 109.5 to 111.*strictly above 111/);
 assert.match(await p.say('what invalidates it?'),/completed close strictly above 111/);
});
test('wrong side cannot activate, explicit automatic side follows selected marker',async t=>{
 const p=await picked(t);assert.match(await p.say('mark supply from that marker'),/requires a down marker/i);
 assert.match(await p.say('mark supply or demand at this marker'),/demand zone/);assert.equal(p.layers.length,3);
});
test('opposing candle and displacement are separate answers',async t=>{
 const p=await picked(t);await p.say(zone);
 assert.match(await p.say('why that candle'),/opposing down.*22:21:20 UTC.*open 90.5/);
 assert.match(await p.say('why that marker'),/first close 110 above 91 by 19/);
});
test('approved history distinguishes separate visits and contact candles',async t=>{
 const p=await picked(t);await p.say(zone);await p.say(approve);
 assert.match(await p.say('how many visits'),/Visits 1, contact candles 3.*without closing through 0/);
 assert.match(await p.say('did price return'),/First return .*22:25:20 UTC, close 90/);
});
test('freshness cannot be inferred after last marker with no closed data',async t=>{
 const p=await session(t);p.bars.splice(-2,1);p.bars[14].open=90.5;
 for(const q of ['plot EMA 3 plus minus 0.6 ATR 3',approve,'plot EMA 2 minus EMA 3',approve,'create joint indicator for agreements',approve])assert.ok((await tasks.run(tasks.planContext(q,p.env)||tasks.plan(q),p.env)).ok);
 await p.say('latest up joint marker');assert.match(await p.say(zone),/No completed bars after/);
 assert.match(await p.say('is it fresh'),/Freshness is unknown/);
});
test('full candle and zone undo preserve invalidation',async t=>{
 const p=await picked(t);await p.say(zone);
 assert.match(await p.say('use full candle'),/89 to 91.*below 89/);
 assert.match(await p.say('undo that'),/89 to 90.5.*below 89/);
});
test('resistance anchored to selected candle and support correction',async t=>{
 const p=await picked(t);assert.match(await p.say(level),/resistance box.*22:22:20 to .*22:25:20 UTC, 4 candles.*110 to 111/);
 assert.match(await p.say('no I meant support'),/support box.*109 to 110/);
 assert.match(await p.say('why there'),/Open 110, high 111, low 109/);
});
test('level line conversion and return to box',async t=>{
 const p=await picked(t);await p.say(level);
 assert.match(await p.say('make it a line'),/resistance line.*Endpoint highs 111 to 91/);
 assert.match(await p.say('switch to box'),/resistance box/);
});
test('change selection inside fixed interval',async t=>{
 const p=await picked(t);await p.say(level);
 assert.match(await p.say('last candle'),/90 to 91 from last candle/);
 assert.match(await p.say('extreme candle'),/highest high/);
});
test('length edits and latest endpoint',async t=>{
 const p=await picked(t);await p.say(level);assert.match(await p.say('extend by two candles'),/6 candles/);
 assert.match(await p.say('shorten it by one bar'),/5 candles/);
 assert.match(await p.say('extend to latest close'),/8 candles/);
});
test('cancel preserves source',async t=>{
 const p=await picked(t);await p.say(zone);assert.match(await p.say('cancel preview'),/cancelled/);
 assert.match(await p.say(level),/resistance box/);assert.equal(p.layers.length,3);
});
test('late callback after interrupted explanation needs replay',async t=>{
 const p=await picked(t);await p.say(zone,true);await p.say('invalidation edge');p.late();
 await p.say(approve);assert.equal(p.layers.length,3);await p.say('read it back');await p.say(approve);assert.equal(p.layers.length,4);
});
test('compound instructions and approval questions disarm',async t=>{
 const p=await picked(t);const n=p.asked.length;
 for(const q of ['draw support from that marker for two or four bars','draw support from that marker and approve drawing','mark supply from that marker?'])await p.say(q);
 assert.equal(p.asked.length,n);await p.say(level);await p.say('approve drawing?');await p.say(approve);assert.equal(p.layers.length,3);
});
test('expiry, panel and candle mutations guard approval',async t=>{
 for(const change of [p=>p.expire(),p=>p.state.activeChart=1,p=>p.bars[8].low--]){
  const p=await picked(t);await p.say(zone);change(p);await p.say(approve);assert.equal(p.layers.length,3);
 }
});
test('later completed invalidation replaces initial history',async t=>{
 const p=await picked(t);await p.say(zone);await p.say(approve);
 const b=p.bars.at(-1);Object.assign(b,{open:90,high:91,low:87,close:88});p.bars.push({...b,time:b.time+60});
 assert.match(await p.say('return history'),/Invalidated at .*close 88 beyond 89.*Later bars excluded/);
});

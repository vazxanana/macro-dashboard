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
test('panel and both exact event prices precede separate activation',async t=>{
 const p=await selected(t);assert.match(await p.say('mark agreement'),/Panel 2 annotation preview.*MA down.*96.543209877.*ATR lower.*90/);
 assert.equal(p.layers.length,2);assert.match(await p.say(approve),/annotation added/);assert.equal(p.layers.length,3);
});
test('narrow to one component then restore both',async t=>{
 const p=await selected(t);await p.say('mark both events');
 assert.doesNotMatch(await p.say('no I meant cross only'),/ATR/);
 assert.doesNotMatch(await p.say('break only'),/MA down/);
 assert.match(await p.say('both events'),/MA down.*ATR lower/);
});
test('reentry can join the event or stand alone',async t=>{
 const p=await selected(t);await p.say('mark agreement');
 assert.match(await p.say('include return'),/ATR lower.*Reentry.*22:21:20/);
 const single=await p.say('return only');assert.match(single,/Reentry/);assert.doesNotMatch(single,/ATR lower/);
});
test('ordered endpoints read back distinct timestamps',async t=>{
 const p=await selected(t,true);assert.match(await p.say('mark ordered pair'),/MA down.*22:19:20.*ATR upper.*22:22:20/);
 assert.doesNotMatch(await p.say('start only'),/ATR upper/);assert.doesNotMatch(await p.say('end only'),/MA down/);
});
test('net movement and path distance',async t=>{
 const p=await selected(t,true);
 assert.match(await p.say('how far did price move'),/Close 90 to 110, change 20 .*180 seconds/);
 assert.match(await p.say('close path'),/absolute close changes 20.*up 1, down 0, unchanged 2/);
 assert.match(await p.say('biggest move'),/Largest absolute close change 20/);assert.equal(p.layers.length,2);
});
test('inclusive versus intervening extremes',async t=>{
 const p=await selected(t,true);assert.match(await p.say('intervening extremes'),/endpoints excluded.*high 91.*low 89.*order unknown/);
 assert.match(await p.say('full span range'),/Including endpoints.*high 111.*low 89/);
});
test('numbered intermediate candle and indicator changes',async t=>{
 const p=await selected(t,true);assert.match(await p.say('inspect middle candle two'),/Intervening bar 2.*22:21:20.*spread.*bands/);
 assert.match(await p.say('how did the studies change'),/MA spread.*ATR.*Band width/);
});
test('span box and path revised without drawing',async t=>{
 const p=await selected(t,true);assert.match(await p.say('preview match span'),/Full wick box 89 to 111.*Path through 4/);
 assert.doesNotMatch(await p.say('just path only'),/wick box/);assert.doesNotMatch(await p.say('box only'),/Path through/);
 assert.match(await p.say('box and path'),/wick box.*Path through/);assert.equal(p.layers.length,2);
});
test('add and remove first internal extremes before approval',async t=>{
 const p=await selected(t,true);await p.say('preview span');assert.match(await p.say('add intervening extremes'),/First intervening high 91.*low 89/);
 assert.doesNotMatch(await p.say('remove extremes'),/intervening high/);await p.say(approve);assert.equal(p.layers.length,3);
});
test('cancel draft preserves both studies and selected event',async t=>{
 const p=await selected(t);await p.say('mark agreement');assert.match(await p.say('cancel annotation'),/cancelled/);
 assert.equal(p.layers.length,2);assert.match(await p.say('mark cross only'),/MA down/);
});
test('late completion after stop requires full readback',async t=>{
 const p=await selected(t,true);await p.say('preview span',true);await p.say('stop');p.late();await p.say(approve);
 assert.equal(p.layers.length,2);assert.match(await p.say('review annotation'),/wick box/);await p.say(approve);assert.equal(p.layers.length,3);
});
test('interrupted correction supersedes earlier readback',async t=>{
 const p=await selected(t);await p.say('mark agreement',true);
 assert.match(await p.say('wait I meant break only'),/ATR lower/);p.late();assert.doesNotMatch(await p.say('read it back'),/MA down/);
});
test('read-only question during draft disarms until replay',async t=>{
 const p=await selected(t,true);await p.say('preview span');await p.say('full span range');await p.say(approve);assert.equal(p.layers.length,2);
 await p.say('review preview');await p.say(approve);assert.equal(p.layers.length,3);
});
test('compound and question requests cannot preview or approve',async t=>{
 const p=await selected(t);
 for(const q of ['mark agreement?','first match and draw it','next one then delete','mark the latest break','mark agreement and approve drawing'])await p.say(q);
 assert.equal(p.asked.length,2);await p.say('mark agreement');
 for(const q of ['approve drawing?','yes','next match','approve drawing'])await p.say(q);
 assert.equal(p.asked.length,3);assert.equal(p.layers.length,2);
});
test('panel changes, history changes and expiry block attachment',async t=>{
 for(const change of [p=>p.state.activeChart=1,p=>p.bars[4].high++,p=>p.expire()]){
  const p=await selected(t);await p.say('mark agreement');change(p);await p.say(approve);assert.equal(p.layers.length,2);
 }
});

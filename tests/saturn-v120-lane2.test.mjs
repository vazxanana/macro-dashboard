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
 const p=await session(t);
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
test('preview and inspect active rule',async t=>{
 const p=await installed(t);assert.match(await p.say('inspect joint indicator'),/4 close markers.*Latest up close 110/);
});
test('direction correction, history scope and undo',async t=>{
 const p=await draft(t);assert.match(await p.say('only bullish starts'),/up crosses.*2 close markers/);
 assert.match(await p.say('no I meant bearish starts'),/down crosses/);
 assert.match(await p.say('use last six completed bars'),/6 completed readings.*1 match, 1 close marker/);
 assert.match(await p.say('undo that'),/15 completed readings.*2 matches/);
});
test('zero matches read back without invention',async t=>{
 const p=await draft(t);assert.match(await p.say('switch to conflicts'),/0 matches, 0 close markers/);
 assert.match(await p.say('use coincidences'),/4 matches/);
});
test('ordered study inheritance and horizon edits',async t=>{
 const p=await ready(t);await p.say(lag);
 assert.match(await p.say('create joint indicator from this comparison'),/cross then break within 4 bars.*3 matches.*unresolved/);
 assert.match(await p.say('within two candles'),/within 2 bars.*0 matches/);
 assert.match(await p.say('reverse order'),/break then cross within 2 bars/);
});
test('ordered relation and reuse policy',async t=>{
 const p=await ready(t);await p.say(lag);await p.say('preview joint indicator for ordered matches');
 assert.match(await p.say('same direction'),/same direction/);assert.match(await p.say('one to one'),/unique windows/);
 assert.match(await p.say('independent windows'),/independent windows/);
});
test('marker navigation retains direction',async t=>{
 const p=await installed(t);assert.match(await p.say('first bullish joint marker'),/22:22:20/);
 assert.match(await p.say('next marker'),/22:28:20/);await p.say('next marker');
 assert.match(await p.say('previous marker'),/22:22:20/);
});
test('selected cause, average and band readings',async t=>{
 const p=await installed(t);await p.say('first joint marker');
 assert.match(await p.say('why that one'),/down cross and lower break/);
 assert.match(await p.say('marker averages'),/First 96.543.*second 99.375/);
 assert.match(await p.say('marker bands'),/Lower 93.841.*upper/);
});
test('new completed markers isolated from creation sample',async t=>{
 const p=await installed(t);
 for(const close of [110,90]){
  const b=p.bars.at(-1);Object.assign(b,{open:close,close,high:close+1,low:close-1});p.bars.push({...b,time:b.time+60,close:999});
 }
 assert.match(await p.say('what changed since approval'),/2 subsequent completed bars, 1 later marker.*down 1/);
 assert.match(await p.say('latest new joint marker'),/down marker.*close 90/);
});
test('replacement diff and separate activation retain layer count',async t=>{
 const p=await installed(t),original=p.layers.at(-1);
 assert.match(await p.say('edit joint indicator to down starts'),/Replace joint indicator.*2 kept, 0 added, 2 removed/);
 assert.equal(p.layers.at(-1),original);assert.match(await p.say(approve),/updated/);
 assert.equal(p.layers.length,3);assert.notEqual(p.layers.at(-1),original);
});
test('cancel replacement retains live settings',async t=>{
 const p=await installed(t);await p.say('change joint indicator to up starts');
 assert.match(await p.say('cancel joint rule'),/cancelled/);assert.match(await p.say('inspect joint indicator'),/4 close markers/);
});
test('stop and late callback require verified page review',async t=>{
 const p=await draft(t,true);await p.say('stop');p.late();await p.say(approve);assert.equal(p.layers.length,2);
 await p.say('read it back');assert.equal(p.asked.at(-1),'review joint rule');await p.say(approve);assert.equal(p.layers.length,3);
});
test('interrupt and correct replaces older readback',async t=>{
 const p=await draft(t,true);assert.match(await p.say('wait I meant down starts'),/down crosses/);p.late();
 await p.say(approve);assert.match(await p.say('inspect joint indicator'),/down crosses/);
});
test('ambiguity, compounds and approval questions block activation',async t=>{
 const p=await draft(t);
 for(const q of ['use last two or three bars','up starts then approve drawing','approve drawing?','yes',approve])await p.say(q);
 assert.equal(p.asked.length,1);assert.equal(p.layers.length,2);
});
test('changed history, panel or expiry refuse activation',async t=>{
 for(const change of [p=>p.expire(),p=>p.bars[4].high++,p=>p.state.activeChart=1]){
  const p=await draft(t);change(p);await p.say(approve);assert.equal(p.layers.length,2);
 }
});
test('unrelated chat still reaches conversation and disarms pending draft',async t=>{
 const p=await draft(t);assert.match(await p.say('tell me about gardening'),/Plants/);
 await p.say(approve);assert.equal(p.layers.length,2);await p.say('review joint preview');await p.say(approve);assert.equal(p.layers.length,3);
});

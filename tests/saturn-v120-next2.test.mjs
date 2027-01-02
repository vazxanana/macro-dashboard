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
test('numbered recent markers use precise approved timestamps',async t=>{
 const p=await installed(t);assert.match(await p.say('recent ones'),/Newest first.*1, up close 110.*2, down close 90.*3, up close 110/);
 assert.match(await p.say('number two'),/down marker at .*22:25:20/);
 assert.equal(p.asked.at(-1),'joint marker at 2023-11-14 22:25:20 utc');
});
test('list bounds and alternatives do not jump',async t=>{
 const p=await installed(t);await p.say('recent ones');const n=p.asked.length;
 await p.say('number four');await p.say('number two or three');assert.equal(p.asked.length,n);
 assert.match(await p.say('number three'),/22:22:20/);
});
test('go back restores actual focus rather than preceding chronological neighbor',async t=>{
 const p=await installed(t);await p.say('first');await p.say('latest');
 assert.match(await p.say('go back'),/22:19:20/);
 assert.match(await p.say('go back'),/22:28:20/);
});
test('return restores side filter and next shorthand',async t=>{
 const p=await installed(t);await p.say('first up');await p.say('first down');
 assert.match(await p.say('back to that marker'),/22:22:20/);
 assert.match(await p.say('next one'),/22:28:20/);
});
test('spoken side correction retains first after evidence',async t=>{
 const p=await installed(t);await p.say('first bullish joint marker');await p.say('why');
 assert.match(await p.say('no I meant down not up'),/22:19:20/);
 assert.match(await p.say('other direction'),/22:28:20/);
});
test('exact price, current and prior spread stay on one marker',async t=>{
 const p=await installed(t);await p.say('recent ones');await p.say('number two');
 assert.equal(await p.say('its close'),'Marker close 90.');
 assert.match(await p.say('just spread'),/^Spread -/);
 assert.match(await p.say('previous spread'),/1.493217299 at .*22:24:20/);
 assert.match(await p.say('what time'),/22:25:20/);
});
test('recover interrupted marker inspection with evidence',async t=>{
 const p=await installed(t);await p.say('first down',true);
 assert.match(await p.say('wait what triggered it'),/down cross and lower break/);p.late();
 assert.match(await p.say('both averages'),/First 96.543/);assert.match(await p.say('its bands'),/Lower 93.841/);
});
test('mixed marker reference clarifies before dispatch',async t=>{
 const p=await installed(t);const n=p.asked.length;
 assert.match(await p.say('first or latest marker'),/Which marker/);
 assert.equal(p.asked.length,n);assert.match(await p.say('latest down'),/22:25:20/);
});
test('ambiguous rule retains choices and only accepts offered rule',async t=>{
 const p=await installed(t);const n=p.asked.length;
 assert.match(await p.say('agreements or conflicts'),/Which rule/);
 assert.match(await p.say('what were the choices'),/agreements or conflicts/);
 await p.say('coincidences');assert.equal(p.asked.length,n);
 assert.match(await p.say('conflicts'),/Replace joint indicator.*0 close markers/);
 assert.equal(p.layers.length,3);
});
test('contrast applied and pending rules without approval',async t=>{
 const p=await installed(t);await p.say('switch to conflicts');
 assert.match(await p.say('active rule'),/Active rule.*agreements.*4 close markers/);
 await p.say(approve);assert.equal(p.layers.length,3);
 assert.match(await p.say('pending rule'),/Replace joint indicator.*conflicts/);
});
test('cancel replacement recovers previous marker and evidence',async t=>{
 const p=await installed(t);await p.say('first down');await p.say('preview conflicts');
 await p.say('cancel edit');assert.match(await p.say('repeat marker'),/22:19:20/);
 assert.match(await p.say('why'),/lower break/);
});
test('approval clears old list and marker',async t=>{
 const p=await installed(t);await p.say('recent ones');await p.say('use down starts');await p.say(approve);
 const n=p.asked.length;await p.say('number two');await p.say('why');assert.equal(p.asked.length,n);
});
test('interrupted pending read cannot authorize replacement',async t=>{
 const p=await installed(t);const original=p.layers.at(-1);await p.say('preview conflicts',true);
 await p.say('active rule');p.late();await p.say(approve);assert.equal(p.layers.at(-1),original);
});
test('different panel blocks backtracking',async t=>{
 const p=await installed(t);await p.say('first');await p.say('last');p.state.activeChart=1;
 assert.match(await p.say('go back'),/expired/);
});
test('expired list rejected despite fresh active inspection',async t=>{
 const p=await installed(t);await p.say('recent ones');p.expire();await p.say('inspect joint indicator');
 const n=p.asked.length;await p.say('number two');assert.equal(p.asked.length,n);
});

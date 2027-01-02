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
function page(prices=[100,100,100,110,110,110]){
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
  return plan?.length===1&&['atrTurn','approve'].includes(kind)?await tasks.run(plan,p.env).then(r=>host(plan,r)??{text:r.text}):{ok:false,text:'Wrong route.'};
 },player:{quiet(){},aloud(text,done){now+=40;heard.push(text);if(freeze){late=done;freeze=false;}else done(true);return true;}}});
 t.after(()=>{s.live.dispose();for(const k of routes)assert.ok(['atrTurn','approve'].includes(k),k);});
 return {...p,...s,heard,routes,clock:()=>now,late:()=>late(true),expire(){now+=30000;},async say(q,hold=false){
  heard.length=0;freeze=hold;await s.voice(q);return heard.join(' ');
 }};
}
const preview='preview a volatility envelope using E M A three plus or minus one point five times A T R three on close',approve='approve drawing';
async function draft(t,hold=false){
 const p=await session(t);
 assert.match(await p.say(preview,hold),/panel 2.*E M A 3 on close.*1.5 times Wilder A T R 3.*4 readings.*Width 10/);
 assert.equal(p.layers.length,0);return p;
}
test('page receipt forwards actual ATR turns and separate approval',async t=>{
 const p=await draft(t);assert.match(await p.say(approve),/envelope added/);
 assert.deepEqual(p.routes,['atrTurn','approve']);assert.equal(p.layers.length,1);
});
test('reverse order with spoken leading fractional zero and explicit source',async t=>{
 const p=await session(t);
 assert.match(await p.say('plot EMA three on open plus minus average true range three times point zero five'),/open.*0.05 times/);
 assert.match(await p.say('inside or outside'),/110, above the bands/);
});
test('full width, edges, completed direction and ATR',async t=>{
 const p=await draft(t);
 assert.equal(await p.say('how wide are the bands?'),'Full width 10.');
 assert.match(await p.say('both bands'),/Center 108.75, upper 113.75, lower 103.75/);
 assert.match(await p.say('where did it close'),/110, inside or on the bands/);
 assert.match(await p.say('explain A T R'),/3.3333333333.*True range 2/);
});
test('directional distances, nearest and percentage position',async t=>{
 const p=await draft(t);
 assert.match(await p.say('how far from the upper band'),/3.75 below.*113.75/);
 assert.match(await p.say('how far from the lower band'),/6.25 above.*103.75/);
 assert.equal(await p.say('which band is closer'),'Upper band is closer.');
 assert.match(await p.say('percentage position'),/62.5%/);
});
test('decimal correction preserves integer, periods and markers',async t=>{
 const p=await draft(t);await p.say('mark touches');
 assert.match(await p.say('no the decimal should be zero five'),/1.05 times.*Touches/);
 assert.match(await p.say('undo that'),/1.5 times.*Touches/);
});
test('center, ATR period and source remain independent',async t=>{
 const p=await draft(t);
 assert.match(await p.say('change center to two'),/E M A 2 .*A T R 3/);
 assert.match(await p.say('change A T R period to four'),/E M A 2 .*A T R 4/);
 assert.match(await p.say('use high'),/E M A 2 on high.*A T R 4/);
});
test('resize completed window while preserving marker class',async t=>{
 const p=await draft(t);await p.say('mark breaks');
 assert.match(await p.say('show the last three completed candles'),/3 readings.*Breaks/);
 assert.match(await p.say('show returns'),/3 readings.*Returns/);
 assert.match(await p.say('show no markers'),/3 readings.*No markers/);
});
test('never silently broaden directional markers',async t=>{
 const p=await draft(t);
 assert.match(await p.say('mark upper breaks only'),/both bands/);await p.say(approve);
 assert.equal(p.asked.length,1);
});
test('incomplete multiplier and interrupted correction',async t=>{
 const p=await draft(t);
 assert.match(await p.say('change multiplier to',true),/Which multiplier/);
 assert.match(await p.say('wait I meant two point five'),/2.5 times/);
 p.late();assert.equal(p.layers.length,0);
});
test('stop and late callback require full replay',async t=>{
 const p=await draft(t,true);await p.say('stop');p.late();await p.say(approve);
 assert.equal(p.asked.length,1);await p.say('read it back');await p.say(approve);assert.equal(p.layers.length,1);
});
test('interrupted width question does not arm approval',async t=>{
 const p=await draft(t,true);assert.match(await p.say('how wide are the bands'),/Full width/);
 p.late();await p.say(approve);assert.equal(p.layers.length,0);
});
test('uncertain values, mixed and question approvals stay local',async t=>{
 const p=await draft(t);
 for(const q of ['change multiplier to one or two','change multiplier to one point','change multiplier to 21','change multiplier to 0.001','change multiplier to one point five then approve drawing','approve drawing?',approve])await p.say(q);
 assert.equal(p.asked.length,1);
});
test('chart and time changes reject stale approval',async t=>{
 for(const stale of [p=>p.state.activeChart=1,p=>p.expire()]){
  const p=await draft(t);stale(p);await p.say(approve);assert.equal(p.asked.length,1);
 }
});
test('engine rejects changed candle',async t=>{
 const p=await draft(t);p.bars[3].high=125;
 assert.doesNotMatch(await p.say(approve),/envelope added/);assert.equal(p.layers.length,0);
});
test('cancel and replacement safety',async t=>{
 const p=await draft(t);await p.say('plot EMA two plus minus one ATR three');
 assert.equal(p.asked.length,1);assert.match(await p.say('discard the bands'),/cancelled/);assert.equal(p.layers.length,0);
});
test('flat bands have no preferred direction or defined percentage',async t=>{
 const p=await session(t);
 for(const b of p.bars.slice(0,-1))Object.assign(b,{open:100,low:100,high:100,close:100});
 await p.say(preview);
 assert.equal(await p.say('nearest band'),'The bands coincide.');
 assert.match(await p.say('percentage position'),/No percentage position is defined/);
 assert.match(await p.say('how far to the upper band'),/on the upper band at 100/);
});
test('ambiguous entry and conflicting sources do not start a preview',async t=>{
 const p=await session(t);
 await p.say('plot EMA three plus minus one point two point five ATR three');
 await p.say('plot EMA three on close plus minus one ATR three on high');
 assert.equal(p.asked.length,0);
});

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
  return plan?.length===1&&['jointStudy'].includes(kind)?await tasks.run(plan,p.env).then(r=>host(plan,r)??{text:r.text}):{ok:false,text:'Wrong route.'};
 },player:{quiet(){},aloud(text,done){now+=40;heard.push(text);if(freeze){late=done;freeze=false;}else done(true);return true;}}});
 t.after(()=>{s.live.dispose();for(const k of routes)assert.ok(['jointStudy'].includes(k),k);});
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
async function review(t,hold=false){
 const p=await ready(t);
 assert.match(await p.say(start,hold),/15 shared bars.*4 agreements, 0 conflicts, 0 cross only, 1 break only/);return p;
}
test('spelled methods and brake homophone use real page',async t=>{
 const p=await review(t);assert.equal(p.asked[0],'compare atr envelope with ma crosses');assert.equal(p.layers.length,2);
});
test('reverse question with pending pair stays read only',async t=>{
 const p=await ready(t,false);assert.match(await p.say('did the moving average crosses and ATR breaks agree?'),/4 agreements/);
 assert.match(await p.say('which studies'),/preview/i);
 await p.say('approve drawing');assert.equal(p.layers.length,1);assert.equal(p.asked.length,1);
});
test('numbered sources and dictated window',async t=>{
 const p=await ready(t);assert.match(await p.say('compare envelope one against pair one over the last six candles'),/6 shared bars/);
 assert.match(await p.say('switch to envelope one'),/15 shared bars/);
});
test('first, next and previous match',async t=>{
 const p=await review(t);
 assert.match(await p.say('first match'),/22:19:20.*down cross, lower break/);
 assert.match(await p.say('next one'),/22:22:20.*up cross, upper break/);
 assert.match(await p.say('previous'),/22:19:20/);
});
test('one-shot direction persists only in navigation',async t=>{
 const p=await review(t);await p.say('first bullish agreement');
 assert.match(await p.say('next'),/22:28:20.*up cross/);
 assert.match(await p.say('first match'),/down cross/);
});
test('persistent filter survives resize and reset clears both',async t=>{
 const p=await review(t);assert.match(await p.say('only bullish matches'),/up only.*2 agreements/);
 assert.match(await p.say('show the last six bars'),/6 shared bars, up only. 1 agreement,/);
 assert.match(await p.say('reset filters'),/15 shared bars, both directions.*4 agreements/);
});
test('cross evidence and close are scoped to selected event',async t=>{
 const p=await review(t);await p.say('first agreement');await p.say('next one');
 assert.match(await p.say('what was the spread'),/from -1.61672668 to 2.40379944/);
 assert.match(await p.say('line values'),/First .*second .*spread 2.40379944/);
 assert.match(await p.say('band prices'),/Close 110, lower .*upper /);
});
test('break without cross has a separate return time',async t=>{
 const p=await review(t);assert.match(await p.say('first break only'),/no line cross, upper break/);
 assert.match(await p.say('when did it return'),/22:18:20 UTC after 2 completed bars at 110/);
});
test('failed conflict selection retains prior type and cursor',async t=>{
 const p=await review(t);await p.say('first agreement');await p.say('next conflict');
 assert.match(await p.say('next one'),/22:22:20/);
});
test('count and event replay stay local',async t=>{
 const p=await review(t);const start=p.clock();
 assert.equal(await p.say('how many agreements'),'4 agreements.');assert.equal(p.clock()-start,40);
 assert.match(await p.say('repeat that event'),/up cross/);assert.equal(p.asked.length,1);
});
test('interrupt summary and recover event without duplicate action',async t=>{
 const p=await review(t,true);assert.match(await p.say('wait I meant first agreement'),/down cross/);
 p.late();assert.match(await p.say('next one'),/up cross/);assert.equal(p.asked.length,3);
});
test('expired cursor requires fresh comparison',async t=>{
 const p=await review(t);p.expire();assert.match(await p.say('next'),/compare again/);assert.equal(p.asked.length,1);
 assert.match(await p.say('compare again'),/4 agreements/);
});
test('panel change rejects cached counts',async t=>{
 const p=await review(t);p.state.activeChart=1;assert.match(await p.say('how many agreements'),/expired or changed/);assert.equal(p.asked.length,1);
});
test('changed candles invalidate cursor and recall',async t=>{
 const p=await review(t);p.bars[4].close=101;await p.say('first agreement');assert.match(await p.say('repeat that event'),/compare again/);
});
test('combined actions and approval questions never dispatch',async t=>{
 const p=await review(t);for(const q of ['first match and draw it','approve drawing?','next one then delete','mark the latest break'])await p.say(q);
 assert.equal(p.asked.length,1);assert.equal(p.layers.length,2);
});

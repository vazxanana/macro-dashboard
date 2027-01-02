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
const compare='compare visible supply and demand marker zones',watch='watch demand marker zone for returns only';
async function both(t){
 const p=await session(t);p.bars.splice(13);p.bars[5].open=109.5;p.bars[8].open=90.5;
 const approve='approve drawing';
 for(const q of ['plot EMA 3 plus minus 0.6 ATR 3',approve,'plot EMA 2 minus EMA 3',approve,'create joint indicator for agreements',approve,'first down joint marker','preview supply at the selected marker',approve,'first up joint marker','mark demand from that joint marker',approve]){
  const r=await tasks.run(tasks.planContext(q,p.env)||tasks.plan(q),p.env);assert.ok(r.ok,r.text);
 }
 return p;
}
function append(p,close){const b=p.bars.at(-1);Object.assign(b,{open:close,close,high:close+1,low:close-1});p.bars.push({...b,time:b.time+60,close:999});}
test('spoken pair summary keeps measured zones and states',async t=>{
 const p=await both(t);assert.match(await p.say(compare),/supply 109.5 to 111, revisited.*demand 89 to 90.5, untouched.*closer by 19.5/);
});
test('numbered reverse order and ambiguous duplicates',async t=>{
 const p=await both(t);assert.match(await p.say('compare marker zones two versus one'),/#2 demand.*#1 supply/);
 await p.say('compare marker zones two and two');assert.equal(p.asked.length,1);
});
test('why and how far exclude forming candle',async t=>{
 const p=await both(t);await p.say(compare);p.bars.at(-1).close=89;
 assert.match(await p.say('how far?'),/Completed close 110.*0 price units inside.*19.5 price units above 90.5/);
 assert.match(await p.say('why that one'),/nearest zone edge.*supply is closer/);
});
test('equal distances distinct from gap',async t=>{
 const p=await both(t);append(p,100);assert.match(await p.say(compare),/Equal distance/);
 assert.equal(await p.say('how far apart'),'Separated by 19.');
});
test('age and freshness',async t=>{
 const p=await both(t);await p.say(compare);assert.match(await p.say('which zone is fresher'),/revisited over 5.*untouched over 2.*demand is newer/);
});
test('shared scope excludes in-progress retest',async t=>{
 const p=await both(t);await p.say(compare);
 assert.match(await p.say('first return on some ply'),/22:22:20 UTC, close 110/);
 assert.match(await p.say('first shared return for zone one'),/0 observed visits in shared history/);
});
test('clustered visits and spoken ordinal',async t=>{
 const p=await both(t);for(const n of [90,90,100,110,90])append(p,n);await p.say(compare);
 assert.match(await p.say('which one had more retests'),/demand retested first.*demand had 1 more/);
 assert.match(await p.say('second retest for demand'),/visit 2 at .*22:29:20 UTC/);
});
test('late interrupted comparison resumes with evidence',async t=>{
 const p=await both(t);await p.say(compare,true);assert.match(await p.say('wait how far'),/Completed close 110/);p.late();
 assert.match(await p.say('do they overlap'),/Separated by 19/);
});
test('watch start discloses local limit and filter',async t=>{
 const p=await both(t);assert.match(await p.say(watch),/Watching demand.*retests.*Visible idle chart only.*invalidation ends/);
 assert.match(await p.say('show zone watches'),/demand.*watching.*retests/);
});
test('pause then catch up once on resume',async t=>{
 const p=await both(t);await p.say(watch);assert.match(await p.say('pause that watch'),/Paused demand/);
 append(p,90);assert.match(await p.say('list marker zone watches'),/paused/);
 assert.match(await p.say('resume that watch'),/Resumed.*First retest/s);
 assert.match(await p.say('what changed'),/No new matching/);
});
test('numbered invalidation-only and ending close',async t=>{
 const p=await both(t);assert.match(await p.say('watch marker zone two for invalidations only'),/demand.*invalidations/);
 append(p,90);assert.match(await p.say('review that watch'),/No new/);
 append(p,85);assert.match(await p.say('catch me up'),/Close invalidation 85.*ended/s);
});
test('separate filters, named pause and stop retain drawings',async t=>{
 const p=await both(t);await p.say(watch);await p.say('watch supply marker zone for both');
 await p.say('pause demand watch');assert.match(await p.say('list zone watches'),/supply.*watching.*demand.*paused/s);
 await p.say('stop supply watch');assert.doesNotMatch(await p.say('list zone watches'),/supply/);assert.equal(p.layers.length,5);
});
test('question, combined command and no target refuse changes',async t=>{
 const p=await both(t);await p.say(compare);
 for(const q of ['watch demand marker zone?','watch marker zone','pause that watch','watch supply marker zone then stop','watch demand marker zone two'])await p.say(q);
 assert.equal(p.asked.length,1);
});
test('interrupted action must be restated',async t=>{
 const p=await both(t);await p.say(watch,true);await p.say('pause that watch');p.late();assert.equal(p.asked.length,1);
 assert.match(await p.say('pause demand watch'),/Paused/);
});
test('expired shorthand and changed panel cannot pause',async t=>{
 for(const change of [p=>p.expire(),p=>p.state.activeChart=1]){
  const p=await both(t);await p.say(watch);change(p);await p.say('pause that watch');assert.equal(p.asked.length,1);
 }
});
test('new completed candle requires fresh comparison',async t=>{
 const p=await both(t);await p.say(compare);append(p,100);
 assert.match(await p.say('how far'),/changed/i);assert.match(await p.say(compare),/Equal distance/);
});

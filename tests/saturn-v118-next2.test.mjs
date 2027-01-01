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
async function ready(t,approved=true,rare=false){
 const p=await session(t);
 for(const q of ['plot EMA 3 plus minus 0.6 ATR 3','approve drawing',rare?'plot EMA 8 minus EMA 9':'plot EMA 2 minus EMA 3',...(approved?['approve drawing']:[])]){
  const r=await tasks.run(tasks.planContext(q,p.env)||tasks.plan(q),p.env);assert.ok(r.ok,r.text);
 }
 return p;
}
const lag='A T R band brakes within four bars after each E M A cross';
const reverse='crosses within nine candles after each break';
async function study(t){
 const p=await ready(t);assert.match(await p.say(lag),/cross then break within 4 bars.*4 starts, 3 matched, 0 missed, 1 unresolved/);return p;
}
test('same candle exclusions and local delay distribution',async t=>{
 const p=await study(t),before=p.clock();
 assert.match(await p.say('median delay'),/min 3, median 3, max 3/);
 assert.equal(p.clock()-before,40);assert.match(await p.say('same candle'),/4 same-bar/);assert.equal(p.asked.length,1);
});
test('reverse source and target changes origin population',async t=>{
 const p=await study(t);assert.match(await p.say('other way around'),/break then cross.*5 starts, 4 matched/);
});
test('shorten horizon and separate complete misses from unfinished tails',async t=>{
 const p=await study(t);assert.match(await p.say('no I meant two bars'),/0 matched, 3 missed, 1 unresolved/);
 assert.match(await p.say('median delay'),/No measured delay/);
 assert.match(await p.say('first miss'),/Observed 2 of 2/);
 assert.match(await p.say('latest unfinished window'),/Observed 1 of 2/);
});
test('repair matching direction',async t=>{
 const p=await study(t);await p.say('within six bars');assert.match(await p.say('same direction'),/2 matched/);
 assert.match(await p.say('no opposite not same'),/opposite direction.*3 matched/);
});
test('repair origin side and announce engine reset',async t=>{
 const p=await ready(t);await p.say(reverse);assert.match(await p.say('only bullish starts'),/3 starts, 2 matched/);
 assert.match(await p.say('no down not up'),/down starts.*2 starts, 2 matched/);
 assert.match(await p.say('first match'),/Now all starts/);
});
test('reused target with distinct origins',async t=>{
 const p=await ready(t,true,true);await p.say(reverse);
 assert.match(await p.say('how many overlaps'),/2 overlapping/);
 assert.match(await p.say('how many reused'),/2 extra uses/);
 assert.match(await p.say('first reused match'),/22:22:20.*420 seconds.*Shared by 3/);
 assert.match(await p.say('next one'),/22:25:20.*240 seconds/);
});
test('one-to-one assignment and reversal',async t=>{
 const p=await ready(t,true,true);await p.say(reverse);
 assert.match(await p.say('no reuse'),/One-to-one.*1 matched/);
 assert.match(await p.say('first unresolved'),/already assigned/);
 assert.match(await p.say('how many reused'),/2 starts blocked/);
 assert.match(await p.say('allow reuse'),/Independent windows.*3 matched/);
});
test('selected proof includes both times, exact spread and close',async t=>{
 const p=await study(t);assert.match(await p.say('first delayed match'),/22:19:20.*after 3 bars, 180 seconds/);
 assert.match(await p.say('show evidence'),/spread minus 2\.831790123.*20 seconds past 10 22 P M U T C.*close 110 beyond 107\.4558256/);
});
test('failed navigation keeps delayed cursor',async t=>{
 const p=await study(t);await p.say('first match');await p.say('previous');assert.match(await p.say('next'),/22:22:20/);
});
test('missing horizon resumes after interruption',async t=>{
 const p=await ready(t);assert.match(await p.say('cross then break',true),/How many completed bars/);
 assert.match(await p.say('wait I meant four candles'),/3 matched/);p.late();assert.equal(p.asked.length,1);
});
test('reject mixed direction and invalid horizons',async t=>{
 const p=await study(t);for(const q of ['within three or four bars','same not up','within zero bars','reverse order then approve drawing'])await p.say(q);
 assert.equal(p.asked.length,1);
});
test('resize sample separately from horizon',async t=>{
 const p=await study(t);assert.match(await p.say('use last five shared bars'),/within 4 bars.*1 start, 0 matched/);
});
test('no approval from pending pair',async t=>{
 const p=await ready(t,false);await p.say(lag);await p.say('approve drawing');assert.equal(p.layers.length,1);assert.equal(p.asked.length,1);
});
test('stale local statistics blocked',async t=>{
 const p=await study(t);p.expire();assert.match(await p.say('median delay'),/expired/);
});
test('inclusive horizon in natural lead question',async t=>{
 const p=await ready(t);assert.match(await p.say('how soon after a band break did the moving average cross occur within three bars'),/break then cross.*4 matched/);
});

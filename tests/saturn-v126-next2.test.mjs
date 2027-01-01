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
function page(prices=[10,10,10,12,14,12,10,12,14]){
 const bars=[...prices,999].map((close,i)=>({time:1700000000+i*60,open:10,close,low:5,high:Math.max(20,close)}));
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
 const s=await talk35(false,{zonePreview:()=>tasks.zonePreviewToken(p.env),speechChart:()=>p.state,chartState:()=>p.state,frameSize:320,
 setup(w){w.AureumPetTasks=tasks;w.Date=class extends Date{static now(){return now;}};},
 receipt:async q=>{
  now+=80;const plan=tasks.setupReviewTurn(q,p.env)||tasks.planContext(q,p.env)||tasks.plan(q);
  const kind=plan?.[0]?.kind;routes.push(kind);
  return plan?.length===1&&['approve','spreadTurn'].includes(kind)?await tasks.run(plan,p.env).then(r=>host(plan,r)??{text:r.text}):{ok:false,text:'Wrong route.'};
 },player:{quiet(){},aloud(text,done){now+=40;heard.push(text);if(freeze){late=done;freeze=false;}else done(true);return true;}}});
 t.after(()=>{s.live.dispose();for(const k of routes)assert.ok(['approve','spreadTurn'].includes(k),k);});
 return {...p,...s,heard,routes,clock:()=>now,late:()=>late(true),expire(){now+=30000;},async say(q,hold=false){
  heard.length=0;freeze=hold;await s.voice(q);return heard.join(' ');
 }};
}
const rule='preview a custom indicator when ee em ay two cross is e m a three and are ess eye two above fifty',approve='approve drawing';

async function preview(t,hold=false){
 const p=await session(t);
 assert.match(await p.say(rule,hold),/Preview only.*Panel 2.*2 crosses either way.*3.*R S I 2 must be above 50.*1 match, 1 filtered/);
 assert.equal(p.layers.length,0);return p;
}
test('spoken initials and split cross wording create a preview only',async t=>{
 const p=await preview(t);assert.deepEqual(p.asked,['mark EMA 2 crosses EMA 3 and RSI 2 above 50 on close']);
});
test('RSI first, directional cross and inclusive equality',async t=>{
 const p=await session(t);assert.match(await p.say('create a custom composite when r s i two at most twenty and ema two crosses below ema three'),/crosses down.*at most 20.*1 match, 0 filtered/);
});
test('same-candle explanation keeps exact settings',async t=>{
 const p=await preview(t);assert.match(await p.say('what counts as a match?'),/above 50.*same completed bar/);
});
test('show only matching readings',async t=>{
 const p=await preview(t);const r=await p.say('show matches');assert.match(r,/22:20:20 UTC.*up.*close 12, RSI 61.29032258/);assert.doesNotMatch(r,/22:19:20/);
});
test('filtered result supplies previous ordering',async t=>{
 const p=await preview(t);assert.match(await p.say('explain first rejection'),/22:19:20 UTC.*down.*RSI 20.*EMA values.*Previous non-equal/);
});
test('spoken match number selects exact spread evidence',async t=>{
 const p=await preview(t);assert.match(await p.say('explain match number one'),/11.59670782 vs 11.5625.*-0.3348765432.*22:19:20 UTC/);
});
test('empty result cannot attach until threshold corrected',async t=>{
 const p=await session(t);assert.match(await p.say('mark ema two crosses below ema three and rsi two below twenty'),/0 matches.*No markers/);
 await p.say(approve);assert.equal(p.asked.length,1);
 assert.match(await p.say('no, I meant at most twenty'),/at most 20.*1 match/);
 await p.say(approve);assert.equal(p.layers.length,1);
});
test('switch direction and undo',async t=>{
 const p=await preview(t);assert.match(await p.say('only down crosses'),/crosses down.*0 matches/);assert.match(await p.say('undo last change'),/either way.*1 match/);
});
test('shared source recalculation',async t=>{
 const p=await preview(t);assert.match(await p.say('change source to open'),/Both use open.*0 matches, 0 filtered/);
 assert.match(await p.say('source close'),/Both use close.*1 match/);
});
test('change RSI warmup, inspect eligible window',async t=>{
 const p=await preview(t);assert.match(await p.say('set rsi period to five'),/R S I 5.*Last 4 eligible bars/);
 assert.match(await p.say('which candles?'),/9 completed inputs.*4 eligible bars.*UTC to .*UTC/);
});
test('ambiguous average gets a slot prompt, invalid identical lengths leave prior draft',async t=>{
 const p=await preview(t);assert.match(await p.say('ema four'),/Which E M A/);assert.equal(p.asked.length,1);
 assert.match(await p.say('first period three'),/Identical EMA periods cannot cross.*Other settings retained/);
 assert.match(await p.say('review rule'),/2 crosses either way against E M A 3/);
 assert.match(await p.say('actually second period four'),/against E M A 4/);
});
test('spoken decimal threshold and inclusive lower bound',async t=>{
 const p=await preview(t);assert.match(await p.say('threshold fifty point five'),/above 50.5/);
 assert.match(await p.say('use rsi at leased sixty'),/at least 60/);
});
test('limit analysis to last two closed bars',async t=>{
 const p=await preview(t);assert.match(await p.say('use the last two completed candles'),/Last 2 eligible bars.*1 match, 0 filtered/);
});
test('interruption disarms until new readback',async t=>{
 const p=await preview(t,true);await p.say('stop');p.late();await p.say(approve);assert.equal(p.layers.length,0);
 await p.say('read it back');assert.match(await p.say(approve),/Composite added/);assert.equal(p.layers.length,1);
});
test('approved snapshot can be inspected without reattaching',async t=>{
 const p=await preview(t);await p.say(approve);assert.match(await p.say('show approved composite matches'),/22:20:20 UTC/);assert.equal(p.layers.length,1);
});
test('cancel after revision',async t=>{
 const p=await preview(t);await p.say('second period four');assert.match(await p.say('cancel composite'),/Cancelled/);assert.equal(p.layers.length,0);
});
test('mixed and question approvals never dispatch',async t=>{
 const p=await preview(t);for(const q of ['approve drawing?','approve drawing and buy','use rsi above twenty or thirty',approve])await p.say(q);
 assert.equal(p.layers.length,0);assert.equal(p.asked.length,1);
});
test('partial, combined and uncertain requests rejected',async t=>{
 const p=await session(t);for(const q of [rule+' and approve drawing',rule+' then sell',rule.replace('fifty','fifty or sixty'),rule+'?',rule.replace('two above','above')])await p.say(q);
 assert.deepEqual(p.asked,[]);
});
test('sample, panel, age and page receipt protect the drawing',async t=>{
 for(const change of [p=>p.state.activeChart++,p=>p.bars[5].close++,p=>p.expire()]){
  const p=await preview(t);change(p);await p.say(approve);assert.equal(p.layers.length,0);
 }
 const p=await session(t,(steps,r)=>handoff(steps,r,r.text+' amended'));await p.say(rule);await p.say(approve);assert.equal(p.layers.length,0);
});

test('repair the failed initial draft using the spoken engine hint',async t=>{
 const p=await session(t);
 assert.match(await p.say(rule.replace('three','two')),/Identical EMA periods/);
 assert.match(await p.say('why did it fail?'),/Other settings retained/);
 await p.say(approve);assert.equal(p.asked.length,2);
 assert.match(await p.say('fix composite second period to three'),/2 crosses either way.*3.*above 50.*1 match/);
 assert.equal(p.layers.length,0);
});
test('discard only the failed correction and reread the earlier preview',async t=>{
 const p=await preview(t);await p.say('first period three');
 assert.match(await p.say('discard composite correction'),/Existing preview unchanged/);
 assert.match(await p.say('review rule'),/2 crosses either way against E M A 3/);assert.equal(p.layers.length,0);
});

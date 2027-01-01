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
 const s=await talk35(false,{zonePreview:()=>tasks.zonePreviewToken(p.env),speechChart:()=>p.state,chartState:()=>p.state,frameSize:320,
 setup(w){w.AureumPetTasks=tasks;w.Date=class extends Date{static now(){return now;}};},
 receipt:async q=>{
  now+=80;const plan=tasks.setupReviewTurn(q,p.env)||tasks.planContext(q,p.env)||tasks.plan(q);
  const kind=plan?.[0]?.kind;routes.push(kind);
  return plan?.length===1&&['jointStudy','approve','spreadTurn','atrTurn'].includes(kind)?await tasks.run(plan,p.env).then(r=>host(plan,r)??{text:r.text}):{ok:false,text:'Wrong route.'};
 },player:{quiet(){},aloud(text,done){now+=40;heard.push(text);if(freeze){late=done;freeze=false;}else done(true);return true;}}});
 t.after(()=>{s.live.dispose();for(const k of routes)assert.ok(['jointStudy','approve','spreadTurn','atrTurn'].includes(k),k);});
 return {...p,...s,heard,routes,clock:()=>now,late:()=>late(true),expire(){now+=30000;},async say(q,hold=false){
  heard.length=0;freeze=hold;await s.voice(q);return heard.join(' ');
 }};
}
const request='find the last agreement then propose a matching supply or demand zone and watch it for returns',approve='approve drawing',plain='find last agreement and mark the matching zone';

const band='use e m a three plus or minus zero point six a t r three',pair='use ema two minus ema three on close';
async function saved(t,existing=[],host){
 const p=await session(t,host);
 for(const [i,n] of [[5,109.5],[8,90.5],[11,109.75],[14,90.75]])p.bars[i].open=n;
 p.ask=async q=>tasks.run(tasks.planContext(q,p.env)||tasks.plan(q),p.env);
 for(const q of existing){assert.ok((await p.ask(q)).ok);assert.ok((await p.ask(approve)).ok);}
 p.saved=await p.say(request);
 return p;
}

const envelope='plot EMA 3 plus minus 0.6 ATR 3',overlay='plot EMA 2 minus EMA 3';
test('verified failure keeps a recoverable plan without approving anything',async t=>{
 const p=await saved(t);assert.match(p.saved,/saved.*Missing both studies/);
 await p.say(approve);assert.deepEqual(p.asked,[request.replace('returns','retests').replace('the last','last').replace('propose a matching','preview')]);assert.equal(p.layers.length,0);
});
test('recap identifies just the missing pair',async t=>{
 const p=await saved(t,[envelope]);assert.match(await p.say('what is missing?'),/Envelope retained.*moving average pair/);
});
test('existing pair survives envelope request',async t=>{
 const p=await saved(t,[overlay]);assert.match(p.saved,/Pair retained.*envelope/);
 assert.match(await p.say(band),/E M A 3 on close.*0.6 times Wilder A T R 3/);assert.equal(p.layers.length,1);
});
test('spoken decimal and acronym give a panel-specific preview only',async t=>{
 const p=await saved(t);assert.match(await p.say(band),/Envelope preview.*panel 2.*0.6.*approve drawing or cancel study/);
 assert.equal(p.layers.length,0);
});
test('separate envelope approval prompts for the other study',async t=>{
 const p=await saved(t);await p.say(band);assert.match(await p.say(approve),/Envelope added.*moving average pair/);
 assert.equal(p.layers.length,1);
});
test('pair formula accepts versus and an explicit price source',async t=>{
 const p=await saved(t,[envelope]);assert.match(await p.say('preview ema two versus ema three on high'),/2 versus E M A 3 on high/);
 assert.equal(p.layers.length,1);
});
test('separate approvals preserve retests through resumption and watch confirmation',async t=>{
 const p=await saved(t);
 for(const q of [band,approve,pair])await p.say(q);
 assert.match(await p.say(approve),/Both studies verified.*resume zone plan/);
 assert.equal(p.layers.length,2);
 assert.match(await p.say('continue original plan'),/Agreement 1 of 4.*demand 89 to 90.75.*retests/);
 assert.equal(p.layers.length,2);
 assert.match(await p.say(approve),/Watch for retests is off/);assert.equal(p.layers.length,3);
 assert.match((await p.ask('list marker zone watches')).text,/No marker/);
 assert.match(await p.say('confirm watch'),/Watching demand/);
});
test('explain rejected study and fix just its period',async t=>{
 const p=await saved(t);await p.say(band.replace('three','one'));
 assert.match(await p.say('what went wrong?'),/EMA period 1/);
 assert.match(await p.say('fix ema period to three'),/E M A 3.*0.6.*A T R 3/);assert.equal(p.layers.length,0);
});
test('repair identical moving averages without re-entering the source',async t=>{
 const p=await saved(t,[envelope]);await p.say('use ema two minus ema two on high');
 assert.match(await p.say('change second period to three'),/2 versus E M A 3 on high/);
});
test('choose the intended visible study and explicitly resume',async t=>{
 const p=await saved(t,['plot EMA 3 plus minus 1 ATR 3',envelope,overlay]);
 assert.match(p.saved,/Choose one envelope/);assert.match(await p.say('choose envelope number two'),/Both studies verified/);
 assert.match(await p.say('resume zone plan'),/Agreement/);assert.equal(p.layers.length,3);
});
test('cancel just the preview, retry a different formula',async t=>{
 const p=await saved(t);await p.say(band);assert.match(await p.say('cancel study'),/Study preview cancelled/);
 assert.match(await p.say(band.replace('six','seven')),/0.7 times/);assert.equal(p.layers.length,0);
});
test('drop saved plan while keeping approved overlay',async t=>{
 const p=await saved(t,[envelope]);assert.match(await p.say('cancel plan'),/Zone plan cancelled/);assert.equal(p.layers.length,1);
 assert.equal((await p.ask('resume zone plan')).ok,false);
});
test('interruption requires study replay before approving',async t=>{
 const p=await saved(t);await p.say(band,true);await p.say('stop');p.late();await p.say(approve);
 assert.equal(p.layers.length,0);assert.match(await p.say('review study'),/0.6 times/);
 await p.say(approve);assert.equal(p.layers.length,1);
});
test('mixed, incomplete and uncertain formulas do not dispatch',async t=>{
 const p=await saved(t);
 for(const q of [band+' and approve drawing',band+'?',band.replace('six','six or seven'),band+' and buy','use ema 3 plus minus 0,6 atr 3','use ema three plus minus'])await p.say(q);
 assert.equal(p.asked.length,1);assert.equal(p.layers.length,0);
});
test('approval question, combined action and early resume cannot attach a study',async t=>{
 const p=await saved(t);await p.say(band);
 for(const q of ['approve drawing?','approve drawing and confirm watch','resume zone plan','yes',approve])await p.say(q);
 assert.equal(p.asked.length,2);assert.equal(p.layers.length,0);
});
test('expired or changed panel rejects study approval',async t=>{
 for(const change of [p=>p.expire(),p=>p.state.activeChart=1]){
  const p=await saved(t);await p.say(band);change(p);await p.say(approve);
  assert.equal(p.layers.length,0);assert.equal(p.asked.length,2);
 }
});
test('changed completed history stops recovery',async t=>{
 const p=await saved(t);p.bars[5].high++;assert.match(await p.say(band),/history.*changed/);
 await p.say(approve);assert.equal(p.layers.length,0);
});

test('ask which studies match and explicitly select both without adding an overlay',async t=>{
 const p=await saved(t,['plot EMA 3 plus minus 1 ATR 3',envelope,overlay]);
 assert.match(await p.say('which studies match?'),/Verified combinations.*Envelope 1/);
 assert.match(await p.say('use envelope two and pair one'),/Both studies verified/);
 assert.equal(p.layers.length,3);
});
test('revision readback warns that the approved original remains',async t=>{
 const p=await saved(t,[envelope]);
 assert.match(await p.say('revise plan envelope multiplier to point seven'),/0.7.*Adds another study.*earlier overlay stays/);
 assert.equal(p.layers.length,1);await p.say(approve);assert.equal(p.layers.length,2);
});
test('an unverified host reply cannot arm approval',async t=>{
 const p=await saved(t,[],(steps,r)=>handoff(steps,r,r.text.startsWith('Envelope preview')?r.text+' amended':r.text));
 assert.match(await p.say(band),/could not verify/);
 await p.say(approve);assert.equal(p.layers.length,0);assert.equal(p.asked.length,2);
});

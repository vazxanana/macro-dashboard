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
async function draft(t){
 const p=await session(t);assert.match(await p.say(preview),/Envelope preview/);return p;
}
const compare='compare multipliers point two five versus one point five';
test('read-only paired decimal widths cannot activate either option',async t=>{
 const p=await draft(t);
 assert.match(await p.say(compare),/4 shared readings.*A 0.25, width 1.666666667. B 1.5, width 10.*unchanged/);
 await p.say(approve);assert.equal(p.asked.length,2);assert.equal(p.layers.length,0);
});
test('local counts and agreement never request another page reply',async t=>{
 const p=await draft(t);await p.say(compare);const start=p.clock();
 assert.match(await p.say('outside closes'),/A 3, B 0/);
 assert.equal(p.clock()-start,40);
 assert.match(await p.say('how often did they disagree'),/3 different close classifications/);
 assert.match(await p.say('how many breaks'),/A 1, B 0/);
 assert.match(await p.say('which ended outside'),/A remained outside.*B had no ongoing/);
 assert.match(await p.say('which window'),/4 shared readings.*through/);
 assert.equal(p.asked.length,2);
});
test('mean width, wider reading counts and difference in breaks',async t=>{
 const p=await draft(t);await p.say(compare);
 assert.match(await p.say('which was wider'),/0 readings for A, 4 for B, 0 tied/);
 assert.match(await p.say('mean widths'),/Average width, A .* B /);
 assert.match(await p.say('which had more breaks'),/A had 1 more break/);
});
test('first upper break and absent reentries',async t=>{
 const p=await draft(t);await p.say(compare);
 assert.match(await p.say('first upper break'),/A, upper break .*22:16:20 UTC. B, no matching break/);
 assert.match(await p.say('first return'),/A, no matching reentry.*B, no matching reentry/);
});
test('return uses reentry time, not break time',async t=>{
 const p=await draft(t);await p.say('compare multipliers point five with one');
 assert.match(await p.say('first upper return'),/A, upper return .*22:18:20 UTC. B, no matching reentry/);
});
test('EMA length comparison respects width ties',async t=>{
 const p=await draft(t);assert.match(await p.say('compare EMA lengths two and three'),/E M A periods.*A 2.*B 3/);
 assert.match(await p.say('which was wider'),/4 tied/);
});
test('ATR what-if keeps active setting and needs explicit preview then approval',async t=>{
 const p=await draft(t);assert.match(await p.say('what if the A T R length was four?'),/3 shared readings.*A 3.*B 4/);
 assert.match(await p.say('which settings are active'),/Wilder A T R 3/);
 await p.say('preview the second setting?');assert.equal(p.asked.length,2);
 assert.match(await p.say('preview the second setting'),/Wilder A T R 4/);assert.equal(p.layers.length,0);
 await p.say(approve);assert.equal(p.layers.length,1);
});
test('source comparison does not change multiplier or marks',async t=>{
 const p=await draft(t);await p.say('mark breaks');
 assert.match(await p.say('compare sources high and low'),/A high.*B low/);
 assert.match(await p.say('preview option B'),/on low.*1.5 times.*Breaks/);
 assert.match(await p.say('undo that'),/on close.*Breaks/);
});
test('revising one comparison member leaves active settings alone',async t=>{
 const p=await draft(t);await p.say(compare);
 assert.match(await p.say('replace second with two'),/A 0.25.*B 2,/);
 assert.match(await p.say('replace first with zero point zero five'),/A 0.05.*B 2,/);
 assert.match(await p.say('what is still pending'),/1.5 times/);
});
test('ambiguous edit offers comparison and drops prior options',async t=>{
 const p=await draft(t);await p.say(compare);
 assert.match(await p.say('change multiplier to one point two or one point eight'),/Compare 1.2 and 1.8/);
 await p.say('choose first');assert.equal(p.asked.length,2);
 assert.match(await p.say('compare both'),/A 1.2.*B 1.8/);
 assert.match(await p.say('keep the original'),/1.5 times/);
 await p.say('choose second');assert.equal(p.asked.length,3);
});
test('interrupted comparison holds the first decimal',async t=>{
 const p=await draft(t);await p.say('compare multipliers one point five and',true);
 assert.match(await p.say('wait I meant point five'),/A 1.5.*B 0.5/);p.late();
 await p.say(approve);assert.equal(p.layers.length,0);
});
test('interrupted option replay cannot approve',async t=>{
 const p=await draft(t);await p.say(compare);await p.say('preview first',true);
 await p.say('stop');p.late();await p.say(approve);assert.equal(p.layers.length,0);
 await p.say('read it back');await p.say(approve);assert.equal(p.layers.length,1);
});
test('distance question labels the actual draft',async t=>{
 const p=await draft(t);await p.say(compare);
 assert.match(await p.say('compare the band distances'),/Active preview. Close 110, 3.75 below the upper band, 6.25 above the lower band/);
 assert.match(await p.say('latest widths'),/A 1.666666667, B 10/);
});
test('invalid and mixed alternatives do not touch the preview',async t=>{
 const p=await draft(t);
 for(const q of ['compare multipliers one point five and 1.50','compare multipliers one point and two','compare ATR periods two and four then approve drawing','compare multipliers one and twenty one'])await p.say(q);
 assert.equal(p.asked.length,1);
});
test('expired comparison cannot be selected',async t=>{
 const p=await draft(t);await p.say(compare);p.expire();await p.say('preview first');assert.equal(p.asked.length,2);
});
test('fresh edit clears older options',async t=>{
 const p=await draft(t);await p.say(compare);await p.say('change multiplier to two');await p.say('preview second');
 assert.equal(p.asked.length,3);assert.match(await p.say('read it back'),/2 times/);
});

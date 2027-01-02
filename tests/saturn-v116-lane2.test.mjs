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
 const s=await talk35(false,{speechChart:()=>p.state,chartState:()=>p.state,frameSize:320,
 setup(w){w.Date=class extends Date{static now(){return now;}};},
 receipt:async q=>{
  now+=80;const plan=tasks.setupReviewTurn(q,p.env)||tasks.planContext(q,p.env)||tasks.plan(q);
  const kind=plan?.[0]?.kind;routes.push(kind);
  return plan?.length===1&&['spreadTurn'].includes(kind)?await tasks.run(plan,p.env).then(r=>host(plan,r)??{text:r.text}):{ok:false,text:'Wrong route.'};
 },player:{quiet(){},aloud(text,done){now+=40;heard.push(text);if(freeze){late=done;freeze=false;}else done(true);return true;}}});
 t.after(()=>{s.live.dispose();for(const k of routes)assert.ok(['spreadTurn'].includes(k),k);});
 return {...p,...s,heard,routes,clock:()=>now,late:()=>late(true),expire(){now+=30000;},async say(q,hold=false){
  heard.length=0;freeze=hold;await s.voice(q);return heard.join(' ');
 }};
}
const preview='preview an average overlay of E M A two versus E M A three on close',approve='approve drawing';
async function draft(t,hold=false,host=handoff){
 const p=await session(t,host);
 assert.match(await p.say(preview,hold),/Overlay preview.*panel 2.*E M A 2 versus E M A 3.*7 plotted pairs.*2 crosses/);
 assert.equal(p.layers.length,0);return p;
}
test('page filter forwards preview, revised settings and real activation',async t=>{
 const p=await draft(t,false,handoff);
 assert.match(await p.say('change second to four'),/versus E M A 4/);
 const reply=await p.say(approve);
 assert.equal(p.layers.length,1);
 assert.match(reply,/Both averages added together/);
});
test('nested names and warmup',async t=>{
 const p=await session(t);
 assert.match(await p.say('preview an overlay of double EMA two versus triple EMA three'),/double E M A 2 versus triple E M A 3/);
 assert.match(await p.say('how many bars'),/6 warm-up bars, 3 plotted pairs/);
});
test('local settings, values and color bypass page',async t=>{
 const p=await draft(t),start=p.clock();
 assert.equal(await p.say('which periods?'),'First 2, second 3.');
 assert.equal(p.clock()-start,40);
 assert.match(await p.say('latest values'),/First 13.198902606, second 12.78125, spread 0.41765260631/);
 assert.match(await p.say('which color'),/Cyan first, amber second/);
 assert.equal(p.asked.length,1);
});
test('method alone then period alone then swap and undo',async t=>{
 const p=await draft(t);
 assert.match(await p.say('change first method to double EMA'),/double E M A 2/);
 assert.match(await p.say('change the second period to four'),/double E M A 2 versus E M A 4/);
 assert.match(await p.say('swap them'),/E M A 4 versus double E M A 2/);
 assert.match(await p.say('undo overlay edit'),/double E M A 2 versus E M A 4/);
});
test('direction includes singular and no markers, source independent',async t=>{
 const p=await draft(t);
 assert.match(await p.say('show down crossings only'),/1 down cross\./);
 assert.match(await p.say('mark no crosses'),/Lines only/);
 assert.match(await p.say('use open'),/on open.*Lines only/);
 assert.match(await p.say('which source'),/open prices/);
});
test('read comparisons and inspect a selected candle',async t=>{
 const p=await draft(t);
 assert.match(await p.say('which line is higher?'),/First line above. Gap widening/);
 assert.match(await p.say('first down line cross'),/Selected down at .* UTC/);
 assert.match(await p.say('that candle'),/Open .*high .*low .*close/i);
 assert.match(await p.say('what was the input'),/close input/);
 assert.match(await p.say('how many bars ago'),/completed bars?/);
});
test('signal inspection and equal-window comparison stay read only',async t=>{
 const p=await draft(t);await p.say('change second to four');
 assert.match(await p.say('signal period two'),/Read-only E M A 2 signal.*Selected up/);
 assert.match(await p.say('compare signal periods two and three'),/4 shared readings.*Same side 3, opposite 1/);
 assert.match(await p.say('is the signal drawn?'),/read-only/);
 assert.equal(p.layers.length,0);
});
test('interrupt and replace the second method without old callback approval',async t=>{
 const p=await draft(t,true);
 assert.match(await p.say('wait I meant change second to triple EMA two'),/versus triple E M A 2/);
 p.late();assert.match(await p.say(approve),/Both averages added/);
 assert.match(await p.say('which methods'),/triple E M A 2/);
 await p.say(approve);assert.equal(p.layers.length,1);
});
test('interrupted answer requires replay',async t=>{
 const p=await draft(t,true);await p.say('stop');p.late();await p.say(approve);
 assert.equal(p.asked.length,1);
 await p.say('read it back');await p.say(approve);assert.equal(p.layers.length,1);
});
test('mixed actions, ambiguous numbers, questions and expired approvals',async t=>{
 const p=await draft(t);
 for(const q of ['change first to three or four','compare signal periods two and two','swap them then approve drawing','approve drawing?',approve])await p.say(q);
 assert.equal(p.asked.length,1);await p.say('read it back');p.expire();await p.say(approve);assert.equal(p.asked.length,1);
});
test('panel switch rejects approval',async t=>{
 const p=await draft(t);p.state.activeChart=1;await p.say(approve);assert.equal(p.asked.length,1);
});
test('cancel preview',async t=>{
 const p=await draft(t);assert.match(await p.say('discard the overlay'),/cancelled/);assert.equal(p.layers.length,0);
});
test('actual page inspection fallback cannot arm approval',async t=>{
 let missing=false;
 const p=await draft(t,false,(steps,done)=>missing?null:handoff(steps,done));
 missing=true;
 const response=await p.say('which line is higher');
 assert.match(response,/above/i);
 {
  missing=false;
  await p.say(approve);assert.equal(p.layers.length,0);
  await p.say('read it back');await p.say(approve);assert.equal(p.layers.length,1);
 }
});
test('changed candle cannot produce spoken activation',async t=>{
 const p=await draft(t);p.bars[5].close=15;
 assert.doesNotMatch(await p.say(approve),/Both averages added/);
 assert.equal(p.layers.length,0);
});

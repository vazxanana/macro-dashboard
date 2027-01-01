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
async function draft(t,host=handoff){
 const p=await session(t,host);assert.match(await p.say(preview),/Overlay preview/);return p;
}
const compare='compare signal periods two and three';
test('page spelled comparison keeps engine invitation and enables immediate spoken settings',async t=>{
 const p=await session(t,handoff);
 assert.match(await p.say('Could you compare D E M A two versus T E M A three on close and mark exact crosses'),/1 cross, latest up.*approve drawing or cancel overlay/i);
 assert.match(await p.say('which periods'),/First 2, second 3/);assert.equal(p.asked.length,1);
});
test('read absolute gap and individual changes',async t=>{
 const p=await draft(t);
 assert.match(await p.say('how wide is the gap?'),/Absolute gap .* to 0.41765260631. widening/);
 assert.match(await p.say('how much did each line change'),/First changed by .+, second by .+/);
});
test('raw crossing evidence, equality and time',async t=>{
 const p=await draft(t);await p.say('first down line cross');
 assert.match(await p.say('why did it cross'),/Spread went from [\d.]+ to -/);
 assert.match(await p.say('how many equal readings'),/0 intervening equal readings/);
 assert.match(await p.say('when was that cross'),/down at .* UTC/);
});
test('signal context follows unqualified cross until explicitly reset',async t=>{
 const p=await draft(t);await p.say('signal period two');
 assert.match(await p.say('which signal period'),/Inspecting E M A 2/);
 assert.match(await p.say('first cross'),/Read-only E M A 2/);
 assert.match(await p.say('cross evidence'),/Spread minus signal went from/);
 await p.say('latest raw cross');assert.match(await p.say('which signal period'),/No signal selected/);
});
test('shared window, frequency and latest signal values stay scoped',async t=>{
 const p=await draft(t);await p.say(compare);
 assert.match(await p.say('which window'),/5 matched closed readings from .* UTC to .* UTC/);
 assert.match(await p.say('which signal crossed more'),/in 5 shared readings/);
 assert.match(await p.say('latest signal values'),/E M A 2, .+ spread \w+.*E M A 3,/);
 assert.match(await p.say('how often did they agree'),/5 shared readings. Same side \d+, opposite \d+, equality involved \d+/);
 assert.equal(p.layers.length,0);
});
test('revise comparison alone, then reset after overlay edit',async t=>{
 const p=await draft(t);await p.say(compare);
 assert.match(await p.say('replace the second signal with four'),/E M A 2.*E M A 4/);
 assert.match(await p.say('which periods'),/First 2, second 3/);
 await p.say('change second to four');assert.match(await p.say('which window'),/Which two signal periods/);
});
test('interrupted comparison retains first number and never arms approval',async t=>{
 const p=await draft(t);assert.match(await p.say('compare signal periods two and',true),/Compare signal 2/);
 assert.match(await p.say('wait I meant three'),/E M A 2.*E M A 3/);p.late();
 await p.say(approve);assert.equal(p.layers.length,0);
});
test('line alternatives require an offered number',async t=>{
 const p=await draft(t,handoff);
 assert.match(await p.say('change the second period to four or five'),/4 or 5/);
 assert.match(await p.say('repeat the question'),/second line, 4 or 5/);
 await p.say('six');await p.say('four?');await p.say('four and approve drawing');assert.equal(p.asked.length,1);
 assert.match(await p.say('five'),/versus E M A 5/);assert.equal(p.layers.length,0);
});
test('cancel one choice keeps the original preview',async t=>{
 const p=await draft(t);assert.match(await p.say('change first period'),/first line/);
 assert.match(await p.say('keep the original'),/E M A 2 versus E M A 3/);
 await p.say(approve);assert.equal(p.asked.length,1);
 await p.say('read it back');await p.say(approve);assert.equal(p.layers.length,1);
});
test('pending overlay survives attempted replacement',async t=>{
 const p=await draft(t);
 assert.match(await p.say('preview an overlay of double EMA two versus triple EMA three'),/pending/);
 assert.equal(p.asked.length,1);assert.match(await p.say('which methods'),/^E M A 2 versus E M A 3/);
});
test('stale period cannot revise settings',async t=>{
 const p=await draft(t);await p.say('change second period to');p.expire();await p.say('four');assert.equal(p.asked.length,1);
});
test('signal choices never become line edits',async t=>{
 const p=await draft(t);await p.say('signal period two or three');await p.say('use three');
 assert.equal(p.asked.at(-1),'signal period 3');assert.match(await p.say('which periods'),/First 2, second 3/);
});
test('actual page does not cache comparison without matching receipt',async t=>{
 const p=await draft(t,handoff);await p.say(compare);
 const answer=await p.say('which window');
 assert.match(answer,/matched closed readings/);
});
test('lost inspection receipt drops earlier comparison context',async t=>{
 let miss=false;
 const p=await draft(t,(plan,r)=>miss?null:handoff(plan,r));
 await p.say(compare);miss=true;await p.say('replace second signal with four');
 assert.match(await p.say('which window'),/Which two signal periods/);
});
test('interrupted line selection can revise only the requested period',async t=>{
 const p=await draft(t,handoff);
 await p.say('change second period to',true);
 assert.match(await p.say('wait I meant four'),/E M A 2 versus E M A 4/);
 p.late();assert.equal(p.layers.length,0);assert.equal(p.asked.at(-1),'change second to 4');
});

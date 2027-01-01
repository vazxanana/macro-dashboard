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

async function failed(t,kind='pair'){
 const p=await saved(t,kind==='pair'?[envelope]:[]);
 const answer=await p.say(kind==='pair'?'use ema three minus ema three on open':'use ema three plus minus point six atr twenty three on high');
 assert.match(answer,/Other settings retained/);
 return p;
}
async function mismatch(t,order='envelope'){
 const p=await session(t);
 const formulas=order==='pair'?[overlay,envelope]:[envelope,overlay];
 for(const [i,f] of formulas.entries()){
  if(i===1){
   if(order==='same')p.bars[5].open=109.25;
   else{
    const b=p.bars.at(-1);
    Object.assign(b,{open:110,close:110,high:111,low:109});
    p.bars.push({...b,time:b.time+60,close:999,high:999});
   }
  }
  for(const q of [f,approve])assert.ok((await tasks.run(tasks.planContext(q,p.env)||tasks.plan(q),p.env)).ok);
 }
 assert.match(await p.say(request),/do not share verified history/);return p;
}
test('recover exact failed settings after a plan review',async t=>{
 const p=await failed(t,'band');await p.say('review plan');
 assert.equal(await p.say('what did you keep?'),'Draft only. EMA 3 plus or minus 0.6 times ATR 23 on high.');
});
test('spoken true range amendment keeps EMA, multiplier and high source',async t=>{
 const p=await failed(t,'band');
 assert.match(await p.say('no, I meant ay tee are was four'),/E M A 3 on high.*0.6 times Wilder A T R 4/);
 assert.equal(p.layers.length,0);
});
test('fix only the EMA length from a split phonetic transcript',async t=>{
 const p=await saved(t);await p.say('use ema one plus minus point six atr three');
 assert.match(await p.say('sorry, I meant ee em ay length five'),/E M A 5.*0.6 times Wilder A T R 3/);
});
test('repair line one method while preserving open and identical lengths',async t=>{
 const p=await failed(t);assert.match(await p.say('change first method to double e m a'),/double E M A 3 versus E M A 3 on open/);
});
test('repair line two with triple smoothing',async t=>{
 const p=await failed(t);assert.match(await p.say('correct second method to triple exponential moving average'),/versus triple E M A 3 on open/);
});
test('uncertain EMA keeps the number and requests its line before sending',async t=>{
 const p=await failed(t);
 assert.match(await p.say('I meant ema four'),/Period 4 for the first or second/);assert.equal(p.asked.length,2);
 assert.match(await p.say('second one'),/E M A 3 versus E M A 4 on open/);assert.equal(p.layers.length,1);
});
test('a later question clears a pending period choice',async t=>{
 const p=await failed(t);await p.say('ema four');await p.say('what did you keep');const count=p.asked.length;
 await p.say('first one');assert.equal(p.asked.length,count);
});
test('source amendment and second correction retain every setting in a failed draft',async t=>{
 const p=await failed(t);await p.say('I meant source h l c three');
 assert.match(await p.say('read failed settings'),/EMA 3 minus EMA 3 on hlc3/i);
 assert.match(await p.say('actually first line four'),/4 versus E M A 3 on hlc3/i);
});
test('spoken decimal digits survive a multi-step correction',async t=>{
 const p=await failed(t,'band');await p.say('I meant multi plier point zero six');
 assert.match(await p.say('atr four'),/0.06 times Wilder A T R 4/);
});
test('the older study needs fresh evidence before an implicit revision',async t=>{
 const p=await mismatch(t);
 assert.match(await p.say('change older study multiplier to point six five'),/Ask which/);
 assert.equal(p.asked.length,1);
 assert.match(await p.say('which study ends earlier?'),/Envelope ends earlier/);
 assert.match(await p.say('change older study multi plier to point six five'),/0.65 times.*earlier overlay stays/);
 assert.equal(p.layers.length,2);
 assert.match(await p.say(approve),/Both studies verified/);
});
test('an earlier pair can receive a new second method by reference',async t=>{
 const p=await mismatch(t,'pair');assert.match(await p.say('which one is older?'),/Pair ends earlier/);
 assert.match(await p.say('revise older study second method to d e m a'),/versus double E M A 3/);
 assert.equal(p.layers.length,2);
});
test('read back both exact ending timestamps',async t=>{
 const p=await mismatch(t);assert.equal(await p.say('read both end times'),'Envelope through 2023-11-14 22:29:20 UTC. Pair through 2023-11-14 22:30:20 UTC.');
});
test('shared count does not imply matching history',async t=>{
 const p=await mismatch(t);assert.match(await p.say('how many shared readings?'),/^15 common plotted timestamps.*do not verify/);
});
test('common window answers with both endpoints',async t=>{
 const p=await mismatch(t);assert.equal(await p.say('when did they overlap?'),'Shared readings from 2023-11-14 22:15:20 UTC through 2023-11-14 22:29:20 UTC.');
});
test('equal end times and different inputs never imply an older study',async t=>{
 const p=await mismatch(t,'same');
 assert.match(await p.say("why don't my studies match?"),/Same end time, different input histories.*Original candles changed/);
 await p.say('change older study multiplier to two');assert.equal(p.asked.length,2);
});
test('do not treat alternatives, questions, or combined actions as edits',async t=>{
 const p=await failed(t);
 for(const q of ['first four or five','first line four?','second method to triple ema and approve drawing','source h l two and buy','second four then confirm watch','first for'])await p.say(q);
 assert.equal(p.asked.length,2);assert.equal(p.layers.length,1);
});
test('interrupted method readback requires separate review and explicit approval',async t=>{
 const p=await failed(t);await p.say('fix second method to double ema',true);await p.say('stop');p.late();
 await p.say(approve);assert.equal(p.layers.length,1);
 await p.say('review study');await p.say(approve);assert.equal(p.layers.length,2);
});
test('changed sample cannot validate a remembered older study',async t=>{
 const p=await mismatch(t);await p.say('which study ends earlier');p.bars[5].high++;
 assert.match(await p.say('change older study multiplier to one'),/history.*changed/);assert.equal(p.layers.length,2);
});

test('uncertain period loses its target after switching panels',async t=>{
 const p=await failed(t);await p.say('ema five');p.state.activeChart=1;
 await p.say('second one');assert.equal(p.asked.length,2);
});
test('a later choice of studies prevents using the old history reference',async t=>{
 const p=await mismatch(t);await p.say('which one is older');await p.say('choose pair one');
 assert.match(await p.say('change older study multiplier to two'),/Ask which/);
 assert.equal(p.asked.length,3);
});
test('the first line answer uses an explicit number and keeps the remaining period',async t=>{
 const p=await failed(t);await p.say('I meant ema five');
 assert.match(await p.say('first one'),/E M A 5 versus E M A 3 on open/);
 assert.equal(p.asked.at(-1),'fix first period to 5');
});

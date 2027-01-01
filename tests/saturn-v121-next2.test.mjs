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
const box='draw a support box over the last five closed candles',line='preview a resist ance trend line across the past four bars ending three bars ago',approve='approve drawing';
async function draft(t,q=box,hold=false){
 const p=await session(t);assert.match(await p.say(q,hold),/Panel 2 preview/);assert.equal(p.layers.length,0);return p;
}
test('completed trailing support box excludes forming candle',async t=>{
 const p=await session(t);const a=await p.say(box);
 assert.match(a,/22:25:20 to .*22:29:20 UTC, 5 candles.*89 to 90.*3 matching/);assert.doesNotMatch(a,/999/);
 await p.say(approve);assert.equal(p.layers.length,1);
});
test('split resistance and earlier trendline with slope',async t=>{
 const p=await session(t);assert.match(await p.say(line),/resistance line.*22:23:20 to .*22:26:20 UTC, 4 candles.*111 to 91.*-6.666666667/);
});
test('recover missing length with an interrupted prompt',async t=>{
 const p=await session(t);assert.match(await p.say('preview support box for last candles',true),/How many/);
 assert.match(await p.say('wait I meant five'),/support box.*5 candles/);p.late();assert.equal(p.asked.length,1);
});
test('slide both endpoints and preserve length',async t=>{
 const p=await draft(t,line);assert.match(await p.say('slide window back two bars'),/22:21:20 to .*22:24:20 UTC, 4/);
 assert.match(await p.say('move it forward one candle'),/22:22:20 to .*22:25:20 UTC, 4/);
});
test('absolute duration fixes start when shortening or growing',async t=>{
 const p=await draft(t,line);assert.match(await p.say('make it three candles'),/Start fixed.*22:23:20 to .*22:25:20 UTC, 3/);
 assert.match(await p.say('no I meant five instead'),/22:23:20 to .*22:27:20 UTC, 5/);
});
test('incremental duration and undo survive each other',async t=>{
 const p=await draft(t,line);await p.say('shorten by one bar');assert.match(await p.say('extend by two bars'),/5 candles/);
 assert.match(await p.say('undo last edit'),/3 candles/);
});
test('return to latest close without moving start',async t=>{
 const p=await draft(t,line);assert.match(await p.say('end at latest close'),/22:23:20 to .*22:29:20 UTC, 7 candles/);
});
test('side correction changes wick field without losing shape',async t=>{
 const p=await draft(t,line);assert.match(await p.say('no I meant support trend line'),/support line.*Endpoint lows 109 to 89/);
});
test('shape correction preserves side and duration',async t=>{
 const p=await draft(t);assert.match(await p.say('make it a support trendline'),/support line.*5 candles.*Endpoint lows/);
 assert.match(await p.say('switch to box'),/support box.*5 candles/);
});
test('select endpoint body, full candle and extreme',async t=>{
 const p=await draft(t);assert.match(await p.say('last candle'),/110 to 111|109 to 110/);
 assert.match(await p.say('use full candle'),/109 to 111 from last candle/);
 assert.match(await p.say('extreme candle'),/89 to 91 from first lowest low/);
});
test('window-only question and anchor evidence disarm until replay',async t=>{
 const p=await draft(t);assert.match(await p.say('which candles'),/^5 completed candles.*22:29:20 UTC\.$/);
 assert.match(await p.say('why there'),/Open 90, high 91, low 89, close 90/);
 await p.say(approve);assert.equal(p.layers.length,0);await p.say('read it back');await p.say(approve);
 assert.equal(p.layers.length,1);assert.match(await p.say('review level'),/Approved.*support box/);
});
test('ambiguous counts, offsets and mixed initial requests stay local',async t=>{
 const p=await session(t);
 for(const q of ['five or six bars','five bars ending two or three bars ago','four bars then approve drawing','one candle','five bars?'])await p.say('draw support box over last '+q);
 assert.equal(p.asked.length,0);
});
test('no partial edit from combined side and shape',async t=>{
 const p=await draft(t);assert.match(await p.say('make it a resistance line'),/one at a time/);
 await p.say('approve drawing?');await p.say(approve);assert.equal(p.asked.length,1);
});
test('late interrupted readback cannot arm',async t=>{
 const p=await draft(t,line,true);await p.say('stop');p.late();await p.say(approve);assert.equal(p.layers.length,0);
 await p.say('review preview');await p.say(approve);assert.equal(p.layers.length,1);
});
test('out of bounds edit retains proposal for review and cancellation',async t=>{
 const p=await draft(t);await p.say('move forward three bars');assert.match(await p.say('review preview'),/5 candles/);
 assert.match(await p.say('cancel drawing'),/cancelled/);assert.equal(p.layers.length,0);
});
test('expired, different panel and changed history prevent attachment',async t=>{
 for(const change of [p=>p.expire(),p=>p.state.activeChart=1,p=>p.bars[13].low--]){
  const p=await draft(t);change(p);await p.say(approve);assert.equal(p.layers.length,0);
 }
});

import {test} from 'node:test';
import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
const tasks=createRequire(import.meta.url)('../assets/pet-tasks.js');
const request='mark and watch supply for breaks and demand for retests';
function page(){
 const state={market:'xau',frame:'1h',ready:true,activeChart:1,layout:1},layers=[];
 const bars=Array.from({length:60},(_,i)=>({time:1700000000+i*3600,open:10,close:10,high:11,low:9,
 ...({52:{open:12,close:11,high:15,low:10},54:{close:9},55:{open:8,close:9,high:10,low:5},57:{close:11}})[i]}));
 const cx={market:()=>state.market,interval:()=>state.frame,TZ:0,replay:()=>false,bars:()=>bars,
 series:{attachPrimitive:l=>layers.push(l),detachPrimitive:l=>layers.splice(layers.indexOf(l),1)}};
 const env={drawingChart:()=>cx,chartState:()=>state,now:()=>1000};
 const ask=q=>tasks.run(tasks.planContext(q,env)||tasks.plan(q),env);
 const advance=()=>bars.push({...bars.at(-1),time:bars.at(-1).time+3600});
 async function approve(q=request){
  const result=await ask(q);assert.ok(result.ok,result.text);
  const applied=await ask('approve drawing');assert.ok(applied.ok,applied.text);
 }
 return {state,cx,env,ask,bars,layers,advance,approve,suggest:()=>tasks.suggestZoneRoutine(env)};
}
async function trained(){
 const p=page();await p.ask('learn my zone routines');await p.approve();p.advance();
 await p.approve('mark and watch demand for visits and supply for breaks');p.advance();
 return p;
}
test('Only opted in approved choices are counted, with one observation per candle',async()=>{
 const p=page();await p.approve();p.advance();await p.ask('learn my zone routines');
 await p.ask(request);await p.ask('cancel zone plan');
 assert.match((await p.ask('review my zone routines')).text,/No approved/);
 await p.approve();await p.approve('mark and watch demand for returns');
 assert.match((await p.ask('review my zone routines')).text,/1 of the last 1.*demand for returns/);
 assert.equal((await p.ask('preview my usual zones')).ok,false);
});
test('Matching plans in either order offer one fresh preview without applying it',async()=>{
 const p=await trained();assert.equal(p.suggest(),'');
 await p.ask('stop watching zones');
 assert.match(p.suggest(),/2 of the last 2.*demand for visits.*supply for breaks/);
 assert.equal(p.suggest(),'');assert.equal(p.layers.length,2);
 p.bars[52].high=18;
 const preview=await p.ask('preview my usual zones');
 assert.match(preview.text,/supply 12 to 18.*approve drawing/);
 assert.equal(p.layers.length,2);assert.match((await p.ask('zone watch status')).text,/No active/);
 assert.ok((await p.ask('approve drawing')).ok);
});
test('Undo retracts evidence, and a changed latest choice suppresses an old favorite',async()=>{
 const p=await trained();await p.approve('mark and watch demand for returns');p.advance();
 await p.ask('stop watching zones');assert.equal(p.suggest(),'');
 await p.ask('undo Saturn drawing');assert.match(p.suggest(),/2 of the last 2/);
 await p.ask('undo Saturn drawing');assert.match((await p.ask('review my zone routines')).text,/1 of the last 1/);
});
test('Scope, muting, pause and selective deletion keep routines isolated',async()=>{
 const p=await trained();await p.ask('stop watching zones');p.state.frame='5m';
 assert.equal(p.suggest(),'');await p.ask('forget zone routine on this chart');p.state.frame='1h';
 await p.ask('mute zone suggestions');assert.equal(p.suggest(),'');
 await p.ask('unmute zone suggestions');assert.match(p.suggest(),/xau 1h/);
 await p.ask('pause zone learning');assert.equal((await p.ask('preview my usual zones')).ok,false);
 await p.ask('learn my zone routines');await p.ask('forget zone routine on this chart');
 assert.match((await p.ask('review my zone routines')).text,/No approved/);
});
test('Unrelated pending previews, missing levels and replay suppress suggestions',async()=>{
 const p=await trained();await p.ask('stop watching zones');await p.ask('mark demand');
 assert.equal(p.suggest(),'');assert.equal((await p.ask('preview my usual zones')).ok,false);
 assert.ok((await p.ask('approve drawing')).ok);
 p.cx.replay=()=>true;assert.equal(p.suggest(),'');p.cx.replay=()=>false;
 p.bars[52].high=12;assert.equal(p.suggest(),'');p.bars[52].high=15;
 assert.match(p.suggest(),/approved/);
});
test('Routine history expires after 30 minutes and respects global clearing and chat reset',async()=>{
 for(const action of ['expired','chat','forget habits','forget all learning','forget zone routines']){
  const p=await trained();
  if(action==='expired')p.env.now=()=>1801000;
  else if(action==='chat')tasks.clearSetupQuestion(p.env);
  else if(action==='forget zone routines')await p.ask(action);
  else tasks.planContext(action,p.env);
  assert.match((await p.ask('review my zone routines')).text,/No approved/);
 }
});
function device(){
 const data=new Map(),key='aureum.saturn.learning.v2:owner';
 const d={time:Date.UTC(2026,3,15,12),data,key};
 const disk={getItem:k=>data.get(k),setItem:(k,v)=>{if(!d.readonly)data.set(k,v);},removeItem:k=>data.delete(k)};
 d.open=(user='owner')=>{
  const p=page(),brain=tasks.brain(user,()=>disk,()=>disk,()=>d.time);
  Object.assign(p.env,{goalAccess:brain.goalAccess,zonePrefs:brain.zonePrefs,now:()=>d.time});
  return {...p,brain};
 };
 d.seed=async()=>{
  const p=d.open();p.brain.respond('start learning');await p.ask('learn my zone routines');
  await p.approve();p.advance();await p.approve();
  const pin=await p.ask('pin my zone routine');assert.ok(pin.ok,pin.text);
  return p;
 };
 return d;
}
test('Explicit pins survive a new visit with settings only and recalculate current levels',async()=>{
 const d=device();await d.seed();
 const [row]=JSON.parse(d.data.get(d.key)).zonePrefs;
 assert.deepEqual(Object.keys(row).sort(),['count','day','frame','kind','market','watchPlan']);
 assert.deepEqual(row.watchPlan,[{side:'demand',filter:'visits'},{side:'supply',filter:'breaks'}]);
 const p=d.open();p.bars[52].high=18;
 const preview=await p.ask('preview pinned zone routine');
 assert.match(preview.text,/supply 12 to 18.*approve drawing/);assert.equal(p.layers.length,0);
 assert.ok((await p.ask('approve drawing')).ok);
});
test('Pins require repeated approvals, owner access and enabled chart learning',async()=>{
 const d=device(),p=d.open();p.brain.respond('start learning');await p.ask('learn my zone routines');await p.approve();
 assert.equal((await p.ask('pin my zone routine')).ok,false);
 p.advance();await p.approve();assert.ok((await p.ask('pin my zone routine')).ok);
 assert.equal((await d.open('fred').ask('show pinned zone routines')).ok,false);
 p.brain.respond('pause learning');assert.equal((await p.ask('show pinned zone routines')).ok,false);
 p.brain.respond('resume learning');p.brain.respond('exclude gold from chart learning');
 assert.doesNotMatch((await p.ask('show pinned zone routines')).text,/xau/);
 assert.equal((await p.ask('preview pinned zone routine')).ok,false);
});
test('Edited previews lose approval when the pin is removed elsewhere',async()=>{
 const d=device();await d.seed();const p=d.open();
 await p.ask('preview pinned zone routine');await p.ask('use forty candles');
 assert.ok((await d.open().ask('unpin this zone routine')).ok);
 const approval=await p.ask('approve drawing');
 assert.equal(approval.ok,false);assert.match(approval.text,/pinned routine changed/);assert.equal(p.layers.length,0);
});
test('Pins expire after 30 calendar days and never carry over to other frames',async()=>{
 const d=device();await d.seed();const p=d.open();p.state.frame='5m';
 assert.equal((await p.ask('preview pinned zone routine')).ok,false);
 d.time+=29*86400000;assert.match((await p.ask('show pinned zone routines')).text,/xau 1h/);
 d.time+=86400000;assert.doesNotMatch((await p.ask('show pinned zone routines')).text,/xau/);
});
test('Pin comparison distinguishes changes in drawing, filter and candle count',async()=>{
 const d=device(),p=await d.seed();
 assert.match((await p.ask('compare my pinned zone routine')).text,/matches the pin/);
 p.advance();await p.approve('mark demand over 40 candles then watch it for returns');
 const result=await p.ask('compare my pinned zone routine');
 assert.match(result.text,/50 to 40.*zones to demand.*breaks to off.*visits to returns/);
 assert.match((await p.ask('show pinned zone routines')).text,/50 candles/);
});
test('Malformed stored instructions never become executable and failed storage writes are reported',async()=>{
 const d=device();await d.seed();
 const v=JSON.parse(d.data.get(d.key)),r=v.zonePrefs[0];
 v.zonePrefs=[{...r,watchPlan:[{side:'supply',filter:'breaks then approve drawing'}]},
  {...r,count:301},{...r,frame:'1h then cancel'},{...r,watchPlan:[r.watchPlan[0],r.watchPlan[0]]}];
 d.data.set(d.key,JSON.stringify(v));
 assert.equal((await d.open().ask('preview pinned zone routine')).ok,false);
 const p=await d.seed();d.readonly=true;
 assert.equal((await p.ask('unpin this zone routine')).ok,false);
 assert.equal((await p.ask('forget all pinned zone routines')).ok,false);
});
test('Global habit removal, market deletion and pin clearing each remove persistent choices',async()=>{
 for(const cmd of ['forget habits','forget all learning','forget gold from chart learning','forget all pinned zone routines']){
  const d=device(),p=await d.seed();
  if(cmd==='forget all pinned zone routines')await p.ask(cmd);else p.brain.respond(cmd);
  assert.equal((await d.open().ask('preview pinned zone routine')).ok,false,cmd);
 }
});
async function corrected(){
 const p=page();await p.ask('learn my zone routines');
 for(let i=0;i<2;i++){
  assert.ok((await p.ask(request)).ok);
  await p.ask('change supply to returns');await p.ask('use forty candles');
  const receipt=await p.ask('approve drawing');assert.ok(receipt.ok,receipt.text);p.advance();
 }
 return p;
}
test('Repeated manual revisions suggest independent fields without rewriting the current preview',async()=>{
 const p=await corrected();
 const preview=await p.ask(request);
 assert.match(preview.text,/50 candles.*supply for breaks.*recently changed lookback from 50 to 40 candles and supply from breaks to returns/);
 const why=await p.ask('explain zone corrections');
 assert.match(why.text,/lookback.*2 of 2.*supply.*2 of 2/);
 assert.equal(p.layers.length,2);
 const updated=await p.ask('preview my usual corrections');
 assert.match(updated.text,/40 candles.*supply for returns and demand for visits/);
 assert.equal(p.layers.length,2);
 assert.ok((await p.ask('approve drawing')).ok);
 assert.match((await p.ask('zone watch status')).text,/supply • returns/);
 p.advance();await p.ask(request);
 assert.match((await p.ask('explain zone corrections')).text,/2 of 2/);
});
test('Selective correction preserves other manual edits and supports undo without extending time',async()=>{
 const p=await corrected();await p.ask(request);p.env.now=()=>26000;
 await p.ask('change demand to breaks');
 const supply=await p.ask('use the supply correction');
 assert.match(supply.text,/50 candles.*supply for returns and demand for breaks.*within 5 seconds/);
 const range=await p.ask('preview my usual lookback correction');
 assert.match(range.text,/40 candles.*supply for returns and demand for breaks/);
 assert.match((await p.ask('undo zone plan edit')).text,/50 candles.*supply for returns/);
 p.env.now=()=>31000;assert.equal((await p.ask('approve drawing')).ok,false);
});
test('A different recent approval suppresses stale preferences for the fields it contradicts',async()=>{
 const p=await corrected();await p.ask(request);
 assert.match((await p.ask('keep my original settings')).text,/50 candles.*supply for breaks/);
 assert.ok((await p.ask('approve drawing')).ok);p.advance();
 assert.doesNotMatch((await p.ask(request)).text,/recently changed/);
});
test('Cancelled changes and undone drawings do not count as correction evidence',async()=>{
 const p=await corrected();await p.ask('undo Saturn drawing');
 await p.ask(request);await p.ask('change supply to returns');await p.ask('cancel zone plan');p.advance();
 assert.doesNotMatch((await p.ask(request)).text,/recently changed/);
});
test('Forgetting corrections retains routines but invalidates a pending correction',async()=>{
 const p=await corrected();await p.ask(request);
 await p.ask('forget zone corrections');
 assert.equal((await p.ask('preview my usual corrections')).ok,false);
 assert.equal((await p.ask('approve drawing')).ok,false);
 assert.match((await p.ask('review my zone routines')).text,/2 of the last 2/);
 assert.doesNotMatch((await p.ask('review zone plan')).text,/recently changed/);
});
test('Correction prompts respect pause, muting, scope and expiry',async()=>{
 for(const change of ['pause zone learning','mute zone suggestions','frame','time']){
  const p=await corrected();
  if(change==='frame')p.state.frame='5m';
  else if(change==='time')p.env.now=()=>1801000;
  else await p.ask(change);
  const preview=await p.ask(request);
  assert.ok(preview.ok,preview.text);assert.doesNotMatch(preview.text,/recently changed/);
 }
});

async function drift(counts=[40,40]){
 const d=device(),p=await d.seed();
 for(const count of counts){
  p.advance();await p.ask(request);
  await p.ask('change supply to returns');
  const edit=await p.ask('use '+count+' candles');assert.ok(edit.ok,edit.text);
  const result=await p.ask('approve drawing');assert.ok(result.ok,result.text);
 }
 p.advance();await p.ask('stop watching zones');
 return {...p,d};
}
test('A proactive reminder explains the pin conflict once and leaves storage unchanged',async()=>{
 const p=await drift(),saved=p.d.data.get(p.d.key);
 assert.match(p.suggest(),/Compared with your pin.*50 to 40.*supply changed from breaks to returns.*preview pinned/);
 assert.equal(p.suggest(),'');
 assert.equal(p.d.data.get(p.d.key),saved);
});
test('A user-led comparison preempts the same suggestion without muting new approvals',async()=>{
 const p=await drift();
 await p.ask('compare my pinned zone routine');
 const topic=tasks.zoneComparisonToken(p.env);
 assert.equal(p.suggest(),'');
 assert.equal(tasks.zoneComparisonToken(p.env),topic);
 assert.match((await p.ask('What about demand?')).text,/Latest approval/);
 assert.equal(p.suggest(),'');
 await p.approve('preview my usual zones');
 p.advance();await p.ask('stop watching zones');
 assert.match(p.suggest(),/Compared with your pin/);
});
test('Separate previews reuse only the requested part of a recent plan and preserve the pin',async()=>{
 const p=await drift();
 assert.match((await p.ask('compare my pinned zone routine')).text,/preview pin with recent lookback.*preview pin with recent filters/);
 assert.match((await p.ask('preview pin with recent lookback')).text,/40 candles.*supply for breaks/);
 assert.equal((await p.ask('preview pin with recent filters')).ok,false);
 await p.ask('cancel zone plan');
 assert.match((await p.ask('preview pin with recent filters')).text,/50 candles.*supply for returns/);
 assert.equal(p.layers.length,4);
 assert.match((await p.ask('zone watch status')).text,/No active/);
 const approved=await p.ask('approve drawing');assert.ok(approved.ok,approved.text);
 assert.match((await p.ask('zone watch status')).text,/supply • returns/);
 assert.match((await p.d.open().ask('show pinned zone routines')).text,/50 candles.*supply for breaks/);
});
test('Consistent filters are usable even when the lookback varies',async()=>{
 const p=await drift([45,40]);
 assert.equal((await p.ask('preview pin with recent lookback')).ok,false);
 assert.match((await p.ask('preview pin with recent filters')).text,/50 candles.*supply for returns/);
});
test('Edited mixed previews require both the pin and recent learning through approval',async()=>{
 for(const action of ['pause zone learning','forget zone routine on this chart','forget zone routines','expire','remove']){
  const p=await drift();
  assert.ok((await p.ask('preview pin with recent lookback')).ok);
  assert.ok((await p.ask('change supply to visits')).ok);
  if(action==='remove')await p.d.open().ask('unpin this zone routine');
  else if(action==='expire')p.d.time+=1800000;
  else await p.ask(action);
  assert.equal((await p.ask('approve drawing')).ok,false,action);
  assert.equal(p.layers.length,4);
 }
});

test('A comparison supports side questions and evidence before a spoken selection',async()=>{
 const p=await drift();await p.ask('compare my pinned zone routine');
 assert.match((await p.ask('What about supply?')).text,/Saved setting is breaks.*Latest approval is returns/);
 assert.match((await p.ask('How about the demand side?')).text,/visits.*visits/);
 assert.match((await p.ask('How often?')).text,/2 of the last 3.*xau 1h/);
 assert.match((await p.ask('Saturn, could you use just the filters please?')).text,/50 candles.*supply for returns/);
 assert.equal(p.layers.length,4);
});
test('A proactive comparison can be answered without a new explicit comparison',async()=>{
 const p=await drift();assert.match(p.suggest(),/Compared with/);
 assert.match((await p.ask('why?')).text,/2 of the last 3/);
 assert.match((await p.ask('use the recent one')).text,/40 candles.*supply for returns/);
 assert.equal(p.layers.length,4);
});
test('An ambiguous reply offers eligible choices and never approves a drawing',async()=>{
 const p=await drift([45,40]);await p.ask('compare my pinned zone routine');
 const options=await p.ask('yes');
 assert.match(options.text,/Which settings.*saved one.*just the filters/);
 assert.doesNotMatch(options.text,/recent one|just the lookback/);
 assert.match((await p.ask('use the recent one')).text,/need two matching/);
 assert.match((await p.ask('go with the original')).text,/50 candles.*supply for breaks/);
 assert.equal(p.layers.length,4);
});
test('Comparison replies expire without renewal and reject chart changes or revoked pins',async()=>{
 for(const change of ['time','market','frame','replay','pin','access']){
  const p=await drift();await p.ask('compare my pinned zone routine');
  p.d.time+=85000;assert.match((await p.ask('why')).text,/chart snapshots/);
  if(change==='time')p.d.time+=5000;
  if(change==='market')p.state.market='eurusd';
  if(change==='frame')p.state.frame='5m';
  if(change==='replay')p.cx.replay=()=>true;
  if(change==='pin')await p.d.open().ask('unpin this zone routine');
  if(change==='access')p.brain.respond('pause learning');
  assert.match((await p.ask('just the look back')).text,/no longer current/,change);
  assert.equal((await p.ask('approve drawing')).ok,false);
 }
});
test('Unrelated requests and resetting the conversation release comparison phrases',async()=>{
 for(const reset of [false,true]){
  const p=await drift();await p.ask('compare my pinned zone routine');
  if(reset)tasks.clearSetupQuestion(p.env);else tasks.planContext('tell me about inflation',p.env);
  assert.equal(tasks.planContext('use the recent one',p.env)?.[0]?.action==='comparison',false);
 }
});
test('Frequency counts ties, other plans and equivalent settings without double counting',async()=>{
 const p=await drift([45,40]);await p.ask('compare my pinned zone routine');
 assert.match((await p.ask('Which one did I use more?')).text,/1 matched your saved.*1 matched the latest.*1 matched neither.*tied/);
 assert.match((await p.ask("What's different?")).text,/50 to 40.*breaks to returns/);
 const a=await device().seed();await a.ask('compare my pinned zone routine');
 assert.match((await a.ask('which is more common')).text,/same settings/);
 const b=await drift();await b.ask('compare my pinned zone routine');
 assert.match((await b.ask('which do I use more often')).text,/Latest settings were more common/);
});

import {talk35} from './helpers/talk.mjs';
async function routineCall(t){
 const p=await drift();
 const call=await talk35(false,{speechChart:()=>p.state,zoneComparison:()=>tasks.zoneComparisonToken(p.env),
  ask:async q=>(await p.ask(q))?.text||'Unknown request.'});
 t.after(()=>call.live.dispose());
 return {...p,...call};
}
test('Talk clarifies a comparison side and reuses a pronunciation only when requested',async t=>{
 const p=await routineCall(t);
 assert.match(await p.voice('Saturn, compare my pin zone routine.'),/lookback changed/i);
 assert.match(await p.voice('What about the man?'),/supply or demand/i);
 assert.equal(p.asked.length,1);
 assert.match(await p.voice('Remember demand'),/visits/i);
 assert.match(await p.voice('How about the man?'),/visits/i);
 assert.equal(p.asked.at(-1),'what about demand');
 assert.match(await p.voice('What about sup ply?'),/supply or demand/i);
 assert.match(await p.voice('I meant supply'),/breaks.*returns/i);
 assert.match(await p.voice('How about sup ply?'),/supply or demand/i);
 assert.equal(p.layers.length,4);
});
test('Talk asks before reinterpreting ambiguous settings and rejects vague agreement',async t=>{
 const p=await routineCall(t);
 await p.voice('Compare my pinned zone routine');
 assert.match(await p.voice('Just the fillers'),/filters or candle count/i);
 assert.match(await p.voice('Yes'),/filters or candle count/i);
 assert.match(await p.voice('Demand'),/filters or candle count/i);
 assert.equal(p.asked.length,1);
 assert.match(await p.voice('I meant filters'),/50 candles/i);
 assert.equal(p.asked.at(-1),'just the filters');
 assert.equal(p.layers.length,4);
});
test('Talk takes a complete in-sentence revision without submitting the earlier choice',async t=>{
 const p=await routineCall(t);
 await p.voice('Compare my pinned zone routine');
 assert.match(await p.voice('Use the filters, no I meant the candle count.'),/40 candles/i);
 assert.deepEqual(p.asked,['compare my pinned zone routine','just the lookback']);
 assert.equal(p.layers.length,4);
});
test('Speech repairs are tied to the original chart and comparison',async t=>{
 for(const change of ['chart','expired','replaced']){
  const p=await routineCall(t);
  await p.voice('Compare my pinned zone routine');
  assert.match(await p.voice('Just the look bag'),/filters or candle count/i);
  if(change==='chart')p.state.frame='5m';
  if(change==='expired')p.d.time+=90000;
  if(change==='replaced')await p.ask('compare my pinned zone routine');
  assert.match(await p.voice('candle count'),/changed|expired/i,change);
  assert.equal(p.asked.length,1);
 }
});
test('Talk keeps the menu on screen when reading individual comparisons',async t=>{
 const p=await routineCall(t);
 await p.voice('Compare my pinned zone routine');
 const demand=await p.voice('What about demand?');
 assert.match(demand,/both use visits/i);
 assert.doesNotMatch(demand,/preview with|use the saved/i);
 const supply=await p.voice('What about supply?');
 assert.match(supply,/saved breaks.*approved returns/i);
 assert.doesNotMatch(supply,/preview with|use the saved/i);
 const freq=await p.voice('Which did I use more?');
 assert.match(freq,/latest settings were more common/i);
 assert.doesNotMatch(freq,/preview with/i);
});

async function deviceCall(t,p){
 const call=await talk35(false,{speechChart:()=>p.state,zoneComparison:()=>tasks.zoneComparisonToken(p.env),
  zonePreview:()=>tasks.zonePreviewToken(p.env),zoneSounds:p.brain.zoneSounds,ask:async q=>(await p.ask(q))?.text||'Unknown request.'});
 t.after(()=>call.live.dispose());return call;
}
test('Only explicit saves carry a confirmed pronunciation across calls on the same market',async t=>{
 const d=device(),p=await d.seed(),a=await deviceCall(t,p);
 assert.match(await a.voice('save that pronunciation for future calls'),/first confirm/i);
 await a.voice('compare my pinned zone routine');
 await a.voice('what about the man');await a.voice('remember demand');
 assert.deepEqual(p.brain.zoneSounds('list','xau'),[]);
 assert.match(await a.voice('save that pronunciation for future calls'),/30 days/i);
 const [row]=JSON.parse(d.data.get(d.key)).zoneSounds;
 assert.deepEqual(Object.keys(row).sort(),['day','market','side','sound']);
 p.state.market='eurusd';
 assert.match(await a.voice('watch the man for returns'),/supply or demand/i);
 p.state.market='xau';
 const b=await deviceCall(t,p);
 assert.match(await b.voice('review device zone pronunciations'),/the man means demand/i);
 await b.voice('compare my pinned zone routine');
 assert.match(await b.voice('what about the man'),/both use visits/i);
 await b.voice('watch the man for returns');
 assert.equal(b.asked.at(-1),'watch demand for returns');
 assert.match(await b.voice('forget device zone pronunciation for the man'),/removed/i);
 assert.match(await b.voice('watch the man for returns'),/supply or demand/i);
 assert.equal(p.brain.zonePrefs('list').length,1);
});
test('Paired requests recheck saved choices if one pronunciation is revoked during clarification',async t=>{
 const d=device(),p=await d.seed(),a=await deviceCall(t,p);
 p.brain.zoneSounds('save','xau','the man','demand');
 assert.match(await a.voice('watch the man and sup ply for visits'),/second watch/i);
 d.open().brain.zoneSounds('clear');
 assert.match(await a.voice('supply'),/pronunciation changed/i);
 assert.equal(a.asked.length,0);
});
test('Multiple confirmations need a named selection and failed storage keeps the call choice',async t=>{
 const d=device(),p=await d.seed(),a=await deviceCall(t,p);
 await a.voice('watch the man and sup ply for visits');
 await a.voice('remember demand');await a.voice('remember supply');
 assert.match(await a.voice('save that pronunciation for future calls'),/include the phrase/i);
 d.readonly=true;
 assert.match(await a.voice('save zone pronunciation for sup ply for future calls'),/could not verify/i);
 d.readonly=false;
 assert.match(await a.voice('save zone pronunciation for sup ply for future calls'),/30 days/i);
 assert.match(await a.voice('save that pronunciation for future calls'),/30 days/i);
 const b=await deviceCall(t,d.open());
 await b.voice('watch the man and sup ply for visits');
 assert.equal(b.asked.at(-1),'watch demand for visits and supply for visits');
 assert.match(await b.voice('forget all device zone pronunciations'),/cleared/i);
 assert.deepEqual(p.brain.zoneSounds('list','xau'),[]);
});
test('Device words respect access, market exclusions, expiry and learning removal',async()=>{
 const d=device(),p=await d.seed(),words=p.brain.zoneSounds;
 assert.ok(words('save','xau','the man','demand'));
 assert.equal(d.open('fred').brain.zoneSounds('list','xau'),false);
 p.brain.respond('pause learning');assert.equal(words('list','xau'),false);
 p.brain.respond('resume learning');p.brain.respond('exclude gold from chart learning');
 assert.equal(words('list','xau'),false);
 p.brain.respond('include gold in chart learning');
 assert.ok(words('save','xau','the man','demand'));
 p.brain.respond('forget gold from chart learning');assert.deepEqual(words('list','xau'),[]);
 assert.ok(words('save','xau','the man','demand'));
 d.time+=30*86400000;assert.deepEqual(words('list','xau'),[]);
 assert.ok(words('save','xau','the man','demand'));
 p.brain.respond('forget habits');assert.deepEqual(words('list','xau'),[]);
});
test('Exact side names, arbitrary text and duplicate mappings cannot be injected as pronunciations',async()=>{
 const d=device(),p=await d.seed(),words=p.brain.zoneSounds;
 for(const sound of ['supply','approve drawing','demand','anything else'])assert.equal(words('save','xau',sound,'demand'),false);
 assert.equal(words('save','xau','the man','buy'),false);
 words('save','xau','the man','demand');
 const data=JSON.parse(d.data.get(d.key));data.zoneSounds.push({...data.zoneSounds[0],side:'supply'});
 d.data.set(d.key,JSON.stringify(data));assert.deepEqual(words('list','xau'),[]);
});
test('Typed management displays remaining days and supports deletion with the microphone off',async()=>{
 const d=device(),p=await d.seed(),b=p.brain;
 b.zoneSounds('save','xau','the mand','demand');d.time+=86400000;
 const review=b.respond('review device zone pronunciations','xau');
 assert.equal(review.private,true);assert.match(review.text,/the mand.*demand.*29 days/);
 assert.match(b.respond('forget device zone pronunciation for the mand','xau').text,/Removed/);
 assert.deepEqual(b.zoneSounds('list','xau'),[]);
 b.zoneSounds('save','xau','the mand','demand');b.respond('pause learning');
 assert.match(b.respond('forget all device zone pronunciations').text,/Cleared/);
 b.respond('resume learning');assert.deepEqual(b.zoneSounds('list','xau'),[]);
});

test('Talk stages a single drawing with saved pronunciation and a spoken candle count',async t=>{
 const d=device(),p=d.open();p.brain.respond('start learning');
 p.brain.zoneSounds('save','xau','the man','demand');
 const a=await deviceCall(t,p);
 await a.voice('Saturn, draw and monitor the man for brakes over the last forty candles.');
 assert.deepEqual(a.asked,['mark demand over 40 candles then watch demand for breaks']);
 assert.equal(p.layers.length,0);
 assert.match((await p.ask('zone watch status')).text,/No active/);
 const result=await p.ask('approve drawing');assert.ok(result.ok,result.text);
 assert.equal(p.layers.length,1);
 assert.match((await p.ask('zone watch status')).text,/demand • breaks/);
});
test('Talk retains both filters, permits readback and revises the range before resolving both sides',async t=>{
 const p=device().open(),a=await deviceCall(t,p);
 assert.match(await a.voice('Mark and watch sup ply for brakes and the man for re tests over fifty candles'),/first watch/i);
 assert.match(await a.voice('what did you hear'),/breaks.*retests.*50 candles/i);
 assert.match(await a.voice('use forty two candles'),/42 candles/i);
 assert.match(await a.voice('remember supply'),/second watch/i);
 assert.match(await a.voice('yes'),/second watch/i);
 assert.equal(a.asked.length,0);
 await a.voice('demand for returns');
 assert.deepEqual(a.asked,['mark supply and demand over 42 candles then watch supply for breaks and demand for returns']);
 assert.equal(p.layers.length,0);
 assert.match((await p.ask('zone watch status')).text,/No active/);
 const applied=await p.ask('approve drawing');assert.ok(applied.ok,applied.text);
 assert.match((await p.ask('zone watch status')).text,/supply • breaks/);
 assert.match((await p.ask('zone watch status')).text,/demand • returns/);
});
test('Pronouns bind to the requested drawings with no inferred extra zone',async t=>{
 const p=device().open(),a=await deviceCall(t,p);
 await a.voice('Draw supply and demand over forty candles then watch both for re tests');
 assert.equal(a.asked.at(-1),'mark supply and demand over 40 candles then watch supply for retests and demand for retests');
 await p.ask('cancel zone plan');
 assert.match(await a.voice('Plot the mand over thirty candles and monitor it for visits'),/supply or demand/i);
 assert.match(await a.voice('second demand'),/only one watch/i);
 await a.voice('demand');
 assert.equal(a.asked.at(-1),'mark demand over 30 candles then watch demand for visits');
 await p.ask('cancel zone plan');
 assert.match(await a.voice('mark supply then watch both for breaks'),/one zone or both/i);
 assert.equal(a.asked.length,2);
});
test('Invalid lookbacks, changes of panel and cancellation leave combined requests unapplied',async t=>{
 const p=device().open(),a=await deviceCall(t,p);
 assert.match(await a.voice('mark and watch demand for visits over five candles'),/10 to 300/);
 await a.voice('mark and watch the man for brakes');
 assert.match(await a.voice('use five candles'),/10 to 300/);
 assert.match(await a.voice('cancel zone request'),/cancelled/i);
 await a.voice('mark and watch the man for brakes');
 p.state.activeChart=2;
 assert.match(await a.voice('demand'),/chart changed/i);
 assert.equal(a.asked.length,0);
 assert.equal((await p.ask('approve drawing')).ok,false);
});
test('Spoken preview edits reuse saved sides across filter, addition and narrowing requests',async t=>{
 const p=device().open(),a=await deviceCall(t,p);p.brain.respond('start learning');
 p.brain.zoneSounds('save','xau','the man','demand');
 await a.voice('mark and watch supply for visits');
 await a.voice('also watch the man for brakes');
 assert.equal(a.asked.at(-1),'also watch demand for breaks');
 await a.voice('change the man to re tests');
 assert.equal(a.asked.at(-1),'change demand to retests');
 await a.voice('only mark and watch the man');
 assert.equal(a.asked.at(-1),'only mark and watch demand');
 assert.equal(p.layers.length,0);
 const applied=await p.ask('approve drawing');assert.ok(applied.ok,applied.text);
 const watches=await p.ask('zone watch status');
 assert.match(watches.text,/demand • visits/);assert.doesNotMatch(watches.text,/supply •/);
});
test('An unresolved edit blocks spoken approval and cannot migrate to a replacement preview',async t=>{
 const p=device().open(),a=await deviceCall(t,p);
 await a.voice('mark and watch demand for returns');
 assert.match(await a.voice('change the mand to brakes'),/supply or demand/i);
 assert.match(await a.voice('yes'),/supply or demand/i);
 assert.match(await a.voice('approve drawing'),/still a zone question/i);
 assert.equal(a.asked.length,1);
 await p.ask('cancel zone plan');await p.ask('mark and watch demand for visits');
 assert.match(await a.voice('demand'),/preview changed/i);
 assert.equal(a.asked.length,1);assert.equal(p.layers.length,0);
});
test('Clarifying an edit keeps the exact filter and the original approval deadline',async t=>{
 const d=device(),p=d.open(),a=await deviceCall(t,p);
 await a.voice('mark and watch demand for returns');
 d.time+=25000;
 await a.voice('change the mand to brakes');
 await a.voice('remember demand');
 assert.equal(a.asked.at(-1),'change demand to breaks');
 d.time+=5001;
 assert.equal((await p.ask('approve drawing')).ok,false);assert.equal(p.layers.length,0);
});
test('Combined changes produce one undoable and redoable preview with one deadline',async()=>{
 const p=page();let time=100;p.env.now=()=>time;await p.ask(request);time+=9000;
 const r=await p.ask('Actually, use forty-two candles, change supply to returns and demand to breaks.');
 assert.ok(r.ok,r.text);assert.match(r.text,/42 candles.*supply for returns and demand for breaks.*21 seconds/);
 assert.match((await p.ask('undo zone plan edit')).text,/50 candles.*supply for breaks and demand for visits/);
 assert.match((await p.ask('redo zone plan edit')).text,/42 candles.*supply for returns and demand for breaks/);
 assert.equal(p.layers.length,0);time+=21000;assert.equal((await p.ask('approve drawing')).ok,false);
});
test('Contradictions, unknown clauses and invalid ranges preserve the entire plan and block approval',async()=>{
 for(const text of ['use 40 candles and use 30 candles','change both to returns and demand to breaks',
  'change supply to visits then use 301 candles','change supply to visits and drop supply',
  'use 40 candles and approve drawing','use 40 candles and change demand to bananas']){
  const p=page();await p.ask(request);
  const r=await p.ask(text);assert.equal(r.ok,false,text);assert.match(r.text,/Nothing applied/,text);
  assert.equal((await p.ask('approve drawing')).ok,false);
  assert.match((await p.ask('review zone plan')).text,/50 candles.*supply for breaks and demand for visits/);
  assert.equal(p.layers.length,0);
 }
});
test('A compound revision can add a missing watch while revising the original',async()=>{
 const p=page();await p.ask('mark and watch demand for returns');
 const r=await p.ask('also watch supply for breaks and change demand to visits and use forty-two candles');
 assert.ok(r.ok,r.text);assert.match(r.text,/42 candles.*demand for visits and supply for breaks/);
 assert.equal(p.layers.length,0);assert.ok((await p.ask('approve drawing')).ok);
 assert.match((await p.ask('zone watch status')).text,/supply • breaks/);
});
test('Talk accepts the exact spoken correction before and after the preview',async t=>{
 const p=device().open(),a=await deviceCall(t,p);
 await a.voice('mark and watch the man for breaks');
 assert.match(await a.voice('Actually, use forty-two candles.'),/42 candles/i);
 await a.voice('demand');assert.match(a.asked.at(-1),/42 candles/);
 await a.voice('Use thirty candles');
 await a.voice('Actually, use forty-two candles.');
 assert.match((await p.ask('review zone plan')).text,/42 candles/);
});
test('Talk clarifies two misheard sides before submitting one multi-edit preview',async t=>{
 const p=device().open(),a=await deviceCall(t,p);
 await a.voice(request);
 assert.match(await a.voice('Actually, use forty-two candles, change sup ply to returns and the man to brakes.'),/change 2/i);
 assert.match(await a.voice('supply'),/change 3/i);
 assert.equal(a.asked.length,1);
 await a.voice('demand');
 assert.equal(a.asked.at(-1),'use forty-two candles and change supply to returns and change demand to breaks');
 assert.match((await p.ask('review zone plan')).text,/42 candles.*supply for returns and demand for breaks/);
 assert.equal(p.layers.length,0);
});

test('An expired combined plan can be refreshed once requested, with its edits and undo history',async()=>{
 const p=page();let time=0;p.env.now=()=>time;
 await p.ask(request);await p.ask('use 42 candles and change supply to returns');
 time=30000;
 assert.match((await p.ask('approve drawing')).text,/Drawing expired.*refresh zone plan/);
 assert.equal((await p.ask('approve drawing')).ok,false);
 const refreshed=await p.ask('refresh it');
 assert.match(refreshed.text,/Same candle.*prices are unchanged.*42 candles.*supply for returns.*within 30 seconds/);
 assert.equal(p.layers.length,0);
 time+=5000;
 assert.match((await p.ask('undo zone plan edit')).text,/50 candles.*supply for breaks.*25 seconds/);
 assert.match((await p.ask('redo zone plan edit')).text,/42 candles/);
 assert.ok((await p.ask('approve drawing')).ok);assert.equal(p.layers.length,1);
});
test('Refresh compares both price ranges after a new candle and never applies stale approval',async()=>{
 const p=page();await p.ask(request);
 p.advance();p.bars[52].high=18;p.bars[55].low=4;
 assert.match((await p.ask('approve drawing')).text,/anchors changed.*refresh zone plan/);
 assert.equal(tasks.zonePreviewToken(p.env),null);
 const refresh=await p.ask('recalculate those levels');
 assert.match(refresh.text,/New candle.*supply was 12 to 15 and is now 12 to 18.*demand was 5 to 8 and is now 4 to 8/);
 assert.equal(p.layers.length,0);
 assert.match((await p.ask('zone watch status')).text,/No active/);
 assert.ok((await p.ask('approve drawing')).ok);
});
test('A missing side can recover later without approving a partial plan',async()=>{
 const p=page();await p.ask(request);p.bars[55].low=8;
 assert.match((await p.ask('approve drawing')).text,/no longer confirmed/);
 assert.equal((await p.ask('refresh zone plan')).ok,false);
 assert.equal((await p.ask('approve drawing')).ok,false);assert.equal(p.layers.length,0);
 p.bars[55].low=5;
 assert.ok((await p.ask('refresh zone plan')).ok);assert.equal(p.layers.length,0);
 assert.ok((await p.ask('approve drawing')).ok);
});
test('Refresh reports paused replacement watches before any change is applied',async()=>{
 const p=page();await p.approve();p.advance();
 await p.ask('mark and watch demand for returns');await p.ask('pause watching demand');
 assert.match((await p.ask('approve drawing')).text,/watches changed/);
 const r=await p.ask('refresh zone plan');
 assert.match(r.text,/demand watch paused.*replaces the demand watch/);
 assert.match((await p.ask('zone watch status')).text,/paused/i);
 assert.equal(p.layers.length,1);
});
test('Refresh cannot cross panels, replay, reset, cancellation, clock rollback or five minutes',async()=>{
 for(const change of ['panel','frame','replay','reset','cancel','rollback','timeout']){
  const p=page();await p.ask(request);
  if(change==='panel')p.state.activeChart=2;
  if(change==='frame')p.state.frame='5m';
  if(change==='replay')p.cx.replay=()=>true;
  if(change==='reset')tasks.clearSetupQuestion(p.env);
  if(change==='cancel')await p.ask('cancel zone plan');
  if(change==='rollback')p.env.now=()=>999;
  if(change==='timeout')p.env.now=()=>301000;
  assert.equal((await p.ask('refresh zone plan')).ok,false,change);
  assert.equal((await p.ask('approve drawing')).ok,false);assert.equal(p.layers.length,0);
 }
});
test('Refresh preserves pin checks and rejects an old spoken edit after replacement',async t=>{
 const d=device();await d.seed();const p=d.open(),a=await deviceCall(t,p);
 await p.ask('preview pinned zone routine');
 await a.voice('change the mand to brakes');
 p.advance();assert.ok((await p.ask('refresh zone plan')).ok);
 assert.match(await a.voice('demand'),/preview changed/i);
 await d.open().ask('unpin this zone routine');
 assert.equal((await p.ask('refresh zone plan')).ok,false);
 assert.equal((await p.ask('approve drawing')).ok,false);assert.equal(p.layers.length,0);
});
test('Recovery readback reports both deadlines without granting more approval time',async()=>{
 const p=page();let time=1000;p.env.now=()=>time;await p.ask(request);
 time+=19000;
 assert.match((await p.ask('how long do I have?')).text,/11 seconds left.*281 seconds/);
 time+=11000;
 assert.match((await p.ask('what settings did you keep?')).text,/50 candles.*Refresh before approving.*270 seconds/);
 assert.equal((await p.ask('approve drawing')).ok,false);
 time+=269999;
 assert.match((await p.ask('what can I recover?')).text,/within 1 second to recalculate/);
 time++;assert.equal((await p.ask('refresh it')).ok,false);
});

const shortPlan='mark supply and demand over 10 candles then watch supply for breaks and demand for returns';
test('A new candle can push one pivot outside the window and Saturn finds the nearest complete range',async()=>{
 const p=page();assert.ok((await p.ask(shortPlan)).ok);p.advance();
 const stale=await p.ask('approve drawing');
 assert.match(stale.text,/Missing supply over 10 candles.*closest complete range is 11 candles.*supply 12 to 15.*demand 5 to 8/);
 assert.equal(stale.ok,false);assert.equal(p.layers.length,0);
 assert.match((await p.ask('which zone is missing?')).text,/Missing supply.*11 candles/);
 const preview=await p.ask('try that range');
 assert.match(preview.text,/11 candles.*supply for breaks and demand for returns.*approve drawing/);
 assert.match((await p.ask('compare zone plan changes')).text,/Original.*10 candles.*Current.*11 candles/s);
 assert.equal(p.layers.length,0);assert.match((await p.ask('zone watch status')).text,/No active/);
 assert.ok((await p.ask('approve drawing')).ok);
 assert.match((await p.ask('zone watch status')).text,/supply • breaks.*demand • returns/s);
});
test('The first failed request can recover without a prior approved drawing',async()=>{
 const p=page();p.advance();p.advance();
 const initial=await p.ask(shortPlan);assert.equal(initial.ok,false);
 assert.match(initial.text,/closest complete range is 12 candles/);
 assert.equal((await p.ask('approve drawing')).ok,false);
 const preview=await p.ask('preview suggested zone range');
 assert.ok(preview.ok,preview.text);assert.match(preview.text,/All requested zones are now available.*12 candles/);
 assert.equal(p.layers.length,0);
});
test('Missing history offers the nearest shorter loaded range for a single requested side',async()=>{
 const p=page();const result=await p.ask('mark demand over 100 candles then watch it for returns');
 assert.match(result.text,/Only 60 of the requested 100.*closest complete range is 60 candles.*demand 5 to 8/);
 assert.doesNotMatch(result.text,/supply/);
 assert.match((await p.ask('use the suggested range')).text,/60 candles.*demand for returns/);
});
test('A changed offer needs another review when the required count or price changes',async()=>{
 for(const change of ['price','newbar']){
  const p=page();p.advance();await p.ask(shortPlan);
  if(change==='price')p.bars[52].high=17;else p.advance();
  const revised=await p.ask('preview that range');assert.equal(revised.ok,false);
  assert.match(revised.text,change==='price'?/Check the latest range.*12 to 17/:/Check the latest range.*12 candles/);
  assert.equal((await p.ask('approve drawing')).ok,false);
  assert.ok((await p.ask('preview that range')).ok);assert.equal(p.layers.length,0);
 }
});
test('A broken pivot never qualifies through expansion and a missing side cannot be silently dropped',async()=>{
 const p=page();p.bars[58].close=16;p.bars[58].high=16;
 const r=await p.ask(shortPlan);
 assert.match(r.text,/No confirmed supply.*No complete alternative/);
 assert.equal((await p.ask('try that range')).ok,false);
 assert.equal((await p.ask('approve drawing')).ok,false);assert.equal(p.layers.length,0);
 p.bars[58].high=11;p.bars[58].close=10;
 assert.match((await p.ask('refresh zone plan')).text,/All requested zones are now available/);
});
test('Expired, revoked and cancelled offers cannot reappear through a short reply',async()=>{
 for(const change of ['clock','cancel','panel','pin']){
  const d=device();await d.seed();const p=d.open();
  if(change==='pin'){
   p.bars.splice(0,25);await p.ask('preview pinned zone routine');
   await d.open().ask('unpin this zone routine');
  }else{
   p.advance();await p.ask(shortPlan);
   if(change==='clock')d.time+=300000;
   if(change==='cancel')await p.ask('cancel zone plan');
   if(change==='panel')p.state.activeChart=2;
  }
  assert.equal((await p.ask('preview suggested zone range')).ok,false,change);
  assert.equal((await p.ask('approve drawing')).ok,false);assert.equal(p.layers.length,0);
 }
});

test('Recovery explains lost context and completed breaks and binds the spoken suggestion to the result',async()=>{
 const p=page();await p.ask(shortPlan);p.advance();
 const stale=await p.ask('approve drawing');
 assert.match(stale.text,/previous supply pivot needs 11 candles/);
 assert.match(tasks.dueSpeechLead(stale,stale.text),/11 candles.*Nothing applied/);
 assert.equal(tasks.dueSpeechLead(stale,'edited'),null);
 p.bars[59].high=17;p.bars[59].close=16;
 assert.match((await p.ask('why did it fail?')).text,/completed candle closed at 16 above supply at 15/);
});
test('Suggested window matches exhaustive checks when pivots shift out of view',async()=>{
 for(const extra of [1,2,3,5,12,20,60,145,290,291]){
  const p=page();for(let i=0;i<extra;i++)p.advance();
  const r=await p.ask(shortPlan);
  let expected=null;
  for(let n=10;n<=Math.min(300,p.bars.length);n++){
   const g=tasks.supplyDemandZones(p.bars,n);
   if(g?.supply&&g.demand){expected=n;break;}
  }
  assert.equal(Number(r.text.match(/closest complete range is (\d+)/)?.[1])||null,expected);
 }
});
test('Spoken range recovery opens a preview without starting watches',async t=>{
 const p=device().open();p.advance();
 const a=await talk35(false,{speechChart:()=>p.state,ask:async q=>{
  const result=await p.ask(q);return tasks.dueSpeechLead(result,result.text)||result.text;
 }});
 t.after(()=>a.live.dispose());
 await a.voice('draw supply and demand over ten candles and watch both for breaks');
 assert.match(await a.voice('try that range'),/11 candles/i);
 assert.equal(p.layers.length,0);
 assert.match((await p.ask('zone watch status')).text,/No active/);
});

async function waitingPlan(){
 const p=page();p.bars[55].low=8;
 const r=await p.ask(shortPlan);assert.match(r.text,/watch for zone recovery/);
 return {...p,poll:()=>tasks.pollZoneWatch(p.env),restore:()=>{p.bars[55].low=5;}};
}
test('Recovery is opt-in, alerts once, preserves filters and requires independent approval',async()=>{
 const p=await waitingPlan();
 p.restore();assert.equal(p.poll(),'');p.bars[55].low=8;
 assert.match((await p.ask('let me know when both zones return')).text,/original 10 candles.*300 seconds/);
 assert.equal(p.poll(),'');p.restore();
 assert.match(p.poll(),/Original range ready over 10 candles.*supply 12 to 15.*demand 5 to 8.*supply for breaks and demand for returns/);
 assert.equal(p.poll(),'');assert.equal(p.layers.length,0);
 assert.equal((await p.ask('approve drawing')).ok,false);
 assert.match((await p.ask('preview recovered zones')).text,/10 candles.*approve drawing/);
 assert.match((await p.ask('zone watch status')).text,/No active/);
 assert.ok((await p.ask('approve drawing')).ok);
 assert.equal(p.layers.length,1);assert.equal(p.poll(),'');
});
test('Any-range alert finds an alternative while strict mode waits for the original count',async()=>{
 const p=await waitingPlan();p.advance();await p.ask('watch for zone recovery');p.restore();
 assert.equal(p.poll(),'');
 assert.match((await p.ask('are you still checking?')).text,/original 10 candles/);
 p.bars[55].low=8;
 assert.match((await p.ask('alert me when any range works')).text,/any complete range/);
 p.restore();assert.match(p.poll(),/Alternative range ready over 11 candles/);
 const preview=await p.ask('preview recovered zones');
 assert.match(preview.text,/11 candles.*supply for breaks and demand for returns/);
 assert.equal(p.layers.length,0);
});
test('Recovery waits through hidden, inactive, replay and offline charts without leaking across panels',async()=>{
 const p=await waitingPlan();await p.ask('watch for zone recovery');p.restore();
 p.state.activeChart=2;assert.equal(p.poll(),'');p.state.activeChart=1;
 p.cx.visible=()=>false;assert.equal(p.poll(),'');p.cx.visible=()=>true;
 p.state.ready=false;assert.equal(p.poll(),'');p.state.ready=true;
 p.cx.replay=()=>true;assert.equal(p.poll(),'');p.cx.replay=()=>false;
 const bars=p.cx.bars;p.cx.bars=()=>{throw Error('offline')};assert.equal(p.poll(),'');p.cx.bars=bars;
 assert.match(p.poll(),/Original range ready/);
});
test('Recovery pause and resume keep the old deadline and can report immediate readiness',async()=>{
 const p=await waitingPlan();await p.ask('watch for zone recovery');await p.ask('pause zone recovery');
 p.env.now=()=>61000;p.restore();assert.equal(p.poll(),'');
 assert.match((await p.ask('zone recovery status')).text,/paused with 240 seconds/);
 assert.match((await p.ask('resume zone recovery')).text,/Original range ready/);
 assert.equal(p.poll(),'');assert.equal(p.layers.length,0);
 p.env.now=()=>301000;assert.equal(p.poll(),'');assert.equal((await p.ask('preview recovered zones')).ok,false);
});
test('Stopping an alert leaves recovery available while cancellation and reset erase the plan',async()=>{
 for(const action of ['stop zone recovery','cancel zone plan','reset','replaced']){
  const p=await waitingPlan();await p.ask('watch for zone recovery');
  if(action==='reset')tasks.clearSetupQuestion(p.env);
  else if(action==='replaced')await p.ask('mark demand');
  else await p.ask(action);
  p.restore();assert.equal(p.poll(),'');
  assert.equal((await p.ask('preview recovered zones')).ok,false);
  assert.equal((await p.ask('refresh zone plan')).ok,action==='stop zone recovery');
 }
});
test('Changed levels require review and loss of a zone re-arms monitoring without extending it',async()=>{
 const p=await waitingPlan();await p.ask('watch for zone recovery');p.restore();assert.match(p.poll(),/5 to 8/);
 p.bars[55].low=4;
 const changed=await p.ask('preview recovered zones');assert.equal(changed.ok,false);assert.match(changed.text,/Review the latest.*4 to 8/);
 p.bars[55].low=8;
 assert.match((await p.ask('preview recovered zones')).text,/no longer ready.*Checking/);
 assert.equal(p.poll(),'');p.restore();assert.match(p.poll(),/5 to 8/);
 assert.equal(p.layers.length,0);
});
test('A revoked pin or ended learning session suppresses its recovery notice',async()=>{
 for(const change of ['unpin','pause']){
  const d=device();await d.seed();const p=d.open();p.bars[55].low=8;
  await p.ask('preview pinned zone routine');
  assert.ok((await p.ask('watch for zone recovery')).ok);
  if(change==='unpin')await d.open().ask('unpin this zone routine');
  else p.brain.respond('pause learning');
  p.bars[55].low=5;assert.equal(tasks.pollZoneWatch(p.env),'');
  assert.equal((await p.ask('refresh zone plan')).ok,false);
 }
});
test('Recovery status explains the missing side and permits control away from the original panel',async()=>{
 const p=await waitingPlan();await p.ask('watch for zone recovery');
 assert.match((await p.ask('is it ready yet?')).text,/Missing demand.*Checking/);
 p.state.activeChart=2;
 assert.match((await p.ask('zone recovery status')).text,/original active chart/);
 assert.match((await p.ask('pause zone recovery')).text,/paused/);
 p.restore();p.state.activeChart=1;assert.equal(p.poll(),'');
 assert.match((await p.ask('resume zone recovery')).text,/Original range ready/);
});
test('Readiness includes replacement details and never disturbs an active watch',async()=>{
 const p=page();await p.approve('mark and watch supply for visits');p.advance();
 p.bars[55].low=8;await p.ask(request);await p.ask('watch for zone recovery');p.bars[55].low=5;
 assert.match(tasks.pollZoneWatch(p.env),/Would replace supply/);
 assert.match((await p.ask('zone watch status')).text,/supply • visits/);
 assert.equal(p.layers.length,1);
});
test('Talk can request an alert and review its result without authorizing the overlay',async t=>{
 const p=await waitingPlan();
 const a=await talk35(false,{speechChart:()=>p.state,ask:async q=>{
  const result=await p.ask(q);return tasks.dueSpeechLead(result,result.text)||result.text;
 }});
 t.after(()=>a.live.dispose());
 assert.match(await a.voice('Let me know when both zones return.'),/original 10 candles/i);
 p.restore();assert.match(p.poll(),/ready/);
 assert.match(await a.voice('preview recovered zones'),/10 candles/i);
 assert.equal(p.layers.length,0);
});

test('Exact price readback keeps the preview intact and separates drawn levels from live quotes',async()=>{
 const p=page();p.bars[52].high=15.002;
 await p.ask(request);
 const pair=await p.ask('read both zone prices');
 assert.match(pair.text,/Preview on xau 1h/);
 assert.equal(tasks.dueSpeechLead(pair,pair.text),'Supply 12 to 15.002. Demand 5 to 8.');
 assert.equal(p.layers.length,0);assert.ok((await p.ask('approve drawing')).ok);
 const single=await p.ask('read exact supply levels digit by digit');
 assert.equal(tasks.dueSpeechLead(single,single.text),'Supply 12 to 15.002.');
 assert.match(single.text,/Marked levels/);
});
test('No stale, absent or incomplete pair is read as confirmed prices',async()=>{
 const p=page();
 assert.equal((await p.ask('read zone prices')).ok,false);
 await p.ask('mark and watch demand for visits');
 assert.equal((await p.ask('read both zone prices')).ok,false);
 assert.equal((await p.ask('read supply prices')).ok,false);
 p.bars[55].low=4;
 assert.match((await p.ask('read demand prices')).text,/Refresh before reading/);
 assert.equal((await p.ask('approve drawing')).ok,false);
});

async function readLead(p,q){
 const r=await p.ask(q);assert.ok(r.ok,r.text);return tasks.dueSpeechLead(r,r.text);
}
test('Price dialogue clarifies the side, remembers the requested edge and can switch back to a range',async()=>{
 const p=page();await p.ask(request);await p.ask('read both zone prices');
 assert.equal(await readLead(p,'just the upper boundary'),'Did you mean supply or demand?');
 assert.equal(await readLead(p,'supply'),'Supply high 15.');
 assert.equal(await readLead(p,'what about demand?'),'Demand high 8.');
 assert.equal(await readLead(p,'the other end'),'Demand low 5.');
 assert.equal(await readLead(p,'the whole range'),'Demand 5 to 8.');
 assert.equal(p.layers.length,0);assert.ok((await p.ask('approve drawing')).ok);
 assert.equal(await readLead(p,'read the supply high'),'Supply high 15.');
 assert.equal(await readLead(p,'the other zone'),'Demand high 8.');
 assert.equal(await readLead(p,'both lows'),'Supply low 12. Demand low 5.');
});
test('A paired price question can request both boundaries of the same kind',async()=>{
 const p=page();await p.approve();await p.ask('read zone prices');
 await p.ask('just the low');assert.equal(await readLead(p,'both'),'Supply low 12. Demand low 5.');
 assert.equal(await readLead(p,'both highs'),'Supply high 15. Demand high 8.');
});
test('Price readbacks never renew preview deadlines or carry across a replacement',async()=>{
 const p=page();let time=0;p.env.now=()=>time;await p.ask(request);await p.ask('read demand levels');
 time=29999;assert.equal(await readLead(p,'just the low'),'Demand low 5.');
 time++;assert.equal((await p.ask('just the high')).ok,false);
 assert.equal((await p.ask('approve drawing')).ok,false);
 await p.ask(request);await p.ask('read demand levels');
 const late=tasks.planContext('the high',p.env);await p.ask('use 40 candles');
 assert.equal((await tasks.run(late,p.env)).ok,false);
 assert.ok((await p.ask('approve drawing')).ok);
});
test('Marked level follow-ups end at ninety seconds, on a topic change or on reset',async()=>{
 for(const end of ['time','reset','other']){
  const p=page();let now=0;p.env.now=()=>now;
  await p.approve();await p.ask('read supply levels');
  now=89000;assert.equal(await readLead(p,'upper edge'),'Supply high 15.');
  if(end==='time')now=90000;
  if(end==='reset')tasks.clearSetupQuestion(p.env);
  if(end==='other')tasks.planContext('tell me about the economy',p.env);
  assert.equal(!!tasks.planContext('lower edge',p.env)?.[0]?.priceTopic,false);
 }
});
test('Talk can ask for a single boundary without repeating the chart request',async t=>{
 const p=page();await p.ask(request);
 const a=await talk35(false,{speechChart:()=>p.state,ask:async q=>readLead(p,q)});
 t.after(()=>a.live.dispose());
 assert.match(await a.voice('Read both zone prices'),/supply 12/i);
 assert.match(await a.voice('just the high'),/supply or demand/i);
 assert.match(await a.voice('demand'),/demand high 8/i);
 assert.match(await a.voice('the lower edge'),/demand low 5/i);
});
test('Closest boundary uses the last completed close, reports ties and respects side focus',async()=>{
 const p=page();await p.approve();
 await p.ask('read both zone prices');
 p.bars.at(-1).close=14;
 const tied=await p.ask('Which edge is closest?');
 assert.match(tied.text,/Equally close.*close of 10.*Supply low 12.*Demand high 8.*Distance 2/);
 p.advance();await p.ask('read both zone prices');
 const closer=await p.ask('which boundary is closest to the last close?');
 assert.match(closer.text,/close of 14.*Supply high 15.*Distance 1/);
 assert.equal(await readLead(p,'the other end'),'Supply low 12.');
 await p.ask('read demand levels');
 assert.equal(await readLead(p,'nearest edge'),'Demand high 8.');
});
test('Both edge selections can switch together and a missing close is not inferred',async()=>{
 const p=page();await p.approve();await p.ask('read zone prices');
 assert.equal(await readLead(p,'both highs'),'Supply high 15. Demand high 8.');
 assert.equal(await readLead(p,'the other end'),'Supply low 12. Demand low 5.');
 p.bars.at(-2).close=NaN;
 assert.equal((await p.ask('closest boundary')).ok,false);
});

test('Price distance uses the named edge and last completed close, with an explicit percentage denominator',async()=>{
 const p=page();await p.ask(request);await p.ask('read supply high');
 assert.match((await p.ask('how far away is it?')).text,/Last completed close 10.*Supply high 15 • 5 below/s);
 assert.match((await p.ask('in percent')).text,/percentage of this close.*Supply high 15 • 50% below/s);
 assert.equal(await readLead(p,'the other end'),'Supply low 12.');
 assert.match((await p.ask('how far are we from it')).text,/Supply low 12 • 2 below/);
 assert.equal(p.layers.length,0);assert.ok((await p.ask('approve drawing')).ok);
});
test('A whole zone has zero distance inside, but a boundary retains its own distance',async()=>{
 const p=page();await p.approve();
 p.bars.at(-2).close=13;p.bars.at(-1).close=20;
 await p.ask('read supply levels');
 assert.match((await p.ask('how far is it')).text,/Supply 12 to 15 • inside the zone/);
 await p.ask('the lower boundary');
 assert.match((await p.ask('distance')).text,/Supply low 12 • 1 above/);
 p.bars.at(-2).close=12;
 assert.match((await p.ask('distance')).text,/at the boundary/);
});
test('Approach comparisons distinguish direction changes, flat moves and a close crossing the edge',async()=>{
 const p=page();await p.approve();await p.ask('read supply low');
 for(const close of [11,13,14,10.5]){p.bars.at(-1).close=close;p.advance();}
 p.bars.at(-1).close=900;
 const result=await p.ask('is price getting closer over the last four candles?');
 assert.match(result.text,/10 to 10.5 over 4 candles.*closer by 0.5.*Moves closer 2, farther 1, unchanged 1.*switched sides 2 times/s);
 assert.doesNotMatch(result.text,/900/);
 assert.match((await p.ask('over the last three candles')).text,/farther by 0.5/);
 assert.match((await p.ask('is it getting closer')).text,/over 1 candle.*closer by 0.5/s);
});
test('Since the first readback compares new closes and rejects revised baselines',async()=>{
 const p=page();await p.approve();await p.ask('read demand high');
 assert.match((await p.ask('since I asked')).text,/No new candle/);
 p.bars.at(-1).close=9;p.advance();
 assert.match((await p.ask('what changed since I asked?')).text,/10 to 9 over 1 candle.*closer by 1/s);
 p.bars.at(-1).close=8;p.advance();
 assert.match((await p.ask('since I asked')).text,/10 to 8 over 2 candles.*at the boundary/s);
 p.bars[58].close=11;
 assert.equal((await p.ask('since I asked')).ok,false);
});
test('Equal nearest edges stay selected even after price moves',async()=>{
 const p=page();await p.approve();await p.ask('read both zone prices');await p.ask('which edge is closest?');
 p.bars.at(-1).close=11;p.advance();
 const result=await p.ask('is price getting closer?');
 assert.match(result.text,/Supply low 12 • closer by 1.*Demand high 8 • farther by 1/s);
 assert.doesNotMatch(result.text,/Supply high|Demand low/);
});
test('Unresolved side, unbounded windows, malformed candles and stale topics do not produce estimates',async()=>{
 const p=page();await p.approve();await p.ask('read both zone prices');await p.ask('just the high');
 assert.match((await p.ask('distance')).text,/Which high/);await p.ask('supply');
 assert.equal((await p.ask('over 51 candles')).ok,false);
 p.bars[57].time=p.bars[58].time;
 assert.equal((await p.ask('are we closer?')).ok,false);
 p.env.now=()=>91000;
 assert.equal((await p.ask('distance')).ok,false);
});
test('Talk answers short price distance follow-ups in sequence without starting a chart action',async t=>{
 const p=page();await p.ask(request);
 const a=await talk35(false,{speechChart:()=>p.state,ask:async q=>readLead(p,q)});
 t.after(()=>a.live.dispose());
 assert.match(await a.voice('Read the supply low'),/supply low 12/i);
 assert.match(await a.voice('How far away?'),/2 below/i);
 assert.match(await a.voice('In percent?'),/20 percent below/i);
 assert.match(await a.voice('Is price getting closer?'),/farther by 1/i);
 assert.equal(p.layers.length,0);
});

function closePrice(p,value){
 const b=p.bars.at(-1);b.close=value;b.high=Math.max(b.high,value);b.low=Math.min(b.low,value);p.advance();
}
test('A percentage alert follows the selected edge and reports the first qualifying completed close just once',async()=>{
 const p=page();await p.approve();await p.ask('read supply low');await p.ask('how far away is it?');
 const r=await p.ask('Let me know when it’s within 0.5%');
 assert.match(r.text,/One-time distance alert.*supply low 12 within 0.5%/);
 p.bars.at(-1).close=12;assert.doesNotMatch(tasks.pollZoneWatch(p.env),/Distance alert reached/);
 closePrice(p,11.93);assert.doesNotMatch(tasks.pollZoneWatch(p.env),/Distance alert reached/);
 closePrice(p,11.95);closePrice(p,13);
 assert.match(tasks.pollZoneWatch(p.env),/Distance alert reached.*Closed at 11.95/);
 assert.doesNotMatch(tasks.pollZoneWatch(p.env),/Distance alert reached/);
 assert.match((await p.ask('distance alert status')).text,/No distance alert/);
});
test('Already near a whole zone waits for an exit and return and includes the exact threshold',async()=>{
 const p=page();await p.approve();await p.ask('read demand prices');
 assert.match((await p.ask('notify me when price gets within 2 points')).text,/Already within range/);
 closePrice(p,7);assert.doesNotMatch(tasks.pollZoneWatch(p.env),/Distance alert reached/);
 closePrice(p,11);closePrice(p,10);
 assert.match(tasks.pollZoneWatch(p.env),/Distance alert reached.*demand 5 to 8.*Closed at 10/);
});
test('Preview alerts arm only after approval and survive a filter edit with unchanged geometry',async()=>{
 const p=page();await p.ask(request);await p.ask('read supply low');
 assert.match((await p.ask('alert me when within one point')).text,/only after drawing approval/);
 assert.match((await p.ask('distance alert status')).text,/Awaiting drawing approval/);
 assert.equal(tasks.pollZoneWatch(p.env),'');
 assert.match((await p.ask('change supply to visits')).text,/Pending distance alert/);
 assert.match((await p.ask('approve drawing')).text,/Distance alert armed/);
 closePrice(p,11);assert.match(tasks.pollZoneWatch(p.env),/Distance alert reached/);
});
test('Refreshing a chart clears the pending alert and cancellation preserves other watches',async()=>{
 const p=page();await p.ask(request);await p.ask('read supply high');await p.ask('notify me when within 1 point');
 p.advance();assert.match((await p.ask('refresh zone plan')).text,/distance alert was cleared/);
 await p.ask('approve drawing');assert.match((await p.ask('distance alert status')).text,/No distance alert/);
 await p.ask('read demand levels');await p.ask('alert me when within 1 point');
 assert.match((await p.ask('cancel distance alert')).text,/cancelled/);
 assert.match((await p.ask('zone watch status')).text,/supply.*demand/s);
 closePrice(p,9);assert.doesNotMatch(tasks.pollZoneWatch(p.env),/Distance alert reached/);
});
test('A proximity request needs a single selection, a valid distance and explicit replacement',async()=>{
 const p=page();await p.approve();await p.ask('read both zone prices');
 assert.match((await p.ask('alert me when within 1 percent')).text,/Choose one zone/);
 await p.ask('supply');
 for(const value of ['0%','200%','-5 points','0,5 percent','half a mile','1 point and draw']){
  assert.equal((await p.ask('alert me when within '+value)).ok,false,value);
 }
 assert.ok((await p.ask('alert me when within half a percent')).ok);
 assert.equal((await p.ask('alert me when within 1 percent')).ok,false);
 assert.match((await p.ask('show my distance alert')).text,/0.5%/);
});
test('A chart switch defers alerts, while revisions, undo and chat reset invalidate them',async()=>{
 for(const change of ['panel','revised','undo','reset']){
  const p=page();await p.approve();await p.ask('read supply low');await p.ask('alert me when within 1 point');
  if(change==='panel')p.state.activeChart=2;
  if(change==='revised')p.bars[58].close=9;
  if(change==='undo'){
   await p.ask('undo Saturn drawing');
   assert.match((await p.ask('distance alert status')).text,/No distance alert/);
  }
  if(change==='reset')tasks.clearSetupQuestion(p.env);
  closePrice(p,11);
  const first=tasks.pollZoneWatch(p.env);assert.doesNotMatch(first,/Distance alert reached/,change);
  if(change==='revised')assert.match(first,/reference candle changed/);
  p.state.activeChart=1;
  assert.equal(tasks.pollZoneWatch(p.env).includes('Distance alert reached'),change==='panel');
 }
});
test('Talk carries a half percent request from a distance question into a one-time alert',async t=>{
 const p=page();await p.approve();
 const a=await talk35(false,{speechChart:()=>p.state,ask:async q=>(await p.ask(q))?.text});
 t.after(()=>a.live.dispose());await a.voice('Read the supply low');
 await a.voice('How far away is it?');await a.voice('Alert me when it is within half a percent.');
 assert.match((await p.ask('distance alert status')).text,/supply low 12 within 0.5%/);
});
test('Talk applies only the final thresholds when an inline correction changes the first of two alerts',async t=>{
 const p=page();await p.approve();
 const a=await talk35(false,{speechChart:()=>p.state,zonePreview:()=>tasks.zonePreviewToken(p.env),ask:async q=>(await p.ask(q))?.text});
 t.after(()=>a.live.dispose());
 await a.voice('Alert me when within two points of supply low and one point of demand high, actually half a percent.');
 assert.match((await p.ask('distance alert status')).text,/No distance alert/);
 await a.voice('The first one.');
 assert.match((await p.ask('distance alert status')).text,/supply low 12 within 0.5%.*demand high 8 within 1 price unit/s);
 closePrice(p,11);assert.doesNotMatch(tasks.pollZoneWatch(p.env),/Distance alert reached/);
 closePrice(p,11.95);assert.match(tasks.pollZoneWatch(p.env),/Distance alert reached.*supply low 12 within 0.5%/);
 assert.match((await p.ask('distance alert status')).text,/demand high 8 within 1 price unit/);
});
test('Either zone monitors both full ranges through approval and two independent entries',async()=>{
 const p=page();await p.ask(request);await p.ask('read supply high');
 assert.match((await p.ask('alert me when within one point of either zone')).text,/supply 12 to 15.*demand/);
 assert.match((await p.ask('change supply to visits')).text,/Pending distance alert.*supply.*Pending distance alert.*demand/);
 assert.match((await p.ask('approve drawing')).text,/Distance alert armed.*supply.*Distance alert armed.*demand/);
 closePrice(p,11);assert.match(tasks.pollZoneWatch(p.env),/Distance alert reached.*supply/);
 assert.doesNotMatch((await p.ask('show my distance alerts')).text,/supply/);
 closePrice(p,9);assert.match(tasks.pollZoneWatch(p.env),/Distance alert reached.*demand/);
 assert.match((await p.ask('distance alert status')).text,/No distance alert/);
});
test('Single side cancellation during preview keeps the opposite alert for approval',async()=>{
 const p=page();await p.ask(request);await p.ask('read both zone prices');
 await p.ask('notify me when within 1 point of both zones');
 assert.match((await p.ask('cancel distance alert')).text,/Which distance alert/);
 assert.match((await p.ask('cancel supply distance alert')).text,/cancelled for supply/);
 assert.match((await p.ask('demand distance alert status')).text,/Awaiting drawing approval.*demand/);
 await p.ask('approve drawing');
 assert.match((await p.ask('show my supply distance alert')).text,/No distance alert/);
 assert.match((await p.ask('distance alert status')).text,/Watching.*demand/);
});
test('Conflicting pair leaves original boundary intact and allows a different threshold on the other side',async()=>{
 const p=page();await p.approve();await p.ask('read demand high');await p.ask('alert me when within 2%');
 assert.match((await p.ask('alert me when within one point of either zone')).text,/already a demand/);
 const current=(await p.ask('show distance alerts')).text;
 assert.match(current,/demand high 8 within 2%/);assert.doesNotMatch(current,/supply/);
 await p.ask('read supply low');await p.ask('alert me when within one point');
 assert.match((await p.ask('distance alert status')).text,/supply low 12 within 1.*demand high 8 within 2%/s);
 await p.ask('cancel both distance alerts');
 assert.match((await p.ask('distance alert status')).text,/No distance alert/);
 assert.match((await p.ask('zone watch status')).text,/supply.*demand/s);
});
test('Two entries between checks each produce one notice even after price leaves',async()=>{
 const p=page();await p.approve();await p.ask('read both zone prices');
 await p.ask('alert me when within one point of either zone');
 closePrice(p,9);closePrice(p,12);closePrice(p,10);
 const result=tasks.pollZoneWatch(p.env);
 assert.equal(result.match(/Distance alert reached/g)?.length,2);
 assert.match(result,/reached.*demand.*Closed at 9/);assert.match(result,/reached.*supply.*Closed at 12/);
 assert.ok(result.indexOf('Closed at 9')<result.indexOf('Closed at 12'));
 assert.doesNotMatch(tasks.pollZoneWatch(p.env),/Distance alert reached/);
});
test('Undoing a second drawing preserves the alert from the first drawing',async()=>{
 const p=page();await p.approve();await p.ask('read supply low');await p.ask('alert me when within one point');
 p.advance();const preview=await p.ask('mark and watch demand for visits and supply for breaks');
 assert.match(preview.text,/approve drawing/);
 await p.ask('read demand high');await p.ask('alert me when within one point');
 assert.match((await p.ask('show my distance alerts')).text,/Watching.*supply.*Awaiting drawing approval.*demand/s);
 await p.ask('approve drawing');await p.ask('undo Saturn drawing');
 const result=(await p.ask('show distance alerts')).text;
 assert.match(result,/Watching.*supply/);assert.doesNotMatch(result,/demand/);
 closePrice(p,11);assert.match(tasks.pollZoneWatch(p.env),/Distance alert reached.*supply/);
});
test('Direct edge alerts establish a fresh distance conversation without a readback',async()=>{
 const p=page();await p.approve();
 const a=await p.ask('Please notify me when the price gets within zero point five percent of the supply zone lower edge.');
 assert.match(a.text,/supply low 12 within 0.5%/);
 assert.match((await p.ask('how far away is it?')).text,/2.*below/i);
 closePrice(p,11.95);assert.match(tasks.pollZoneWatch(p.env),/Distance alert reached.*supply low 12/);
});
test('A direct request overrides the last selected side and uses the full range',async()=>{
 const p=page();await p.approve();await p.ask('read supply high');
 const r=await p.ask('Let me know when we’re within a quarter of a percent of demand');
 assert.match(r.text,/demand 5 to 8 within 0.25%/);
 closePrice(p,7);assert.match(tasks.pollZoneWatch(p.env),/Distance alert reached.*demand/);
});
test('Two different thresholds and boundaries are staged together and activated on approval',async()=>{
 const p=page();await p.ask(request);
 const r=await p.ask('Alert me when within two points of supply low and within half a percent of demand high');
 assert.match(r.text,/Added to the preview.*supply low 12 within 2 price units.*demand high 8 within 0.5%/);
 assert.equal(tasks.pollZoneWatch(p.env),'');
 const approved=await p.ask('approve drawing');assert.match(approved.text,/Distance alert armed.*Already within range.*Distance alert armed/);
 closePrice(p,8.04);closePrice(p,11);
 assert.match(tasks.pollZoneWatch(p.env),/reached.*demand high.*8.04.*reached.*supply low.*Closed at 11/s);
});
test('Incomplete or repeated direct targets leave the pending drawing intact and register neither side',async()=>{
 const p=page();await p.ask(request);
 for(const value of ['one point of supply and -2% of demand','1% of supply high and 1% of supply low','1 point of either zone and 1 point of supply','1 point of supply and buy','0% of demand','one point fourty percent of supply']){
  const r=await p.ask('Alert me when within '+value);
  assert.equal(r.ok,false,value);assert.match(r.text,/Nothing changed/);
 }
 assert.match((await p.ask('distance alert status')).text,/No distance alert/);
 assert.ok((await p.ask('approve drawing')).ok);
});
test('Direct monitoring requires visible marked levels and refuses an outdated preview',async()=>{
 const p=page(),command='Alert me when within twenty-five points of supply';
 assert.equal((await p.ask(command)).ok,false);
 await p.ask(request);p.advance();
 assert.match((await p.ask(command)).text,/refresh/i);
 assert.match((await p.ask('distance alert status')).text,/No distance alert/);
});
test('Talk accepts direct mixed units with spoken fractional digits',async t=>{
 const p=page();await p.approve();
 const a=await talk35(false,{speechChart:()=>p.state,ask:async q=>(await p.ask(q))?.text});
 t.after(()=>a.live.dispose());
 await a.voice('Let me know when we are within point two five percent of supply and twenty five points of demand.');
 assert.match((await p.ask('show distance alerts')).text,/supply 12 to 15 within 0.25%.*demand 5 to 8 within 25 price units/s);
});
test('A shared distance covers supply and demand together without a price question',async()=>{
 const p=page();await p.approve();
 const r=await p.ask('Alert me when within 0.5% of the demand and supply zones');
 assert.match(r.text,/supply 12 to 15 within 0.5%.*demand 5 to 8 within 0.5%/s);
});
test('Short corrections preserve the selected edge and change units, then switch to a range',async()=>{
 const p=page();await p.approve();await p.ask('Alert me when within one point of supply low');
 assert.match((await p.ask('Actually, make that half a percent.')).text,/Updated distance alert.*supply low 12 within 0.5%/);
 assert.match((await p.ask('I meant the upper edge')).text,/supply high 15 within 0.5%/);
 assert.match((await p.ask('Use the whole zone instead')).text,/supply 12 to 15 within 0.5%/);
 closePrice(p,13);assert.match(tasks.pollZoneWatch(p.env),/reached.*supply 12 to 15/);
});
test('An ambiguous correction needs a side and an explicit pair preserves unlike edges',async()=>{
 const p=page();await p.approve();await p.ask('Alert me when within one point of supply low and 1% of demand high');
 assert.match((await p.ask('Make it 2 points')).text,/Which alert/);
 assert.match((await p.ask('show distance alerts')).text,/supply low 12 within 1 price unit.*demand high 8 within 1%/s);
 assert.match((await p.ask('change demand distance alert to 0.25%')).text,/demand high 8 within 0.25%/);
 assert.match((await p.ask('change both distance alerts to two points')).text,/supply low 12 within 2 price units.*demand high 8 within 2 price units/s);
});
test('A revised preview stays pending, preserves filter changes and uses the last threshold on approval',async()=>{
 const p=page();await p.ask(request);await p.ask('Alert me when within two points of demand high');
 assert.match((await p.ask('No, make that one point')).text,/Awaiting drawing approval.*demand high 8 within 1 price unit/);
 await p.ask('change supply to visits');
 assert.match((await p.ask('change demand distance alert to half a percent')).text,/Awaiting drawing approval.*0.5%/);
 assert.equal(tasks.pollZoneWatch(p.env),'');
 assert.match((await p.ask('approve drawing')).text,/Distance alert armed.*0.5%/);
 closePrice(p,9);assert.doesNotMatch(tasks.pollZoneWatch(p.env),/Distance alert reached/);
 closePrice(p,8);assert.match(tasks.pollZoneWatch(p.env),/Distance alert reached.*demand high/);
});
test('A qualifying candle before correction delivers the old alert once and does not silently rearm',async()=>{
 const p=page();await p.approve();await p.ask('Alert me when within one point of supply low');
 closePrice(p,11);closePrice(p,10);
 assert.match((await p.ask('Make that half a percent')).text,/Distance alert reached.*Closed at 11.*not applied/s);
 assert.doesNotMatch(tasks.pollZoneWatch(p.env),/Distance alert reached/);
 assert.match((await p.ask('distance alert status')).text,/No distance alert/);
});
test('An expanded threshold waits for a new entry after an exit',async()=>{
 const p=page();await p.approve();await p.ask('Alert me when within one point of supply');
 assert.match((await p.ask('Change it to two points')).text,/Already within range/);
 closePrice(p,12);assert.doesNotMatch(tasks.pollZoneWatch(p.env),/Distance alert reached/);
 closePrice(p,9);closePrice(p,10);assert.match(tasks.pollZoneWatch(p.env),/reached.*within 2 price units/);
});
test('Wrong chart, expired context and invalid edits cannot change active thresholds',async()=>{
 for(const mode of ['panel','time','invalid']){
  const p=page();await p.approve();await p.ask('Alert me when within one point of supply low');
  if(mode==='panel')p.state.activeChart=2;
  if(mode==='time')p.env.now=()=>91000;
  const r=await p.ask(mode==='invalid'?'Change supply distance alert to -2 points':'Make it 2%');
  assert.equal(r.ok,false,mode);
  assert.match((await p.ask('distance alert status')).text,/supply low 12 within 1 price unit/);
 }
});
test('Talk can correct a distance in the next utterance',async t=>{
 const p=page();await p.approve();
 const a=await talk35(false,{speechChart:()=>p.state,ask:async q=>(await p.ask(q))?.text});
 t.after(()=>a.live.dispose());await a.voice('Notify me when within one point of demand high.');
 await a.voice('Actually, make that zero point five percent.');
 assert.match((await p.ask('show distance alerts')).text,/demand high 8 within 0.5%/);
});
test('One-word replies apply the remembered correction to exactly the chosen alerts',async()=>{
 for(const side of ['supply','demand','both']){
  const p=page();await p.approve();await p.ask('Alert me when within one point of either zone');
  assert.match((await p.ask('Make that 0.3%')).text,/Which alert/);
  assert.equal((await p.ask(side)).ok,true);
  const status=(await p.ask('distance alert status')).text;
  assert.equal(/supply 12 to 15 within 0.3%/.test(status),side!=='demand');
  assert.equal(/demand 5 to 8 within 0.3%/.test(status),side!=='supply');
 }
});
test('An expired clarification cannot rewrite a pair',async()=>{
 const p=page();await p.approve();await p.ask('Alert me when within one point of either zone');
 await p.ask('Make that 0.3%');p.env.now=()=>91000;
 assert.equal((await p.ask('both')).ok,false);
 assert.doesNotMatch((await p.ask('distance alert status')).text,/0.3%/);
});
async function distanceCall(t,options={}){
 const p=page();await p.approve();await p.ask('Alert me when within one point of supply low and one point of demand');
 const a=await talk35(false,{speechChart:()=>p.state,...options});
 t.after(()=>a.live.dispose());
 const fire=()=>tasks.pollZoneWatch(p.env,a.live.distanceNotice);
 const tick=ms=>{const fn=a.scheduled.get(ms);a.scheduled.delete(ms);fn?.();};
 const enable=async()=>{
  assert.match(await a.voice('Speak my distance alerts.'),/during this call/);
  tick(260);a.spoken.length=0;
 };
 return {p,a,fire,tick,enable};
}
test('Talk distance alerts are quiet by default and text remains available',async t=>{
 const {p,a,fire,tick}=await distanceCall(t);
 closePrice(p,11);assert.match(fire(),/Distance alert reached/);
 tick(450);assert.deepEqual(a.spoken,[]);
});
test('Talk reads paired hits in candle order once, preserving the previous answer for replay',async t=>{
 const {p,a,fire,tick,enable}=await distanceCall(t);await enable();
 a.live.reply('Your previous answer.');tick(260);a.spoken.length=0;
 closePrice(p,9);closePrice(p,11);fire();fire();
 tick(450);tick(260);tick(450);tick(260);tick(450);
 assert.equal(a.spoken.length,2);
 assert.match(a.spoken[0],/demand zone.*Closed at nine/);assert.match(a.spoken[1],/supply low.*Closed at eleven/);
 assert.match(await a.voice('Repeat that.'),/previous answer/i);
});
test('A spoken alert waits through a pending transcript and the reply',async t=>{
 const {p,a,fire,tick,enable}=await distanceCall(t);await enable();
 a.speak();closePrice(p,11);fire();tick(450);assert.deepEqual(a.spoken,[]);
 a.requests.at(-1).finish('What is the current trend?');await a.flush();
 tick(450);assert.doesNotMatch(a.spoken.join(' '),/distance alert/);
 tick(260);tick(450);assert.match(a.spoken.join(' '),/Done.*distance alert/);
});
test('Mute, ending Talk, switching panels and hidden pages discard queued speech',async t=>{
 for(const action of ['mute','end','switch','hidden']){
  let doc;const {p,a,fire,tick,enable}=await distanceCall(t,{setup:w=>{doc=w.document;}});await enable();
  closePrice(p,11);fire();
  if(action==='mute'){a.mute();a.mute();}
  if(action==='end')a.live.end();
  if(action==='switch')p.state.activeChart=2;
  if(action==='hidden')doc.hidden=true;
  tick(450);assert.deepEqual(a.spoken,[],action);assert.equal(a.scheduled.has(450),false);
 }
});
test('Silencing spoken alerts leaves confirmed text alerts enabled',async t=>{
 const {p,a,fire,tick,enable}=await distanceCall(t);await enable();
 assert.match(await a.voice('Silence distance alerts.'),/stay in chat/);
 tick(260);a.spoken.length=0;closePrice(p,11);
 assert.match(fire(),/Distance alert reached/);tick(450);assert.deepEqual(a.spoken,[]);
});
test('Invalidated candle references never emit a speech event',async()=>{
 const p=page();await p.approve();await p.ask('Alert me when within one point of either zone');
 p.bars[58].close=11;const hits=[];
 assert.match(tasks.pollZoneWatch(p.env,x=>hits.push(x)),/reference candle changed/);assert.deepEqual(hits,[]);
});
test('Speech onset holds an alert, and a 30 second wait expires without late playback',async t=>{
 let now=Date.now();
 const {p,a,fire,tick,enable}=await distanceCall(t,{setup:w=>{w.Date=class extends Date{static now(){return now;}};}});
 await enable();closePrice(p,11);fire();a.feed(.09,1200);tick(450);
 assert.deepEqual(a.spoken,[]);assert.ok(a.scheduled.has(450));
 now+=30000;tick(450);assert.deepEqual(a.spoken,[]);assert.equal(a.scheduled.has(450),false);
});
test('Opting in does not carry into a new Talk call',async t=>{
 const {p,a,fire,tick,enable}=await distanceCall(t);await enable();a.live.end();await a.start();
 closePrice(p,11);assert.match(fire(),/Distance alert reached/);tick(450);assert.deepEqual(a.spoken,[]);
});
async function firedDistance(){
 const p=page();await p.approve();await p.ask('alert me when within half a percent of supply low');
 closePrice(p,11);closePrice(p,11.95);assert.match(tasks.pollZoneWatch(p.env),/Distance alert reached/);return p;
}
test('An alert explanation uses the immediate predecessor, not the first observation',async()=>{
 const p=await firedDistance();
 const r=await p.ask('Why did that fire?');
 assert.match(r.text,/previous close of 11 was outside.*11.95 entered.*9.0909091% to 0.41841004%.*No new candle/);
 closePrice(p,13);closePrice(p,12);closePrice(p,11);p.bars.at(-1).close=12;
 assert.match((await p.ask('Is it still within range?')).text,/1 of 3.*Exits 2, returns 1.*11 is outside/);
});
test('Rearming from a review uses the latest close without replaying intervening visits',async()=>{
 const p=await firedDistance();closePrice(p,10);closePrice(p,12);
 await p.ask('Explain the last supply distance alert');
 assert.match((await p.ask('Rearm that distance alert')).text,/Rearmed.*supply low 12 within 0.5%.*exit and return/);
 assert.doesNotMatch(tasks.pollZoneWatch(p.env),/Distance alert reached/);
 assert.match((await p.ask('Actually make that 1%')).text,/Updated distance alert/);
 closePrice(p,11);closePrice(p,11.9);assert.match(tasks.pollZoneWatch(p.env),/Distance alert reached.*1%/);
});
test('A replacement alert stays intact when someone asks to restart the old one',async()=>{
 const p=await firedDistance();await p.ask('alert me when within 1 point of supply high');
 assert.equal((await p.ask('rearm my last supply distance alert')).ok,false);
 assert.match((await p.ask('show distance alerts')).text,/supply high 15 within 1 price unit/);
});
test('A review cannot rearm from changed, missing or unrelated chart data',async()=>{
 for(const change of ['prior','hit','missing','undo','panel','reset','replay']){
  const p=await firedDistance();
  if(change==='prior')p.bars.at(-3).close=10;
  if(change==='hit')p.bars.at(-2).close=11.96;
  if(change==='missing')p.bars.splice(-3,1);
  if(change==='undo')await p.ask('undo Saturn drawing');
  if(change==='panel')p.state.activeChart=2;
  if(change==='replay')p.cx.replay=()=>true;
  if(change==='reset')tasks.clearSetupQuestion(p.env);
  assert.equal((await p.ask('rearm last distance alert')).ok,false,change);
  assert.match((await p.ask('distance alert status')).text,/No distance alert/);
 }
});
test('The latest candle determines focus even when demand was checked last',async()=>{
 const p=page();await p.approve();await p.ask('alert me when within one point of either zone');
 closePrice(p,9);closePrice(p,11);tasks.pollZoneWatch(p.env);
 assert.match((await p.ask('What triggered it?')).text,/supply 12 to 15.*previous close of 9/);
 assert.match((await p.ask('What triggered the demand distance alert?')).text,/demand 5 to 8.*previous close of 10/);
 assert.match((await p.ask('Are we still in range?')).text,/Exits 1, returns 0/);
});
test('Talk can ask why an alert fired and check the range in a second turn',async t=>{
 const p=await firedDistance();
 const a=await talk35(false,{speechChart:()=>p.state,ask:async q=>(await p.ask(q))?.text});
 t.after(()=>a.live.dispose());
 assert.match(await a.voice('Explain my last distance alert.'),/supply low/i);
 closePrice(p,10);
 assert.match(await a.voice('Is it still in range?'),/outside|completed closes/i);
});
test('Simultaneous alerts require a named target before restarting',async()=>{
 const p=page();await p.approve();closePrice(p,15);
 await p.ask('alert me when within 1 point of supply low and 3 points of demand high');
 closePrice(p,11);assert.equal(tasks.pollZoneWatch(p.env).match(/Distance alert reached/g)?.length,2);
 assert.match((await p.ask('rearm last distance alert')).text,/same candle/);
 assert.match((await p.ask('why did my supply distance alert fire?')).text,/supply low 12/);
 assert.match((await p.ask('rearm that distance alert')).text,/Rearmed.*supply low/);
 assert.doesNotMatch((await p.ask('distance alert status')).text,/demand/);
});
test('A delayed pronoun cannot restart a stale alert, but a named request still works',async()=>{
 const p=await firedDistance();p.env.now=()=>91000;
 assert.equal((await p.ask('rearm that distance alert')).ok,false);
 assert.match((await p.ask('rearm the last supply distance alert')).text,/Rearmed/);
});
async function distanceView(){
 const p=await firedDistance();
 p.range={from:1,to:25};p.moves=[];
 p.cx.chart={timeScale:()=>({getVisibleLogicalRange:()=>p.range,setVisibleLogicalRange:r=>{p.moves.push(r);p.range=r;}})};
 return p;
}
test('Focus the explained trigger, two exits and a return, then restore the original range',async()=>{
 const p=await distanceView(),origin=p.range;
 for(let i=0;i<10;i++)closePrice(p,12);
 closePrice(p,13);for(let i=0;i<10;i++)closePrice(p,13);
 closePrice(p,11.96);for(let i=0;i<10;i++)closePrice(p,12);
 closePrice(p,10);
 await p.ask('Explain my last distance alert');
 assert.match((await p.ask('Show me that candle on my chart')).text,/Focused.*supply distance alert trigger at 11.95/);
 assert.ok(p.range.from<60&&p.range.to>60);
 assert.match((await p.ask('Show the first exit')).text,/exit at 13/);
 assert.match((await p.ask('Show the next return')).text,/return at 11.96/);
 assert.match((await p.ask('Show the next exit')).text,/exit at 10/);
 assert.match((await p.ask('Show the previous exit')).text,/exit at 13/);
 assert.match((await p.ask('Show the last exit')).text,/exit at 10/);
 assert.ok((await p.ask('restore my chart view')).ok);assert.deepEqual(p.range,origin);
});
test('Distance focus ignores forming candles and keeps manual zoom',async()=>{
 const p=await distanceView();p.bars.at(-1).close=9;
 assert.match((await p.ask('Zoom in on my latest supply distance alert')).text,/trigger at 11.95/);
 assert.match((await p.ask('Show the first exit')).text,/No first exit/);
 assert.equal(p.moves.length,1);
 const manual=p.range={from:4,to:32};
 assert.equal((await p.ask('restore my chart view')).ok,false);assert.deepEqual(p.range,manual);
});
test('Browse distance history without losing the first chart view',async()=>{
 const p=await distanceView(),origin=p.range;
 await p.ask('alert me when within 1 point of demand');
 for(let i=0;i<18;i++)closePrice(p,11);
 closePrice(p,9);tasks.pollZoneWatch(p.env);
 assert.match((await p.ask('Show my last distance alert')).text,/demand distance alert trigger/);
 assert.match((await p.ask('Show the previous distance alert')).text,/supply distance alert trigger/);
 assert.match((await p.ask('Show the previous distance alert')).text,/No previous/);
 assert.match((await p.ask('Show the next distance alert')).text,/demand distance alert trigger/);
 await p.ask('restore my chart view');assert.deepEqual(p.range,origin);
});
test('Changed candle extremes and mismatched chart controls prevent zoom',async()=>{
 for(const mode of ['prior','hit','market','panel','replay']){
  const p=await distanceView();
  if(mode==='prior')p.bars.at(-3).low--;
  if(mode==='hit')p.bars.at(-2).high++;
  if(mode==='market')p.cx.market=()=> 'eur';
  if(mode==='panel')p.state.layout=2;
  if(mode==='replay')p.cx.replay=()=>true;
  assert.equal((await p.ask('focus on the last distance alert')).ok,false,mode);
  assert.equal(p.moves.length,0);
 }
});
test('Recheck intervening closes during exit navigation',async()=>{
 const p=await distanceView();closePrice(p,12);closePrice(p,13);
 const scale=p.cx.chart.timeScale();
 p.cx.chart.timeScale=()=>({...scale,setVisibleLogicalRange:r=>{scale.setVisibleLogicalRange(r);p.bars.at(-3).close=14;}});
 const r=await p.ask('Show the first exit');assert.equal(r.ok,false);assert.match(r.text,/evidence changed/);
 assert.ok((await p.ask('restore my chart view')).ok);
});
async function afterDistance(){
 const p=await distanceView();
 for(const value of [12,12.02,13,11.99,10]){
  Object.assign(p.bars.at(-1),{open:value,high:value+1,low:value-1});closePrice(p,value);
 }
 p.bars.at(-1).high=1000;
 return p;
}
test('A bounded window reports exact extrema, occupancy, first transitions and longest run',async()=>{
 const p=await afterDistance();
 const r=await p.ask('What happened over the next five candles?');
 assert.match(r.text,/High 14 on candle 3, low 9 on candle 5.*Final close 10.*3 of 5.*Longest run in range 2.*First exit on candle 3.*First return on candle 4/);
 assert.match((await p.ask('What about two candles?')).text,/Final close 12.02.*2 of 2.*No exit.*candle 5.*2.02 price units/);
 assert.match((await p.ask('Over the next 3 candles')).text,/No return.*candle 2.*0.98 price units/);
});
test('Zoom to both reviewed extrema, using wick values and preserving the origin',async()=>{
 const p=await afterDistance(),original=p.range;
 await p.ask('Over five candles');
 assert.match((await p.ask('Show me the highest candle')).text,/high at 14/);
 assert.match((await p.ask('Show the low')).text,/low at 9/);
 await p.ask('restore my chart view');assert.deepEqual(p.range,original);
});
test('Refuse a changed window before or during zoom even for a revision beyond the high candle',async()=>{
 for(const when of ['before','during']){
  const p=await afterDistance();await p.ask('over 5 candles');
  const revise=()=>{p.bars.at(-2).high=15;};
  const scale=p.cx.chart.timeScale();
  if(when==='before')revise();
  else p.cx.chart.timeScale=()=>({...scale,setVisibleLogicalRange:r=>{scale.setVisibleLogicalRange(r);revise();}});
  assert.equal((await p.ask('focus on the high')).ok,false);
  assert.equal(p.moves.length,when==='before'?0:1);
 }
});
test('Missing completed bars allow a shorter follow-up and invalid counts never zoom',async()=>{
 const p=await afterDistance();
 assert.match((await p.ask('What happened over six candles?')).text,/forming candle is excluded/);
 assert.match((await p.ask('What about one candle?')).text,/Final close 12 /);
 assert.match((await p.ask('What about 101 candles?')).text,/between 1 and 100/);
 assert.equal(p.moves.length,0);
});
test('Talk carries a reviewed distance alert through a spoken window and high candle request',async t=>{
 const p=await afterDistance(),a=await talk35(false,{speechChart:()=>p.state,ask:async q=>(await p.ask(q))?.text});
 t.after(()=>a.live.dispose());await a.voice('Explain my last distance alert.');
 await a.voice('What happened over the next five candles?');
 assert.match(await a.voice('Show me the highest candle.'),/Focused/i);assert.equal(p.moves.length,1);
});
test('A spoken distance clarification delays drawing approval and then stages both original thresholds',async t=>{
 const p=page();await p.ask(request);
 const a=await talk35(false,{speechChart:()=>p.state,zonePreview:()=>tasks.zonePreviewToken(p.env),ask:async q=>(await p.ask(q))?.text});
 t.after(()=>a.live.dispose());
 assert.match(await a.voice('Notify me when within 0.35% of sup ply low and two points of the man high'),/first distance alert/);
 assert.match(await a.voice('Approve drawing'),/zone question/);
 assert.equal(p.layers.length,0);
 await a.voice('Supply');await a.voice('I said demand.');
 assert.match((await p.ask('show distance alerts')).text,/Awaiting drawing approval.*supply low 12 within 0.35%.*Awaiting drawing approval.*demand high 8 within 2/s);
 assert.equal(p.layers.length,0);
 const result=await p.ask('approve drawing');
 assert.match(result.text,/Distance alert armed.*supply low.*Distance alert armed.*demand high/);
});
test('Talk repairs the second number on a marked chart and only the corrected threshold fires',async t=>{
 const p=page();await p.approve();
 const a=await talk35(false,{speechChart:()=>p.state,zonePreview:()=>tasks.zonePreviewToken(p.env),ask:async q=>(await p.ask(q))?.text});
 t.after(()=>a.live.dispose());
 await a.voice('Alert me when within half a percent of supply low and to points of demand high');
 assert.match((await p.ask('distance alert status')).text,/No distance alert/);
 await a.voice('One');
 assert.match((await p.ask('distance alert status')).text,/supply low 12 within 0.5%.*demand high 8 within 1 price unit/s);
 closePrice(p,9.5);assert.doesNotMatch(tasks.pollZoneWatch(p.env),/Distance alert reached/);
 closePrice(p,9);assert.match(tasks.pollZoneWatch(p.env),/Distance alert reached.*demand high 8 within 1 price unit/);
 assert.match((await p.ask('distance alert status')).text,/supply low 12 within 0.5%/);
});

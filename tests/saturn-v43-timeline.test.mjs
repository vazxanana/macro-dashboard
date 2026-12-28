import {test} from 'node:test';
import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
const tasks=createRequire(import.meta.url)('../assets/pet-tasks.js');
function drawingPage(){
 const state={market:'xau',frame:'1h',ready:true,activeChart:1,layout:1},layers=[],ops=[];
 const bars=[1,1,5,1,1,7,1,1,4,1,1,9].map((n,i)=>({time:1700000000+3600*i,open:20,close:20,high:20+n,low:20-n}));
 const cx={market:()=>state.market,interval:()=>state.frame,TZ:0,replay:()=>false,bars:()=>bars,
 chart:{timeScale:()=>({timeToCoordinate:t=>(t-1700000000)/3600})},
 series:{attachPrimitive:l=>layers.push(l),detachPrimitive:l=>layers.splice(layers.indexOf(l),1),priceToCoordinate:p=>100-p}};
 const env={drawingChart:()=>cx,chartState:()=>state,now:()=>1000};
 const ask=q=>tasks.run(tasks.planContext(q,env)||tasks.plan(q),env);
 const context={};for(const k of ['save','beginPath','moveTo','lineTo','rect','fillRect','stroke','restore','fillText'])context[k]=(...a)=>ops.push([k,...a]);
 const paint=()=>layers.at(-1).paneViews()[0].renderer().draw({useMediaCoordinateSpace:f=>f({context,mediaSize:{width:500}})});
 return {ask,paint,ops,state,cx,bars,layers,env};
}
function zonePage(){
 const p=drawingPage();p.bars.splice(0,12,...Array.from({length:60},(_,i)=>({time:1700000000+i*3600,open:10,close:10,high:11,low:9,
 ...({52:{open:12,close:11,high:15,low:10},54:{close:9},55:{open:8,close:9,high:10,low:5},57:{close:11}})[i]})));return p;
}
const timeline='Review my zone timeline',delta='What changed since my last zone review?';
async function marked(){
 const p=zonePage();
 p.draw=async q=>{assert.ok((await p.ask(q)).ok);assert.ok((await p.ask('approve drawing')).ok);};
 await p.draw('mark supply and demand');
 p.add=(open=10,high=11,low=9,close=10)=>p.bars.push({time:p.bars.at(-1).time+3600,open,high,low,close});
 return p;
}
test('Demand distinguishes wick, confirmed break, partial and complete returns without reviving the zone',async()=>{
 const p=await marked();p.add(9,11,4,10);p.add(8,9,3,4);p.add(4,8,3,6);p.add(6,11,6,10);p.add();
 const result=await p.ask('What happened to my demand zone since you marked it?');
 assert.ok(result.ok,result.text);
 assert.match(result.text,/demand 5 to 8 — broken, later returned, visits 1/);
 assert.match(result.text,/wick beyond the zone to 4, no closing break, directional rejection.*break confirmed by close.*first close back inside.*first close across/s);
 assert.doesNotMatch(result.text,/supply/);assert.equal(p.layers.length,1);
});
test('Supply reports a gap and a later return without inventing a visit',async()=>{
 const p=await marked();p.add(17,18,16,17);p.add(16,16,10,11);p.add();
 const result=await p.ask('What happened to supply?');
 assert.match(result.text,/broken, later returned, visits 0.*gap beyond.*close 17.*first close back across/s);
 assert.doesNotMatch(result.text,/directional rejection/);
});
test('Successive reviews count only newly closed candles and preserve a continuous visit',async()=>{
 const p=await marked();p.add(10,16,9,13);
 assert.match((await p.ask(timeline)).text,/No new completed candles/);
 p.bars.at(-1).high=17;p.add(13,14,9,10);
 assert.match((await p.ask(delta)).text,/1 new completed candle.*supply visit 1.*wick beyond the zone to 17/s);
 p.add();const updated=await p.ask(delta);
 assert.match(updated.text,/directional rejection/);assert.doesNotMatch(updated.text,/wick beyond|visit 2/);
 assert.match((await p.ask(delta)).text,/No new completed candles/);
});
test('Changing completed prices requires a fresh review, even if the candle count stays the same',async()=>{
 const p=await marked();p.add();p.add();await p.ask(timeline);
 p.bars.at(-2).high=17;
 assert.match((await p.ask(delta)).text,/reviewed candles changed/);
 assert.match((await p.ask(timeline)).text,/wick beyond/);
 p.bars.at(-1).time=p.bars.at(-2).time;
 assert.equal((await p.ask(delta)).ok,false);
});
test('A side-specific review finds its own most recent overlay and rejects comparison across panels or replacement zones',async()=>{
 const p=await marked();await p.draw('mark supply');
 p.add(9,11,7,10);p.add();
 assert.match((await p.ask('What happened to demand?')).text,/demand visit 1/);
 p.state.activeChart=2;assert.equal((await p.ask(delta)).ok,false);
 assert.equal((await p.ask(timeline)).ok,false);
 p.state.activeChart=1;await p.draw('mark demand');assert.equal((await p.ask(delta)).ok,false);
});
test('Zone history is bounded, chronological and unavailable outside the marked chart',async()=>{
 const p=await marked();assert.equal((await p.ask(delta)).ok,false);
 for(let i=0;i<10;i++){p.add(10,13,9,10);p.add();}
 const review=await p.ask(timeline);
 assert.match(review.text,/Latest 8 of 10 events/);assert.doesNotMatch(review.text,/supply visit 2,/);
 assert.match(review.text,/supply visit 3,.*supply visit 10,/s);
 p.cx.replay=()=>true;assert.equal((await p.ask(delta)).ok,false);
 p.cx.replay=()=>false;p.bars.splice(0,60);
 assert.equal((await p.ask(timeline)).ok,false);
});
test('Conversational break evidence carries over to the opposite zone and spoken corrections',async()=>{
 const p=await marked();p.add(10,16,9,13);p.add(10,11,3,4);p.add();
 await p.ask('What happened to demand?');
 assert.match((await p.ask('Did it break?')).text,/Demand.*Broken at .*closed at 4, below 5/);
 assert.match((await p.ask('And the other one?')).text,/Supply.*wick reached 16.*closed at 13/);
 assert.match((await p.ask('No, I meant demand.')).text,/Demand.*Broken at/);
 assert.equal(p.layers.length,1);
});
test('Questions preserve the comparison baseline and separate partial from full recovery',async()=>{
 const p=await marked();p.add(8,10,3,4);p.add(4,7,3,6);await p.ask('What happened to demand?');
 assert.match((await p.ask('Has price returned?')).text,/No close back/);
 p.add(6,11,6,10);
 assert.match((await p.ask('Did it come back?')).text,/First close back at 6.*No full crossing yet/);
 p.add();
 assert.match((await p.ask('Has it returned?')).text,/Fully across at 10.*remains broken/);
 assert.match((await p.ask("What's changed since then?")).text,/2 new completed candles.*first close back.*full broken zone/s);
 assert.match((await p.ask('Anything new?')).text,/No new completed candles/);
});
test('Contact clusters count once and visits stop at a confirmed break',async()=>{
 const p=await marked();p.add(9,11,7,10);p.add(10,11,7,9);p.add();p.add(9,10,4,4);p.add(4,11,4,10);p.add();
 await p.ask('What happened to demand?');
 assert.match((await p.ask('How many touches?')).text,/2 distinct visits.*Last visit began at .*Counting stopped/);
});
test('Relative distance uses the last closed price and answers both sides without guessing',async()=>{
 const p=await marked();p.add(10,12,8,8);p.add(8,17,8,16);
 await p.ask(timeline);
 assert.match((await p.ask('Where are we now?')).text,/Supply.*4 below.*Demand.*inside/s);
 assert.match((await p.ask('What would invalidate it?')).text,/above 15.*below 5/s);
 assert.match((await p.ask('What about the other one?')).text,/Which zone/);
 const chosen=await p.ask('Supply.');
 assert.match(chosen.text,/supply 12 to 15/);assert.doesNotMatch(chosen.text,/demand/);
});
test('Topic expires after a pause, unrelated turn, panel switch or conversation reset',async()=>{
 const p=await marked();let time=1000;p.env.now=()=>time;
 const turn=()=>tasks.planContext('Did it break?',p.env)?.[0]?.kind;
 await p.ask(timeline);time+=180001;assert.notEqual(turn(),'zoneTimeline');
 await p.ask(timeline);tasks.planContext('tell me a joke',p.env);assert.notEqual(turn(),'zoneTimeline');
 await p.ask(timeline);p.state.activeChart=2;assert.equal((await p.ask('Did it break?')).ok,false);
 p.state.activeChart=1;await p.ask(timeline);tasks.clearSetupQuestion(p.env);
 assert.notEqual(turn(),'zoneTimeline');assert.equal((await p.ask(delta)).ok,false);
});
test('Short questions refuse revised history and cannot execute a compound drawing request',async()=>{
 const p=await marked();p.add();p.add();await p.ask(timeline);
 p.bars.at(-2).high=16;
 assert.match((await p.ask('Was that just a wick?')).text,/reviewed candles changed/);
 await p.ask(timeline);assert.notEqual(tasks.planContext('Did it break and approve drawing?',p.env)?.[0]?.kind,'zoneTimeline');
});
test('Break watch ignores historical events, live wicks and duplicate checks',async()=>{
 const p=await marked();p.add(10,17,9,13);p.add(13,18,12,17);
 const poll=()=>tasks.pollZoneWatch(p.env);
 assert.match((await p.ask('watch supply for breaks')).text,/Watching xau 1h.*supply.*breaks/);
 assert.equal(poll(),'');p.bars.at(-1).close=15;p.add(15,17,14,16);
 assert.equal(poll(),'');p.add();
 assert.match(poll(),/supply break confirmed by close, close 16/);
 assert.equal(poll(),'');assert.match((await p.ask('zone watch status')).text,/supply/);
});
test('Return watch catches partial and full returns in order after replay without reviving the zone',async()=>{
 const p=await marked();await p.ask('watch demand for returns');
 p.cx.replay=()=>true;p.add(9,11,3,4);p.add(4,8,4,7);p.add(7,11,7,10);p.add();
 assert.equal(tasks.pollZoneWatch(p.env),'');p.cx.replay=()=>false;
 const text=tasks.pollZoneWatch(p.env);
 assert.match(text,/first close back inside.*first close across/s);assert.doesNotMatch(text,/break confirmed/);
 assert.equal(tasks.pollZoneWatch(p.env),'');
});
test('Filtered visits survive chart switching and do not consume manual comparison history',async()=>{
 const p=await marked();await p.ask(timeline);await p.ask('monitor my zones for retests');
 p.state.activeChart=2;p.add(10,14,9,12);p.add(12,14,8,10);p.add();
 assert.equal(tasks.pollZoneWatch(p.env),'');p.state.activeChart=1;
 const text=tasks.pollZoneWatch(p.env);
 assert.match(text,/supply visit 1.*demand visit 1/s);assert.doesNotMatch(text,/visit 2/);
 assert.match((await p.ask(delta)).text,/2 new completed candles/);
 assert.match((await p.ask('stop watching zones')).text,/Stopped/);
 p.add(10,14,9,12);p.add();assert.equal(tasks.pollZoneWatch(p.env),'');
});
test('A revision stops the watch once, while chat reset discards the watch entirely',async()=>{
 const p=await marked();p.add();p.add();await p.ask('watch zones');p.bars.at(-2).low=3;
 assert.match(tasks.pollZoneWatch(p.env),/stopped.*reviewed candles changed/);
 assert.equal(tasks.pollZoneWatch(p.env),'');
 await p.ask('watch zones');tasks.clearSetupQuestion(p.env);
 assert.match((await p.ask('zone watch status')).text,/No active/);
});
test('Watch stays tied to its drawing and does not interrupt approval of a new drawing',async()=>{
 const p=await marked();await p.ask('watch zones');
 await p.ask('mark supply');p.add(10,14,9,13);p.add();
 assert.match(tasks.pollZoneWatch(p.env),/supply visit/);
 await p.ask('mark supply');assert.equal(tasks.pollZoneWatch(p.env),'');
 assert.ok((await p.ask('approve drawing')).ok);
 await p.ask('undo Saturn drawing');assert.equal(tasks.pollZoneWatch(p.env),'');
 await p.ask('undo Saturn drawing');assert.match(tasks.pollZoneWatch(p.env),/removed/);
});
test('A failed replacement keeps the original scope and status can be cancelled off chart',async()=>{
 const p=await marked();await p.ask('watch supply');p.state.activeChart=2;
 assert.match((await p.ask('watch demand')).text,/previous watch is unchanged/);
 p.state.ready=false;assert.match((await p.ask('what zones are you watching?')).text,/supply/);
 assert.match((await p.ask('cancel my zone watch')).text,/Stopped/);
});
test('A spoken pair applies different filters and orders both results by close time',async()=>{
 const p=await marked();
 const start=await p.ask('Please watch supply for breaks, and demand for retests.');
 assert.match(start.text,/supply • breaks.*demand • visits/s);
 p.add(10,13,9,12);p.add(10,11,7,10);p.add(10,17,9,16);p.add();
 const report=tasks.pollZoneWatch(p.env);
 assert.match(report,/demand visit 1.*supply visit 2, break confirmed/s);
 assert.doesNotMatch(report,/supply visit 1/);
 assert.equal(tasks.pollZoneWatch(p.env),'');
});
test('Independent starts retain pending events on the other side and allow selective cancellation',async()=>{
 const p=await marked();await p.ask('watch supply for visits');
 p.add(10,13,9,12);p.add();
 await p.ask('monitor demand for breaks');
 assert.match(tasks.pollZoneWatch(p.env),/supply visit/);
 await p.ask('stop watching supply');
 const status=await p.ask('zone watch status');
 assert.match(status.text,/demand • breaks/);assert.doesNotMatch(status.text,/supply/);
 p.add(10,17,9,16);p.add(10,11,3,4);p.add();
 const report=tasks.pollZoneWatch(p.env);assert.match(report,/demand visit/);assert.doesNotMatch(report,/supply/);
});
test('Pause one side and catch up exactly once without replaying the other side',async()=>{
 const p=await marked();await p.ask('watch supply and demand for breaks');
 await p.ask('pause watching supply');
 assert.match((await p.ask('zone watch status')).text,/Paused.*supply • breaks.*Watching.*demand • breaks/s);
 p.add(10,17,9,16);p.add(10,11,3,4);p.add();
 const first=tasks.pollZoneWatch(p.env);assert.match(first,/demand/);assert.doesNotMatch(first,/supply/);
 await p.ask('resume my supply watch');
 const next=tasks.pollZoneWatch(p.env);assert.match(next,/supply/);assert.doesNotMatch(next,/demand/);
 assert.equal(tasks.pollZoneWatch(p.env),'');
});
test('Explicit pair validates both drawings before replacing any filter',async()=>{
 const p=await marked();await p.ask('undo Saturn drawing');await p.draw('mark supply');
 await p.ask('watch supply for visits');
 const attempt=await p.ask('watch supply for returns and demand for breaks');
 assert.equal(attempt.ok,false);assert.match(attempt.text,/Mark demand/);
 assert.match((await p.ask('zone watch status')).text,/supply • visits/);
});
test('Separate drawings have independent lifetimes and a single coherent candle sample',async()=>{
 const p=await marked();await p.draw('mark supply');await p.ask('watch zones');
 let reads=0;p.cx.bars=()=>{reads++;return p.bars;};
 assert.equal(tasks.pollZoneWatch(p.env),'');assert.equal(reads,1);
 await p.ask('undo Saturn drawing');p.add(10,11,7,9);p.add();
 const report=tasks.pollZoneWatch(p.env);
 assert.match(report,/demand visit 1.*stopped.*supply.*removed/s);
 assert.doesNotMatch((await p.ask('zone watch status')).text,/supply/);
});
test('Pause and resume the pair as a group and cancel both with one command',async()=>{
 const p=await marked();await p.ask('watch zones');await p.ask('pause watching zones');
 p.add(10,15,6,10);p.add();
 assert.equal(tasks.pollZoneWatch(p.env),'');
 await p.ask('resume zone watch');
 assert.match(tasks.pollZoneWatch(p.env),/supply visit 1.*demand visit 1/s);
 await p.ask('cancel zone watch');
 assert.match((await p.ask('zone watch status')).text,/No active/);
});
test('Why after an alert explains a saved close on the original chart with exact boundaries',async()=>{
 const p=await marked();await p.ask('watch demand for breaks');
 p.add(9,11,3,4);p.add();tasks.pollZoneWatch(p.env);
 p.state.market='nas';p.state.frame='5m';p.state.ready=false;
 p.bars.at(-2).close=7;
 const why=await p.ask('Why?');
 assert.match(why.text,/xau 1h.*demand 5 to 8.*filter • breaks.*closed below 5/s);
 assert.match((await p.ask('Show me the candle')).text,/Open 9, high 11, low 3, close 4/);
});
test('Distinct wick, rejection and recovery evidence stays accessible after stopping',async()=>{
 const p=await marked();await p.ask('watch zones');
 p.add(13,16,9,10);p.add(9,11,3,4);p.add(4,7,3,6);p.add();
 tasks.pollZoneWatch(p.env);await p.ask('stop watching zones');
 assert.match((await p.ask('Why did you alert me?')).text,/back inside.*stayed broken/);
 assert.match((await p.ask('The previous one?')).text,/closed below 5/);
 assert.match((await p.ask('What about the one before that?')).text,/wick went above 15.*closed away/);
 assert.match((await p.ask('the previous one')).text,/No earlier/);
});
test('Side scoped history and summary retain delivery order and separate overlapping conditions',async()=>{
 const p=await marked();await p.ask('watch zones');
 p.add(9,11,7,10);p.add(10,14,9,13);p.add(10,11,3,4);p.add();tasks.pollZoneWatch(p.env);
 assert.match((await p.ask('Summarize my zone alerts')).text,/demand • 2 events, 2 visits, 1 break,.*supply • 1 event,/s);
 const list=await p.ask('show my recent demand alerts');
 assert.match(list.text,/demand visit 1.*demand visit 2/s);assert.doesNotMatch(list.text,/supply/);
 assert.match((await p.ask('the previous one')).text,/demand visit 1/);
});
test('Revised history invalidates evidence without silently overwriting the original snapshot',async()=>{
 const p=await marked();await p.ask('watch demand');
 p.add(9,11,3,4);p.add();tasks.pollZoneWatch(p.env);
 p.bars.at(-2).close=7;tasks.pollZoneWatch(p.env);
 assert.match((await p.ask('Explain the last demand alert')).text,/close 4.*could not be verified/s);
});
test('Alert recall is bounded, clearing it preserves the watch and a new chat discards both',async()=>{
 const p=await marked();await p.ask('watch supply for visits');
 for(let i=0;i<40;i++){p.add(10,13,9,12);p.add();}
 assert.match(tasks.pollZoneWatch(p.env),/Latest 8 of 40/);
 assert.match((await p.ask('Show zone alert history')).text,/Latest 8 of 32/);
 await p.ask('forget my zone alert history');
 assert.match((await p.ask('Explain the latest zone alert')).text,/No saved/);
 p.add(10,13,9,12);p.add();assert.match(tasks.pollZoneWatch(p.env),/visit 41/);
 tasks.clearSetupQuestion(p.env);assert.match((await p.ask('show zone alerts')).text,/No saved/);
});
test('Unrelated turns and stale prompts cannot take over a new subject',async()=>{
 const p=await marked();await p.ask('watch demand');
 p.add(9,11,3,4);p.add();tasks.pollZoneWatch(p.env);
 tasks.planContext('explain the RSI',p.env);
 assert.notEqual(tasks.planContext('why?',p.env)?.[0]?.kind,'zoneAlert');
 await p.ask('explain my last zone alert');p.env.now=()=>999999;
 assert.notEqual(tasks.planContext('show me the evidence',p.env)?.[0]?.kind,'zoneAlert');
});
async function watchedView(){
 const p=await marked();
 p.range={from:5,to:35};p.moves=[];
 p.cx.chart.timeScale=()=>({getVisibleLogicalRange:()=>p.range,setVisibleLogicalRange:r=>{p.moves.push(r);p.range=r;}});
 await p.ask('watch zones for visits');
 p.add(9,11,7,10);for(let i=0;i<15;i++)p.add();
 p.add(11,14,9,12);p.add(12,15,8,10);p.add(10,11,9,11);p.add(11,100,1,10);
 tasks.pollZoneWatch(p.env);
 return p;
}
test('Focus a named alert and the preceding one then return to the initial viewport',async()=>{
 const p=await watchedView(),origin=p.range;
 const focus=await p.ask('Focus on my latest supply alert');
 assert.ok(focus.ok,focus.text);assert.match(focus.text,/supply visit/);
 assert.ok(p.range.from<76&&p.range.to>76);
 assert.match((await p.ask('Show the previous one on the chart')).text,/No earlier/);
 await p.ask('zoom in on the latest zone alert');
 assert.match((await p.ask('show the previous one on the chart')).text,/supply visit/);
 assert.match((await p.ask('show the previous one on the chart')).text,/demand visit/);
 assert.ok(p.range.from<60&&p.range.to>60);
 assert.ok((await p.ask('restore my chart view')).ok);assert.deepEqual(p.range,origin);
});
test('Alert explanation connects to a chart zoom and preserves manual navigation',async()=>{
 const p=await watchedView();
 await p.ask('explain my last supply alert');
 assert.ok((await p.ask('Show me that candle on my chart')).ok);
 const manual=p.range={from:12,to:44};
 assert.equal((await p.ask('restore my chart view')).ok,false);
 assert.deepEqual(p.range,manual);assert.equal(p.moves.length,1);
});
test('Alert zoom refuses changed candle values, mismatched frames, replay or linked panels',async()=>{
 const p=await watchedView(),go=()=>p.ask('take me to the latest supply alert');
 p.state.layout=2;assert.equal((await go()).ok,false);
 p.state.layout=1;p.state.frame='5m';assert.equal((await go()).ok,false);
 p.state.frame='1h';p.cx.TZ=60;assert.equal((await go()).ok,false);
 p.cx.TZ=0;p.cx.replay=()=>true;assert.equal((await go()).ok,false);
 p.cx.replay=()=>false;p.bars[76].low=8;assert.equal((await go()).ok,false);
 assert.equal(p.moves.length,0);
});
test('Outcome reports completed candle range and change relative to the named alert, excluding live spikes',async()=>{
 const p=await watchedView();await p.ask('explain the latest supply alert');
 const result=await p.ask('What happened over the next 2 candles?');
 assert.match(result.text,/high 15, low 8, final close 11 .*8.33%.*below the original zone/);
 assert.equal((await p.ask('what happened in the next 3 candles')).ok,false);
 p.bars[76].high=17;assert.equal((await p.ask('what happened in the next 1 candle')).ok,false);
 assert.equal(p.moves.length,0);
});
test('Failed focus does not switch the alert being discussed and missing candles never redirect a zoom',async()=>{
 const p=await watchedView();await p.ask('explain my last zone alert');
 p.bars.splice(76,1);
 assert.equal((await p.ask('show the previous one on the chart')).ok,false);
 assert.match((await p.ask('show me the candle')).text,/demand.*Open 12/s);
 assert.equal(p.moves.length,0);
});
async function sampleAlerts(){
 const p=await marked();await p.ask('watch zones');
 p.add(9,11,7,10);p.add(10,11,9,11);
 p.add(10,11,7,10);p.add(10,11,9,9);
 p.add(10,14,9,13);p.add(13,14,9,10);
 p.add(9,11,3,4);p.add(4,7,3,6);p.add(6,10,5,9);p.add(10,99,1,10);
 tasks.pollZoneWatch(p.env);
 return p;
}
test('Comparisons use median price changes, closed windows and exact zone positions',async()=>{
 const p=await sampleAlerts();
 const result=await p.ask('compare demand visits over one candle');
 assert.ok(result.ok,result.text);
 assert.match(result.text,/3 of 3.*Median price change \+10.00%.*Higher 2, lower 1, unchanged 0.*above 2, inside 1, below 0/s);
 assert.match((await p.ask('What about supply?')).text,/1 of 1.*-23.08%.*below 1/s);
 assert.match((await p.ask('what about both sides?')).text,/4 of 4.*supply.*demand/s);
});
test('Conversational horizon keeps the type of event and skips unfinished windows',async()=>{
 const p=await sampleAlerts();
 assert.match((await p.ask('What usually happened after demand was tested?')).text,/visits.*next 5 completed.*2 of 3.*Waiting for candles 1/s);
 assert.match((await p.ask('try two candles')).text,/visits.*3 of 3/s);
 assert.match((await p.ask('compare demand returns over 1 candle')).text,/1 of 2.*Waiting for candles 1.*50.00%/s);
 assert.match((await p.ask('compare zone breaks over 2 candles')).text,/1 of 1.*125.00%/s);
});
test('Non-overlap keeps the earliest eligible window on each side',async()=>{
 const p=await sampleAlerts();await p.ask('compare zone visits over 2 candles');
 assert.match((await p.ask('exclude overlapping windows')).text,/3 of 4.*skipped per side 1.*supply • 1 measured.*demand • 2 measured/s);
 assert.match((await p.ask('include overlapping windows')).text,/4 of 4/);
});
test('Changed source candles and bad outcome bars are reported, never averaged',async()=>{
 const p=await sampleAlerts();p.bars[60].low=6;p.bars[63].high=5;
 const result=await p.ask('compare demand visits over 1 candle');
 assert.match(result.text,/1 of 3.*missing or changed 2.*50.00%/s);
 p.bars[61].time=p.bars[60].time;assert.equal((await p.ask('try 2 candles')).ok,false);
});
test('Scope changes and replay cannot silently substitute a different chart',async()=>{
 const p=await sampleAlerts();await p.ask('compare zone alerts');
 p.state.frame='5m';assert.equal((await p.ask('show the examples')).ok,false);
 p.state.frame='1h';p.cx.replay=()=>true;assert.equal((await p.ask('compare zone alerts')).ok,false);
 p.cx.replay=()=>false;p.cx.TZ=60;assert.equal((await p.ask('compare zone alerts')).ok,false);
});
test('Numbered cases keep their original references when new alerts arrive',async()=>{
 const p=await sampleAlerts();await p.ask('compare demand visits over 1 candle');
 const list=await p.ask('show me the examples');
 assert.match(list.text,/1\. .*visit 1.*2\. .*visit 2.*3\. .*visit 3/s);
 p.add(10,14,9,13);p.add();tasks.pollZoneWatch(p.env);
 assert.match((await p.ask('explain example two')).text,/demand visit 2/);
 assert.match((await p.ask('what happened over the next one candle')).text,/final close 9/);
});
test('Opening an example uses the checked chart zoom and rejects out of range selections',async()=>{
 const p=await watchedView();await p.ask('compare demand visits over one candle');
 await p.ask('show the examples');assert.equal((await p.ask('open example eight')).ok,false);
 assert.equal(p.moves.length,0);
 await p.ask('compare demand visits over one candle');await p.ask('show the examples');
 assert.match((await p.ask('open example one')).text,/Focused on.*demand visit/);
 assert.equal(p.moves.length,1);
});
import {talk35} from './helpers/talk.mjs';
async function zoneCall(t){
 const p=await marked();
 const call=await talk35(false,{speechChart:()=>p.state,ask:async q=>(await p.ask(q)).text});
 t.after(()=>call.live.dispose());
 return {...p,...call};
}
test('Talk clarifies an ambiguous transcript without arming a watch and remembers only on request',async t=>{
 const p=await zoneCall(t);
 assert.match(await p.voice('Watch the man for brakes.'),/supply or demand/i);
 assert.equal(p.asked.length,0);assert.match((await p.ask('zone watch status')).text,/No active/);
 await p.voice('Remember demand');
 assert.deepEqual(p.asked,['watch demand for breaks']);
 assert.match((await p.ask('zone watch status')).text,/demand • breaks/);
 assert.match(await p.voice('Review zone pronunciations'),/the man means demand/i);
 await p.voice('monitor the man for re tests');
 assert.equal(p.asked.at(-1),'monitor demand for retests');
 assert.match((await p.ask('zone watch status')).text,/demand • visits/);
});
test('Talk reuses a confirmed sound for read-only comparisons with spoken candle counts',async t=>{
 const p=await zoneCall(t);
 await p.voice('watch d man for brakes');await p.voice('remember demand');
 p.add(9,11,3,4);p.add(4,8,3,7);p.add(7,11,6,10);p.add();
 tasks.pollZoneWatch(p.env);
 const reply=await p.voice('Compare d man brakes over two candles');
 assert.equal(p.asked.at(-1),'compare demand breaks over two candles');
 assert.match(reply,/demand/i);
 await p.voice('forget zone pronunciations');
 assert.match(await p.voice('monitor d man for returns'),/supply or demand/i);
});
test('A one-off side selection does not train the call and neither cancels',async t=>{
 const p=await zoneCall(t);
 await p.voice('monitor sup ply for visits');await p.voice('I meant supply');
 assert.deepEqual(p.asked,['monitor supply for visits']);
 assert.match(await p.voice('monitor sup ply for visits'),/supply or demand/i);
 assert.match(await p.voice('neither'),/Cancelled/i);assert.equal(p.asked.length,1);
});
test('An intervening panel change invalidates a spoken zone question without teaching it',async t=>{
 const p=await zoneCall(t);await p.voice('watch de man for visits');p.state.activeChart=2;
 assert.match(await p.voice('remember demand'),/chart changed/i);
 assert.equal(p.asked.length,0);p.state.activeChart=1;
 assert.match(await p.voice('watch de man for visits'),/supply or demand/i);
});
test('Talk discards zone corrections at the end of the call',async t=>{
 const p=await zoneCall(t);await p.voice('watch the man for brakes');await p.voice('remember demand');
 p.live.end();await p.start();
 assert.match(await p.voice('watch the man for brakes'),/supply or demand/i);
 assert.equal(p.asked.length,1);
});
test('Spoken chart homophones are normalized only in complete scoped requests',async t=>{
 const p=await zoneCall(t);
 await p.voice('Saturn, could you please watch my supply zone for brakes?');
 assert.equal(p.asked.at(-1),'watch supply for breaks');
 await p.voice('compare supply re tests over five candles');
 assert.equal(p.asked.at(-1),'compare supply retests over five candles');
});
test('Expired voice questions and compound commands never teach or replay a zone instruction',async t=>{
 let now=1000;
 const p=await talk35(false,{speechChart:()=>({market:'xau',frame:'1h',activeChart:1}),setup:w=>{w.Date=class extends Date{static now(){return now;}};}});
 t.after(()=>p.live.dispose());
 await p.voice('watch the man for returns');now+=30001;
 assert.match(await p.voice('remember demand'),/expired/);
 assert.equal(p.asked.length,0);
 await p.voice('watch the man for brakes and approve drawing');
 assert.ok(p.asked.every(q=>q==='watch the man for brakes and approve drawing'));
 assert.match(await p.voice('watch the man for returns'),/supply or demand/i);
});
test('Unrelated transcripts stay intact and do not consume the previous watch request',async t=>{
 const p=await talk35(false,{speechChart:()=>({market:'xau',frame:'1h',activeChart:1})});
 t.after(()=>p.live.dispose());
 await p.voice('watch the man for visits');await p.voice('Tell me about supply chains');
 await p.voice('I meant demand');
 assert.deepEqual(p.asked,['Tell me about supply chains','I meant demand']);
});
test('Talk preserves the first watch when the second needs a correction',async t=>{
 const p=await zoneCall(t);
 assert.match(await p.voice('Saturn, can you watch supply for brakes and the man for re tests?'),/second watch.*retests/i);
 assert.equal(p.asked.length,0);
 await p.voice('I meant demand');
 assert.deepEqual(p.asked,['watch supply for breaks and demand for retests']);
 assert.match((await p.ask('zone watch status')).text,/supply • breaks.*demand • visits/s);
 p.add(10,14,7,10);p.add();const alert=tasks.pollZoneWatch(p.env);
 assert.match(alert,/demand visit/);assert.doesNotMatch(alert,/supply/);
});
test('Both ambiguous sides can be corrected sequentially and reused with different filters',async t=>{
 const p=await zoneCall(t);
 assert.match(await p.voice('monitor sup ply for visits and d man for returns'),/first watch/i);
 assert.match(await p.voice('remember supply'),/second watch/i);
 assert.equal(p.asked.length,0);
 await p.voice('remember demand');
 await p.voice('watch d man for brakes and sup ply for returns');
 assert.deepEqual(p.asked,['watch supply for visits and demand for returns','watch demand for breaks and supply for returns']);
 assert.match((await p.ask('zone watch status')).text,/supply • returns.*demand • breaks/s);
});
test('A duplicate choice waits for a numbered repair and retains the shared filter',async t=>{
 const p=await zoneCall(t);
 await p.voice('watch supply and the man for brakes');
 assert.match(await p.voice('supply'),/both watches say supply/i);
 assert.equal(p.asked.length,0);
 await p.voice('second demand');
 assert.deepEqual(p.asked,['watch supply for breaks and demand for breaks']);
});
test('An explicit filter repair affects only the selected part',async t=>{
 const p=await zoneCall(t);
 await p.voice('watch de man for returns and supply for re tests');
 await p.voice('first demand for breaks');
 assert.deepEqual(p.asked,['watch demand for breaks and supply for retests']);
});
test('A cancelled pair leaves the previous watch and learned vocabulary alone',async t=>{
 const p=await zoneCall(t);
 await p.ask('watch supply for visits');
 await p.voice('watch sup ply for brakes and d man for returns');
 await p.voice('remember supply');await p.voice('neither');
 assert.match(await p.voice('review zone pronunciations'),/No saved/i);
 assert.equal(p.asked.length,0);
 assert.match((await p.ask('zone watch status')).text,/supply • visits/);
});
test('Selective forgetting preserves the other pronunciation and panel changes discard pending choices',async t=>{
 const p=await zoneCall(t);
 await p.voice('watch sup ply and the mand for visits');
 await p.voice('remember supply');await p.voice('remember demand');
 assert.match(await p.voice('forget zone pronunciation for sup ply'),/removed/i);
 const saved=await p.voice('review zone pronunciations');
 assert.match(saved,/the mand means demand/i);assert.doesNotMatch(saved,/sup ply/i);
 assert.match(await p.voice('watch sup ply and the mand for returns'),/first watch/i);
 p.state.activeChart=2;
 assert.match(await p.voice('supply'),/chart changed/i);
 assert.equal(p.asked.length,1);
});
test('Same sound on opposite sides is never retained as an ambiguous mapping',async t=>{
 const p=await zoneCall(t);
 await p.voice('watch the man for brakes and the man for returns');
 await p.voice('remember demand');await p.voice('remember supply');
 assert.deepEqual(p.asked,['watch demand for breaks and supply for returns']);
 assert.match(await p.voice('review zone pronunciations'),/No saved/i);
});
const briefOf=result=>tasks.dueSpeechLead(result,result.text);
test('Talk leads with the result of a comparison and retains the complete answer for go on',async t=>{
 const p=await sampleAlerts(),call=await talk35();t.after(()=>call.live.dispose());
 const result=await p.ask('compare demand visits over one candle');
 call.live.reply(result.text,result);await call.flush();
 assert.match(call.spoken.join(' '),/After one candle, the median change across 3 demand alerts was ten percent/);
 assert.doesNotMatch(call.spoken.join(' '),/Waiting for candles|original zone/);
 assert.match(await call.voice('go on'),/saved events measured/i);
});
test('A spoken watch receipt names both filters and warns about replacement',async()=>{
 const p=await marked(),cmd='watch supply for breaks and demand for returns';
 assert.match(briefOf(await p.ask(cmd)),/supply for breaks and demand for returns.*active/);
 assert.match(briefOf(await p.ask('watch demand for visits')),/replaced the previous demand watch/);
});
test('Closing breaks and wick-only visits get different short answers without reading the whole timeline',async()=>{
 const p=await marked();p.add(10,16,9,13);p.add(10,11,3,4);p.add();
 assert.match(briefOf(await p.ask(timeline)),/wick crossed supply.*no candle closed above 15.*Demand broke on a close at 4, below 5/);
 assert.match(briefOf(await p.ask(delta)),/No new candles/);
 p.add(4,8,3,6);p.add();assert.match(briefOf(await p.ask(delta)),/Latest on demand.*back across/);
});
test('Short follow-ups give the boundary, position and recovery status directly',async()=>{
 const p=await sampleAlerts();await p.ask('what happened to demand?');
 assert.match(briefOf(await p.ask('what would invalidate it?')),/already broke.*close below 5/);
 assert.match(briefOf(await p.ask('did it come back?')),/fully across demand at 9.*remains broken/);
 assert.match(briefOf(await p.ask('how far away are we?')),/1 above demand.*remains broken/);
});
test('A revised alert puts the verification warning ahead of any saved values',async()=>{
 const p=await sampleAlerts();
 assert.match(briefOf(await p.ask('show me the last demand alert')),/zone stayed broken/);
 assert.match(briefOf(await p.ask('show me the candle')),/Open 6, high 10, low 5, close 9/);
 p.bars.at(-2).high=12;tasks.pollZoneWatch(p.env);
 const result=await p.ask('explain my last demand alert');
 assert.match(briefOf(result),/^I can no longer verify/);
 assert.doesNotMatch(briefOf(result),/close 9/);
});
test('Spoken comparisons disclose exclusions, missing outcomes and example counts',async()=>{
 const p=await sampleAlerts();
 assert.match(briefOf(await p.ask('compare demand visits over 5 candles')),/2 of 3 saved events/);
 assert.match(briefOf(await p.ask('show the examples')),/listed 2 examples/);
 assert.match(briefOf(await p.ask('compare demand visits over 100 candles')),/No usable outcomes.*3 waiting/);
});
test('Failed, forged or modified chart reports cannot get a success lead',async()=>{
 const p=await marked(),result=await p.ask('watch zones');
 assert.equal(briefOf({...result}),null);
 assert.equal(tasks.dueSpeechLead(result,'other'),null);
 result.text='Changed';assert.equal(briefOf(result),null);
 p.cx.replay=()=>true;assert.equal(briefOf(await p.ask('watch zones')),null);
});
const combined='mark supply and demand then watch supply for breaks and demand for retests';
test('Combined plan previews both filters, then attaches one drawing and arms both sides after approval',async()=>{
 const p=zonePage(),preview=await p.ask(combined);
 assert.match(preview.text,/Then watch supply for breaks and demand for visits/);
 assert.equal(p.layers.length,0);assert.match((await p.ask('zone watch status')).text,/No active/);
 const result=await p.ask('approve drawing');assert.ok(result.ok,result.text);
 assert.match(briefOf(result),/marked.*supply for breaks and demand for visits/);
 assert.equal(p.layers.length,1);
 for(const [high,low] of [[14,7],[11,9]])p.bars.push({time:p.bars.at(-1).time+3600,open:10,close:10,high,low});
 const report=tasks.pollZoneWatch(p.env);
 assert.match(report,/demand visit/);assert.doesNotMatch(report,/supply visit/);
 assert.equal((await p.ask('approve drawing')).ok,false);
});
test('Custom lookback and pronoun references preserve the selected side and filter',async()=>{
 const p=zonePage();
 assert.match((await p.ask('mark demand over the last 40 candles and then watch it for returns')).text,/40 candles.*watch demand for returns/);
 assert.ok((await p.ask('approve drawing')).ok);
 assert.match((await p.ask('zone watch status')).text,/demand • returns/);
 assert.equal((await p.ask('mark supply then watch both for breaks')).ok,false);
 assert.equal((await p.ask('mark demand then watch supply for visits')).ok,false);
});
test('Cancellation, conversation reset, timeout or a changed chart invalidate both steps',async()=>{
 for(const action of ['cancel','reset','timeout','panel','newbar']){
  const p=zonePage();await p.ask(combined);
  if(action==='cancel')assert.ok((await p.ask('cancel zone plan')).ok);
  if(action==='reset')tasks.clearSetupQuestion(p.env);
  if(action==='timeout')p.env.now=()=>31000;
  if(action==='panel')p.state.activeChart++;
  if(action==='newbar')p.bars.push({...p.bars.at(-1),time:p.bars.at(-1).time+3600});
  assert.equal((await p.ask('approve drawing')).ok,false,action);
  assert.equal(p.layers.length,0);assert.match((await p.ask('zone watch status')).text,/No active/);
 }
});
test('Replacing a watch requires an unchanged preview and leaves unrelated watches alone',async()=>{
 const p=await marked();await p.ask('watch zones for visits');
 assert.match((await p.ask('mark and watch demand for returns')).text,/replaces the demand watch/);
 await p.ask('pause watching demand');
 assert.equal((await p.ask('approve drawing')).ok,false);assert.equal(p.layers.length,1);
 await p.ask('mark and watch demand for returns');assert.ok((await p.ask('approve drawing')).ok);
 assert.match((await p.ask('zone watch status')).text,/supply • visits.*demand • returns/s);
 assert.match((await p.ask('undo Saturn drawing')).text,/stopped watching demand/);
 const remaining=await p.ask('zone watch status');
 assert.match(remaining.text,/supply • visits/);assert.doesNotMatch(remaining.text,/demand/);
});
test('A failed attachment or a panel switch during attachment preserves the older overlay and watch',async()=>{
 for(const change of ['throw','switch']){
  const p=await marked();await p.ask('watch demand for visits');
  const original=p.layers[0];await p.ask('mark and watch demand for breaks');
  p.cx.series.attachPrimitive=layer=>{
   if(change==='throw')throw Error('offline');
   p.layers.push(layer);p.state.activeChart=2;
  };
  const result=await p.ask('approve drawing');assert.equal(result.ok,false);
  assert.deepEqual(p.layers,[original]);assert.match((await p.ask('zone watch status')).text,/demand • visits/);
 }
});
test('A combined plan will not fill a missing side with a previously marked zone',async()=>{
 const p=await marked();p.bars[52]={...p.bars[51],time:p.bars[52].time};
 const result=await p.ask('mark supply and demand over 40 candles then watch both zones for visits');
 assert.equal(result.ok,false,result.text);assert.equal((await p.ask('approve drawing')).ok,false);
 assert.equal(p.layers.length,1);assert.match((await p.ask('zone watch status')).text,/No active/);
});
test('Plan revisions change filters independently or together without arming a watch',async()=>{
 const p=zonePage();await p.ask(combined);
 assert.match((await p.ask('change demand to returns')).text,/supply for breaks and demand for returns/);
 assert.match((await p.ask('swap zone watch filters')).text,/supply for returns and demand for breaks/);
 assert.match((await p.ask('set both watches to re tests')).text,/supply for visits and demand for visits/);
 assert.match((await p.ask('set both to all events')).text,/supply for all zone events and demand for all zone events/);
 assert.equal(p.layers.length,0);assert.match((await p.ask('zone watch status')).text,/No active/);
});
test('Revision history supports comparing, undoing, redoing, branching and resetting settings',async()=>{
 const p=zonePage();await p.ask(combined);
 await p.ask('use forty candles');await p.ask('swap zone watch filters');
 assert.match((await p.ask('compare zone plan changes')).text,/Original .*50 candles.*supply for breaks.*Current .*40 candles.*supply for visits/s);
 assert.match((await p.ask('undo zone plan edit')).text,/40 candles.*supply for breaks/);
 assert.match((await p.ask('redo zone plan edit')).text,/40 candles.*supply for visits/);
 await p.ask('undo zone plan edit');await p.ask('change supply to returns');
 assert.equal((await p.ask('redo zone plan edit')).ok,false);
 assert.match((await p.ask('reset zone plan')).text,/50 candles.*supply for breaks and demand for visits/);
});
test('Only watch preserves both drawings while only mark and watch narrows both steps',async()=>{
 const p=zonePage();await p.ask(combined);
 assert.match((await p.ask('only watch demand')).text,/supply 12 to 15, demand 5 to 8.*Then watch demand for visits/);
 await p.ask('only mark and watch demand');
 assert.doesNotMatch((await p.ask('show zone plan')).text,/supply/);
 assert.match((await p.ask('also watch supply for returns')).text,/supply 12 to 15.*demand for visits and supply for returns/);
 assert.doesNotMatch((await p.ask('drop demand from the plan')).text,/demand/);
 assert.ok((await p.ask('approve drawing')).ok);
 assert.match((await p.ask('zone watch status')).text,/supply • returns/);
});
test('Contextual edits never extend approval and cannot cross panels or new candles',async()=>{
 for(const change of ['clock','panel','bar']){
  const p=zonePage();await p.ask(combined);p.env.now=()=>29000;
  assert.match((await p.ask('use the last 40 candles')).text,/within 2 seconds/);
  if(change==='clock')p.env.now=()=>31000;
  if(change==='panel')p.state.activeChart=2;
  if(change==='bar')p.bars.push({...p.bars.at(-1),time:p.bars.at(-1).time+3600});
  assert.equal((await p.ask('review zone plan')).ok,false);
  assert.equal((await p.ask('approve drawing')).ok,false);assert.equal(p.layers.length,0);
 }
});
test('Failed changes require review before the previous settings can be approved',async()=>{
 for(const edit of ['use 301 candles','use 200 candles','drop supply','change both to visits']){
  const p=zonePage();await p.ask('mark and watch supply for returns');
  assert.equal((await p.ask(edit)).ok,false,edit);
  assert.equal((await p.ask('approve drawing')).ok,false);
  assert.match((await p.ask('review zone plan')).text,/50 candles.*watch supply for returns/);
  assert.ok((await p.ask('approve drawing')).ok);
 }
});
test('Saved recipes recalculate levels on the destination and forget without removing the active watches',async()=>{
 const p=zonePage();await p.ask(combined);await p.ask('change supply to returns');
 await p.ask('save zone plan');await p.ask('swap zone watch filters');await p.ask('cancel zone plan');
 assert.doesNotMatch((await p.ask('show saved zone plan')).text,/xau|12 to 15/);
 p.state.market='nas';p.bars[52].high=19;
 const preview=await p.ask('preview saved zone plan');
 assert.match(preview.text,/nas 1h.*supply 12 to 19.*supply for returns and demand for visits/);
 assert.equal(p.layers.length,0);assert.ok((await p.ask('approve drawing')).ok);
 await p.ask('forget saved zone plan');assert.equal((await p.ask('preview saved zone plan')).ok,false);
 assert.match((await p.ask('zone watch status')).text,/nas 1h.*returns/);
});
test('Conversation resets erase saved settings and edits never intercept unrelated chart questions',async()=>{
 const p=zonePage();await p.ask(combined);await p.ask('save zone plan');
 tasks.clearSetupQuestion(p.env);assert.equal((await p.ask('show saved zone plan')).ok,false);
 assert.notEqual(tasks.planContext('use forty candles',p.env)?.[0]?.kind,'editZonePlan');
});

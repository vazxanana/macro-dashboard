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
import {talk35} from './helpers/talk.mjs';
const poll=p=>tasks.pollZoneWatch(p.env);
const demand={low:7,open:9},supply={high:13,open:11};
function advance(p,changes={}){
 const live=p.bars.at(-1);
 Object.assign(live,changes);
 p.bars.push({open:10,close:10,low:9,high:11,time:live.time+3600});
}
async function alerted(...bars){
 const p=zonePage();await p.ask('watch for setups');
 for(const bar of bars)advance(p,bar);
 poll(p);return p;
}
const compare='compare alerts one and two over three candles';
const start=compare+' and let me know when it is ready';
const request='let me know when it’s ready',status='comparison watch status',result='show the completed comparison';
test('notify once when both horizons close, even after the conversation deadline',async()=>{
 const p=await alerted(demand,supply);
 assert.match((await p.ask(compare)).text,/let me know/);
 assert.match((await p.ask(request)).text,/#1 \(2 more closes\).*#2 \(3 more closes\)/);
 p.env.now=()=>3600000;
 advance(p);assert.equal(poll(p),'');advance(p);assert.equal(poll(p),'');
 assert.match((await p.ask(status)).text,/1 of 2 measured.*#2 \(1 more close\)/);
 Object.assign(p.bars.at(-1),{high:17,close:17});assert.equal(poll(p),'');
 advance(p);assert.match(poll(p),/Comparison ready[\s\S]*2 of 2 measured[\s\S]*#2 supply .*closing break on candle 3/);
 assert.equal(poll(p),'');assert.equal((await p.ask(status)).ok,false);
 assert.match((await p.ask(result)).text,/2 of 2 measured/);
 assert.match((await p.ask('explain the first one')).text,/#2 .*Supply/);
 assert.equal(p.layers.length,0);
});
test('one request freezes the comparison and delivers simultaneous setup alerts',async()=>{
 const p=await alerted(demand,supply);
 assert.ok((await p.ask('compare setup alerts over 2 candles then notify me when it’s ready')).ok);
 advance(p,demand);assert.match(poll(p),/Possible demand/);advance(p,supply);
 const note=poll(p);assert.match(note,/Possible supply[\s\S]*Comparison ready[\s\S]*2 of 2 measured/);
 assert.doesNotMatch(note,/4 of 4/);assert.match((await p.ask('setup watch status')).text,/4 matches/);
});
test('completion does not hijack another chat selection',async()=>{
 const p=await alerted(demand,supply);await p.ask(start);await p.ask('explain alert one');
 advance(p);advance(p);advance(p);assert.match(poll(p),/Comparison ready/);
 assert.match((await p.ask('is it still valid?')).text,/#1 .*Demand/);
});
test('pause, catch up on resume and preserve later-recovered closing breaks',async()=>{
 const p=await alerted(demand,supply);await p.ask(start);await p.ask('pause comparison watch');
 advance(p,{low:4,close:4});advance(p);advance(p);assert.equal(poll(p),'');
 assert.match((await p.ask(status)).text,/Paused/);
 assert.match((await p.ask('resume comparison watch')).text,/Comparison ready[\s\S]*#1 demand .*closing break on candle 2/);
 assert.equal(poll(p),'');
});
test('refuse a silent replacement, allow cancellation independently of setup alerts',async()=>{
 const p=await alerted(demand,supply);await p.ask(start);
 assert.equal((await p.ask('compare setup alerts over ten bars and notify me when it is ready')).ok,false);
 assert.match((await p.ask(status)).text,/over 3/);
 assert.ok((await p.ask('cancel comparison watch')).ok);advance(p);advance(p);advance(p,demand);
 assert.match(poll(p),/Possible demand/);assert.equal((await p.ask(result)).ok,false);
});
test('already-complete requests answer immediately without leaving an active job',async()=>{
 const p=await alerted(demand,supply);advance(p);advance(p);advance(p);
 assert.match((await p.ask(start)).text,/2 of 2 measured/);assert.equal((await p.ask(status)).ok,false);
 assert.equal(poll(p),'');
});
test('preserve active side filter and ignore later alerts on the opposite side',async()=>{
 const p=await alerted(demand,supply);await p.ask('compare setup alerts over two candles');await p.ask('only demand');
 assert.match((await p.ask(request)).text,/#1 \(1 more close/);advance(p,supply);
 assert.match(poll(p),/Comparison ready[\s\S]*1 of 1 measured/);
 assert.doesNotMatch((await p.ask(result)).text,/supply/);
});
test('exclude overlapping windows before waiting for irrelevant candles',async()=>{
 const p=await alerted(demand,supply);await p.ask(compare);await p.ask('exclude overlaps');
 assert.doesNotMatch((await p.ask(request)).text,/#2 \(/);advance(p);advance(p);
 assert.match(poll(p),/Comparison ready[\s\S]*#2 \(overlap\)/);
});
for(const key of ['market','frame','activeChart','layout','replay','ready','instance'])test('suspend away from original '+key,async()=>{
 const p=await alerted(demand,supply);await p.ask(start);
 const old=p.state[key];
 if(key==='instance')p.env.drawingChart=()=>({...p.cx});
 else if(key==='replay')p.cx.replay=()=>true;
 else p.state[key]=key==='ready'?false:2;
 advance(p);advance(p);advance(p);assert.equal(poll(p),'');assert.match((await p.ask(status)).text,/original chart/);
 p.state[key]=old;p.cx.replay=()=>false;p.env.drawingChart=()=>p.cx;
 assert.match(poll(p),/Comparison ready/);
});
for(const change of ['trigger','future','missing','malformed'])test('report unverifiable '+change+' once',async()=>{
 const p=await alerted(demand,supply);await p.ask('stop the setup watch');await p.ask(start);advance(p);poll(p);
 if(change==='trigger')p.bars[59].low--;
 if(change==='future')p.bars[61].high++;
 if(change==='missing')p.bars.splice(0,20);
 if(change==='malformed')p.bars[61].open=NaN;
 advance(p);advance(p);
 assert.match(poll(p),/Comparison watch stopped/);assert.equal(poll(p),'');
 assert.equal((await p.ask(result)).ok,false);
});
test('manual completion and reset clear outstanding comparison state',async()=>{
 const p=await alerted(demand,supply);await p.ask(start);advance(p);advance(p);advance(p);
 assert.match((await p.ask(status)).text,/Comparison ready/);assert.equal(poll(p),'');
 await p.ask('compare setup alerts over 10 candles and tell me when it is ready');
 tasks.clearSetupQuestion(p.env);assert.equal((await p.ask(status)).ok,false);assert.equal((await p.ask(result)).ok,false);
});
test('wait follow-ups expire and cannot be replayed against another review',async()=>{
 const p=await alerted(demand,supply);await p.ask(compare);
 const steps=tasks.planContext(request,p.env);await p.ask(compare);assert.equal((await tasks.run(steps,p.env)).ok,false);
 p.env.now=()=>31000;assert.equal((await p.ask(request)).ok,false);
 assert.equal((await p.ask(status)).ok,false);
});
test('Talk routes a delayed comparison through the chart conversation',async t=>{
 const p=await alerted(demand,supply);const a=await talk35(false,{receipt:p.ask});t.after(()=>a.live.dispose());
 assert.match(await a.voice(compare),/0 of 2/);
 assert.match(await a.voice('Tell me when it is ready'),/let you know/);
 advance(p);advance(p);advance(p);assert.match(poll(p),/Comparison ready/);
 assert.match(await a.voice(result),/2 of 2/);
});
test('revision between the review and starting the wait prevents registration',async()=>{
 const p=await alerted(demand,supply);advance(p);await p.ask(compare);p.bars[61].high++;
 assert.match((await p.ask(request)).text,/changed after alert/);
 assert.equal((await p.ask(status)).ok,false);
});
test('missing next candle stops a wait rather than counting a later close',async()=>{
 const p=await alerted(demand,supply);await p.ask('stop the setup watch');await p.ask(start);
 advance(p);advance(p);advance(p);advance(p);p.bars.splice(61,1);
 assert.match(poll(p),/stopped.*changed after alert/);assert.equal(poll(p),'');
});
const extra=n=>'also compare alerts one and two over '+n+' candles and let me know when it is ready';
const watches='list comparison watches',reports='show completed comparisons';
test('parallel requests guard against ambiguity and invalid numbers even with a single watch',async()=>{
 const p=await alerted(demand,supply);await p.ask(start);
 assert.match((await p.ask(extra(2))).text,/Watch #2/);
 assert.match((await p.ask('cancel comparison watch')).text,/Which comparison/);
 assert.match((await p.ask(watches)).text,/#1 .*3 candles[\s\S]*#2 .*2 candles/);
 assert.ok((await p.ask('cancel comparison watch #1')).ok);
 for(const id of ['zero','0','99','three or two'])assert.equal((await p.ask('cancel comparison watch '+id)).ok,false);
 assert.match((await p.ask('check comparison watch two')).text,/Watch #2.*over 2/);
 assert.ok((await p.ask('cancel comparison watch')).ok);
 assert.equal((await p.ask(watches)).ok,false);
});
test('paused jobs and reverse order duplicates keep their original numbers',async()=>{
 const p=await alerted(demand,supply);await p.ask(start);await p.ask(extra(2));
 assert.match((await p.ask('pause comparison watch two')).text,/Paused.*#2/);
 assert.match((await p.ask(extra(2).replace('one and two','two and one'))).text,/#2 .*already covers.*paused/);
 advance(p);advance(p);advance(p);
 const notice=poll(p);assert.match(notice,/ready .*Watch #1/);assert.doesNotMatch(notice,/Watch #2/);
 assert.match((await p.ask('resume comparison watch number two')).text,/ready .*Watch #2/);
 assert.match((await p.ask(reports)).text,/#2 [^\n]+\nWatch #1/);
 assert.match((await p.ask(result)).text,/over 2/);
 assert.match((await p.ask('open completed comparison one')).text,/over 3/);
 assert.equal((await p.ask('open completed comparison 0')).ok,false);
});
test('simultaneous completion via pinned followup, independent context and saved results',async()=>{
 const p=await alerted(demand,supply);await p.ask(start);await p.ask(compare);await p.ask('only supply');
 assert.match((await p.ask('queue this comparison')).text,/Watch #2/);
 await p.ask('explain alert one');advance(p);advance(p);advance(p);
 assert.equal(poll(p).match(/Comparison ready/g).length,2);assert.equal(poll(p),'');
 assert.match((await p.ask('is it still valid')).text,/#1 .*Demand/);
 assert.match((await p.ask('open completed comparison two')).text,/1 of 1/);
 assert.match((await p.ask('open completed comparison one')).text,/2 of 2/);
 tasks.clearSetupQuestion(p.env);assert.equal((await p.ask(reports)).ok,false);
});
test('a changed trigger stops only the affected side',async()=>{
 const p=await alerted(demand,supply);await p.ask('stop the setup watch');await p.ask(start);
 await p.ask(compare);await p.ask('only supply');await p.ask('queue this comparison');
 p.bars[10].high++;advance(p);advance(p);advance(p);
 assert.match(poll(p),/stopped.*Watch #1[\s\S]*ready.*Watch #2/);
});
test('queue cap, rolling report history, and stable numbering',async()=>{
 const p=await alerted(demand,supply);
 for(let i=2;i<=6;i++)assert.ok((await p.ask(extra(i))).ok);
 assert.match((await p.ask(extra(7))).text,/Five comparisons/);
 for(let i=1;i<=6;i++){advance(p);poll(p);}
 for(let i=7;i<=10;i++){assert.ok((await p.ask(extra(i))).ok);advance(p);poll(p);}
 const history=(await p.ask(reports)).text;
 assert.equal(history.split('\n').length,8);assert.match(history,/^Watch #9/);
 assert.equal((await p.ask('open completed comparison one')).ok,false);
 assert.match((await p.ask('open completed comparison two')).text,/over 3/);
});
test('Talk addresses parallel watches by spoken number',async t=>{
 const p=await alerted(demand,supply);await p.ask(start);
 const a=await talk35(false,{receipt:p.ask});t.after(()=>a.live.dispose());
 assert.match(await a.voice(extra('two')),/let you know/);
 assert.match(await a.voice('pause comparison watch two'),/Paused/);
 advance(p);advance(p);advance(p);poll(p);
 assert.match(await a.voice('open completed comparison one'),/2 of 2/);
});
const diff='compare reports one and two';
async function finishedReports(){
 const p=await alerted(demand,supply);await p.ask('stop the setup watch');
 await p.ask(extra(2));await p.ask(extra(4));
 advance(p);advance(p,{low:4,close:4});poll(p);
 advance(p,supply);advance(p);poll(p);return p;
}
test('saved horizons match by alert and order by window even after chart moves',async()=>{
 const p=await finishedReports();p.bars.length=0;
 const r=await p.ask('compare completed comparisons two and one');
 assert.match(r.text,/report #1 → report #2[\s\S]*From 2 to 4 candles, 1 of 2/);
 assert.match(r.text,/#1 demand .*first closing break on candle 3.*back .*after a break/);
 assert.match(r.text,/#2 supply .*first retest on candle 3/);
 assert.equal((await p.ask('compare the last two completed comparisons')).text,r.text);
});
test('drill into saved changes, switch groups and explain an ordinal',async()=>{
 const p=await finishedReports();await p.ask('open completed comparison two');
 assert.match((await p.ask('compare it with report one')).text,/matched alerts/);
 assert.match((await p.ask('which ones broke?')).text,/^#1 demand/);
 assert.match((await p.ask('which ones recovered?')).text,/^#1 demand/);
 assert.match((await p.ask('show new retests')).text,/^#2 supply/);
 assert.match((await p.ask('explain the first one')).text,/#2 .*Supply/);
});
test('reject ambiguous, missing, stale and replayed report comparisons',async()=>{
 const p=await finishedReports();
 assert.equal((await p.ask('compare reports one and one')).ok,false);
 assert.equal((await p.ask('compare reports one and nine')).ok,false);
 await p.ask('open completed comparison one');
 const steps=tasks.planContext('compare that against report two',p.env);
 await p.ask('open completed comparison two');
 assert.equal((await tasks.run(steps,p.env)).ok,false);
 await p.ask(diff);p.env.now=()=>31000;
 assert.equal((await p.ask('show recoveries')).ok,false);
 tasks.clearSetupQuestion(p.env);assert.equal((await p.ask(diff)).ok,false);
});
test('skip revised prefixes and preserve unaffected observations',async()=>{
 const p=await alerted(demand,supply);await p.ask('stop the setup watch');
 await p.ask(extra(2));advance(p);advance(p);poll(p);
 p.bars[62].high++;await p.ask(extra(4));advance(p);advance(p);poll(p);
 const r=await p.ask(diff);
 assert.match(r.text,/0 of 1 matched/);assert.match(r.text,/history differs: #2/);
 assert.doesNotMatch(r.text,/#2 supply/);
});
test('side filters restrict matched evidence and disclose missing samples',async()=>{
 const p=await alerted(demand,supply);await p.ask(start);
 await p.ask('compare setup alerts over two candles');await p.ask('only supply');
 await p.ask('queue this comparison');advance(p);advance(p);advance(p);poll(p);
 const r=await p.ask(diff);
 assert.match(r.text,/0 of 1 matched/);assert.match(r.text,/only one report: #1/);
 assert.doesNotMatch(r.text,/#1 demand/);
});
test('Talk gives a short summary of saved reports',async t=>{
 const p=await finishedReports();const a=await talk35(false,{receipt:p.ask});t.after(()=>a.live.dispose());
 assert.match(await a.voice('what changed between reports one and two'),/1 of 2 matched/);
 assert.match(await a.voice('which ones recovered'),/demand/i);
});
test('different source charts and identical horizons are refused',async()=>{
 const p=await alerted(demand,supply);await p.ask(start);
 await p.ask('only demand');await p.ask('queue this comparison');
 advance(p);advance(p);advance(p);poll(p);
 assert.match((await p.ask(diff)).text,/different candle windows/);
 await p.ask('stop the setup watch');p.state.market='nas';
 await p.ask('watch for setups');advance(p,demand);poll(p);
 assert.ok((await p.ask('compare setup alerts over two candles and notify me when it is ready')).ok);
 advance(p);advance(p);poll(p);
 assert.match((await p.ask('compare reports one and three')).text,/same chart/);
});
test('no fabricated trend when the reports share no measured alerts',async()=>{
 const p=await alerted(demand,supply);await p.ask(compare);await p.ask('only demand');await p.ask(request);
 await p.ask('compare setup alerts over two candles');await p.ask('only supply');await p.ask('queue this comparison');
 advance(p);advance(p);advance(p);poll(p);
 const r=await p.ask(diff);assert.equal(r.ok,false);assert.match(r.text,/No comparable alerts/);
});
test('a break already visible at the first horizon is not counted again',async()=>{
 const p=await alerted(demand,supply);await p.ask(extra(2));await p.ask(extra(4));
 advance(p,{low:4,close:4});advance(p);poll(p);advance(p);advance(p);poll(p);
 const r=await p.ask(diff);assert.match(r.text,/0 of 2 matched/);
 assert.match((await p.ask('show recoveries')).text,/#1 demand/);
 assert.match((await p.ask('show new breaks')).text,/No matched/);
});
test('natural report questions filter by outcome and side',async()=>{
 const p=await finishedReports();
 assert.match((await p.ask('Compare the last two reports.')).text,/1 of 2 matched/);
 for(const [q,id] of [['Which zones broke?',1],['which alerts recovered?',1],['Which zones held?',2],['Which ones were retested?',2],['only demand',1],['just supply zones',2]]){
  const r=await p.ask(q);assert.ok(r.text.startsWith('#'+id+' '),q+' '+r.text);assert.doesNotMatch(r.text,/\n/);
 }
 assert.match((await p.ask('show all matches')).text,/#1 demand[\s\S]+#2 supply/);
});
test('preview and draw the selected broken zone as a finite historical box with a break marker',async()=>{
 const p=await finishedReports();await p.ask(diff);await p.ask('which zones broke?');
 const r=await p.ask('Show me those on the chart.');
 assert.match(r.text,/Historical zones over 4 candles .*#1 demand .*broken/);
 assert.doesNotMatch(r.text,/#2 supply/);assert.equal(p.layers.length,0);
 const applied=await p.ask('approve drawing');assert.ok(applied.ok,applied.text);
 p.paint();assert.deepEqual(p.ops.filter(a=>a[0]==='rect'),[['rect',59,92,4,3]]);
 assert.ok(p.ops.some(a=>a[0]==='moveTo'&&a[1]===58));
 assert.ok(p.ops.some(a=>a[0]==='fillText'&&a[1]==='#1 demand history'));
 assert.ok((await p.ask('undo Saturn drawing')).ok);assert.equal(p.layers.length,0);
});
test('multiple report zones are grouped for approval and removal',async()=>{
 const p=await finishedReports();await p.ask(diff);
 const r=await p.ask('mark them');assert.match(r.text,/#1 demand .*#2 supply/);
 await p.ask('approve drawing');assert.equal(p.layers.length,1);p.paint();
 assert.equal(p.ops.filter(a=>a[0]==='rect').length,2);
 assert.match((await p.ask('list drawings')).text,/Historical setup zones/i);
 await p.ask('undo Saturn drawing');assert.equal(p.layers.length,0);
});
for(const reason of ['trigger','window','chart','reset','expired','selection'])test('historical preview rechecks '+reason,async()=>{
 const p=await finishedReports();await p.ask(diff);
 assert.match((await p.ask('draw recovered zones')).text,/approve drawing/);
 if(reason==='trigger')p.bars[59].high++;
 if(reason==='window')p.bars[63].high++;
 if(reason==='chart')p.state.frame='5m';
 if(reason==='reset')tasks.clearSetupQuestion(p.env);
 if(reason==='expired')p.env.now=()=>32000;
 if(reason==='selection')await p.ask('which zones held');
 assert.equal((await p.ask('approve drawing')).ok,false);assert.equal(p.layers.length,0);
});
test('empty filter clears the previous selection and prevents accidental drawing',async()=>{
 const p=await finishedReports();await p.ask(diff);await p.ask('draw recovered zones');
 await p.ask('which zones held');await p.ask('show new retests');
 assert.match((await p.ask('mark them')).text,/#2 supply/);
 const a=await alerted(demand,supply);await a.ask(extra(2));await a.ask(extra(4));
 advance(a);advance(a);advance(a);advance(a);poll(a);await a.ask(diff);
 await a.ask('mark them');await a.ask('which zones broke');
 assert.match((await a.ask('mark those')).text,/No matched/);
 assert.equal((await a.ask('approve drawing')).ok,false);assert.equal(a.layers.length,0);
});
test('Talk can select historical zones and request a preview without committing it',async t=>{
 const p=await finishedReports();const a=await talk35(false,{receipt:p.ask});t.after(()=>a.live.dispose());
 assert.match(await a.voice('compare the last two reports'),/1 of 2 matched/);
 assert.match(await a.voice('which zones broke'),/demand/i);
 assert.match(await a.voice('show me those on the chart'),/Historical zones/i);
 assert.equal(p.layers.length,0);
});
test('a new comparison supersedes a historical preview and stale drawing requests',async()=>{
 const p=await finishedReports();await p.ask(diff);
 const old=tasks.planContext('mark them',p.env);
 await p.ask('mark them');await p.ask(diff);
 assert.equal((await tasks.run(old,p.env)).ok,false);
 assert.equal((await p.ask('approve drawing')).ok,false);
 assert.equal(p.layers.length,0);
});
async function drawnReports(selection){
 const p=await finishedReports();await p.ask(diff);
 if(selection)await p.ask(selection);
 await p.ask('mark them');const r=await p.ask('approve drawing');assert.ok(r.ok,r.text);
 return p;
}
const later='what happened next?';
test('approval retains comparison scope, follows each individual endpoint and ignores live breaks',async()=>{
 const p=await drawnReports();Object.assign(p.bars.at(-1),{high:17,close:17});
 const r=await p.ask(later);
 assert.match(r.text,/0 of 1 measured/);assert.match(r.text,/#1 demand .*1 later close,/);
 assert.match(r.text,/#2 supply .*No later completed/);assert.equal(p.layers.length,1);
 advance(p);assert.match((await p.ask('check them now')).text,/#2 supply .*break on candle 1 at 17/);
});
test('after drawing a subgroup, a later check stays in scope',async()=>{
 const p=await drawnReports('which zones held');advance(p,{low:4,close:4});
 const r=await p.ask('what happened since the report');
 assert.doesNotMatch(r.text,/#1 demand/);assert.match(r.text,/#2 supply/);
 assert.match((await p.ask('which zones are still holding')).text,/#2 supply/);
});
test('track breaks, re-entry, repeated breaks and touches without losing the original selection',async()=>{
 const p=await drawnReports();advance(p,{high:16,close:16});advance(p,supply);advance(p,{high:17,close:17});
 const r=await p.ask(later);
 assert.match(r.text,/1 of 2 measured.*1 had a recovery/);
 assert.match(r.text,/break on candle 1 at 16, recovery on candle 2 at 10, break on candle 3 at 17/);
 for(const q of ['which ones broke later','which zones recovered since then','which alerts are still broken','which ones were touched again']){
  const a=await p.ask(q);assert.match(a.text,/#2 supply/);assert.doesNotMatch(a.text,/#1 demand/);
 }
 assert.match((await p.ask('what happened since then')).text,/#1 demand/);
 assert.match((await p.ask('which zones are still holding')).text,/No matching alerts/);
 assert.match((await p.ask('show later recoveries')).text,/#2 supply/);
 assert.match((await p.ask('explain the first one')).text,/#2 .*Supply/);
});
test('a group without further closes is pending rather than a successful hold',async()=>{
 const p=await drawnReports('only supply');assert.match((await p.ask(later)).text,/Waiting for the first close/);
 assert.match((await p.ask('which ones are still holding')).text,/No matching alerts/);
});
for(const reason of ['revision','removed','wrong panel','replay','expired','malformed'])test('later checks reject '+reason,async()=>{
 const p=await drawnReports('only supply');advance(p);await p.ask(later);
 if(reason==='revision')p.bars.at(-2).high++;
 if(reason==='removed'){advance(p);p.bars.splice(-2,1);}
 if(reason==='wrong panel')p.state.activeChart=2;
 if(reason==='replay')p.cx.replay=()=>true;
 if(reason==='expired')p.env.now=()=>31000;
 if(reason==='malformed'){advance(p);p.bars.at(-2).high=1;}
 assert.equal((await p.ask(later)).ok,false);
});
test('individual history failure does not contaminate a valid later outcome',async()=>{
 const p=await drawnReports();p.bars[10].high++;advance(p,{high:18,close:18});
 const r=await p.ask(later);assert.match(r.text,/1 of 1 measured.*Cannot verify #1/);
 assert.match(r.text,/#2 supply .*break/);
});
test('Talk can ask for a later outcome after a chart drawing',async t=>{
 const p=await drawnReports();advance(p,{high:16,close:16});
 const a=await talk35(false,{receipt:p.ask});t.after(()=>a.live.dispose());
 assert.match(await a.voice('what happened next'),/1 of 2 measured/);
 assert.match(await a.voice('which ones broke later'),/Matching alerts.*2/);
});
test('short follow-ups use the current window until the user returns to the saved comparison',async()=>{
 const p=await drawnReports();advance(p,{high:17,close:17});advance(p);
 await p.ask(later);
 assert.match((await p.ask('which zones broke')).text,/#2 supply .*break on candle 1/);
 assert.match((await p.ask('which ones recovered')).text,/#2 supply .*recovery on candle 2/);
 assert.match((await p.ask('back to the saved comparison')).text,/#1 demand[\s\S]*#2 supply/);
 assert.match((await p.ask('which zones broke')).text,/#1 demand .*first closing break/);
});
const saveReview='save this zone review',listReviews='list zone reviews',resumeReview='resume zone review one';
const trip='which ones broke and recovered?';
test('resume the last visible drawn selection after unrelated chat and expiry without changing drawings',async()=>{
 const p=await drawnReports('only supply');await p.ask('list my drawings');p.env.now=()=>999999;
 advance(p,{high:17,close:17});advance(p);
 const r=await p.ask('resume drawn zones');assert.match(r.text,/#2 supply .*break on candle 1/);
 assert.doesNotMatch(r.text,/#1 demand/);assert.equal(p.layers.length,1);
 assert.match((await p.ask(trip)).text,/First recovery took 1 candle after the break/);
 await p.ask('undo Saturn drawing');assert.equal((await p.ask('check drawn zones')).ok,false);
});
test('resumable review survives chat timeout, keeps its filter and distinguishes saved and current evidence',async()=>{
 const p=await finishedReports();await p.ask(diff);await p.ask('only supply');
 assert.match((await p.ask(saveReview)).text,/Review #1 .*alerts 2 saved/);
 assert.match((await p.ask(saveReview)).text,/already saved/);
 await p.ask('only demand');assert.match((await p.ask('bookmark this selection')).text,/Review #2/);
 p.env.now=()=>100000;advance(p,{high:16,close:16});
 assert.match((await p.ask(listReviews)).text,/Review #2 .*\nReview #1/);
 assert.match((await p.ask('open zone review one')).text,/saved comparison[\s\S]*#2 supply/);
 assert.match((await p.ask(resumeReview)).text,/#2 supply .*break on candle 1/);
 const r=await p.ask('resume my last zone review');assert.match(r.text,/#1 demand/);assert.doesNotMatch(r.text,/#2 supply/);
 assert.equal(p.layers.length,0);
});
test('bookmark deletion is numbered and independent of drawings and completed reports',async()=>{
 const p=await drawnReports();await p.ask(saveReview);
 for(const cmd of ['forget zone review','delete zone review zero','resume zone review 9'])assert.equal((await p.ask(cmd)).ok,false);
 assert.match((await p.ask('forget zone review one')).text,/Forgot review #1/);
 assert.equal((await p.ask(resumeReview)).ok,false);assert.ok((await p.ask('resume drawn zones')).ok);
 assert.ok((await p.ask(diff)).ok);assert.match((await p.ask(saveReview)).text,/Review #2/);
 tasks.clearSetupQuestion(p.env);
 assert.equal((await p.ask(listReviews)).ok,false);assert.equal((await p.ask('resume drawn zones')).ok,false);
});
test('refuse stale bookmarks, empty results and replayed save commands',async()=>{
 const p=await finishedReports();await p.ask(diff);
 const steps=tasks.planContext(saveReview,p.env);await p.ask('only supply');
 assert.equal((await tasks.run(steps,p.env)).ok,false);
 await p.ask('which ones broke later');assert.equal((await p.ask(saveReview)).ok,false);
 await p.ask(diff);p.env.now=()=>31000;assert.equal((await p.ask(saveReview)).ok,false);
});
test('resume verifies intervening candles and the chart before reporting later results',async()=>{
 const p=await finishedReports();await p.ask(diff);await p.ask('only supply');await p.ask(saveReview);
 p.state.frame='5m';assert.equal((await p.ask(resumeReview)).ok,false);
 assert.ok((await p.ask('open zone review one')).ok);p.state.frame='1h';
 advance(p);assert.ok((await p.ask(resumeReview)).ok);
 p.bars.at(-2).high++;assert.match((await p.ask(resumeReview)).text,/Cannot verify #2/);
});
test('match later break recovery sequences, rebreaks and current location',async()=>{
 const p=await drawnReports();advance(p,{high:16,close:16});
 assert.match((await p.ask('which zones broke but never recovered')).text,/#2 supply/);
 assert.match((await p.ask(trip)).text,/No matching/);
 advance(p,{high:17,close:17});advance(p,{close:13,high:13});
 assert.match((await p.ask('which zones broke then recovered')).text,/First recovery took 2 candles/);
 assert.match((await p.ask('which alerts broke and closed back inside')).text,/#2 supply/);
 assert.match((await p.ask('which zones broke and are still recovered')).text,/#2 supply/);
 advance(p,{high:16,close:16});
 for(const q of [trip,'which zones recovered then broke again','which zones broke twice','which zones broke more than once'])
  assert.match((await p.ask(q)).text,/#2 supply/,q);
 assert.match((await p.ask('which zones broke and are still recovered')).text,/No matching/);
 assert.match((await p.ask('which zones broke but never recovered')).text,/No matching/);
});
test('a recovery before a break cannot satisfy break then recovery',async()=>{
 const p=await alerted(demand,supply);await p.ask(extra(2));await p.ask(extra(4));
 advance(p);advance(p);advance(p);advance(p,{high:16,close:16});poll(p);
 await p.ask(diff);await p.ask('only supply');advance(p);advance(p,{high:16,close:16});
 assert.match((await p.ask(trip)).text,/No matching/);
 assert.match((await p.ask('which zones recovered then broke')).text,/#2 supply/);
});
test('Talk resumes a saved review by spoken number and selects ordered outcomes',async t=>{
 const p=await drawnReports();await p.ask(saveReview);p.env.now=()=>99999;
 advance(p,{high:17,close:17});advance(p);
 const a=await talk35(false,{receipt:p.ask});t.after(()=>a.live.dispose());
 assert.match(await a.voice(resumeReview),/1 of 2 measured/);
 assert.match(await a.voice('which ones broke and recovered'),/Matching alerts.*2/);
});
test('bounded reviews survive re-comparisons, deletion frees room without reusing numbers',async()=>{
 const p=await alerted(demand,supply);
 for(let i=2;i<=6;i++)await p.ask(extra(i));
 for(let i=0;i<6;i++){advance(p);poll(p);}
 for(const [a,b] of [[1,2],[1,3],[1,4],[1,5],[2,3],[2,4],[2,5],[3,4]]){
  assert.ok((await p.ask('compare reports '+a+' and '+b)).ok);
  assert.match((await p.ask(saveReview)).text,/saved for this conversation/);
 }
 await p.ask('compare reports two and one');assert.match((await p.ask(saveReview)).text,/already saved/);
 await p.ask('compare reports three and five');assert.match((await p.ask(saveReview)).text,/Eight reviews/);
 await p.ask('forget zone review four');await p.ask('compare reports three and five');
 assert.match((await p.ask(saveReview)).text,/Review #9/);
 assert.equal((await p.ask(listReviews)).text.split('\n').length,8);
});
test('reopening a review retains verification of closes added through follow-ups',async()=>{
 const p=await finishedReports();await p.ask(diff);await p.ask('only supply');await p.ask(saveReview);
 await p.ask('open zone review one');advance(p);await p.ask(later);advance(p);await p.ask(later);
 p.bars.at(-2).high++;assert.equal((await p.ask(resumeReview)).ok,false);
});
test('spoken watch progress uses the longest remaining window and tracks chart availability',async()=>{
 const p=await alerted(demand,supply);await p.ask(start);
 const lead=async q=>{const r=await p.ask(q);return tasks.dueSpeechLead(r,r.text)};
 assert.match(await lead('check comparison watch one'),/3 more candles/);
 advance(p);advance(p);assert.match(await lead('check comparison watch one'),/1 more candle to close/);
 await p.ask('pause comparison watch');assert.match(await lead('check comparison watch one'),/Paused.*Watch 1/);
 p.state.frame='5m';assert.match(await lead('resume comparison watch'),/original .* chart outside replay/);
 p.state.frame='1h';advance(p);
 assert.match(await lead('check comparison watch one'),/ready for watch 1.*2 of 2 measured/);
});
test('saved review speech identifies the review, alert count and horizon without listing every price',async()=>{
 const p=await finishedReports();await p.ask(diff);await p.ask(saveReview);
 const r=await p.ask('open zone review one');
 assert.equal(tasks.dueSpeechLead(r,r.text),'Saved review 1 covers 2 alerts over 4 candles.');
 assert.equal(tasks.dueSpeechLead(r,r.text+' changed'),null);
});

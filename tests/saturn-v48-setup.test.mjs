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
const start='show a trade oppurtunity';
for(const [name,bar,question,pattern] of [
 ['miss',{},'why no setup?',/low 9 missed.*high 11 missed/],
 ['demand',{low:7,open:9},'why demand?',/previous close 11.*low 7 touched.*bullish/],
 ['supply',{high:13,open:11},'what about supply?',/high 13 touched.*bearish/],
 ['deep low',{low:4},'why not demand?',/low 4 went through/],
 ['deep high',{high:16},'why not supply?',/high 16 went through/],
 ['floor',{low:4,close:4},'explain that setup',/Invalidated by a close at 4 below 5/],
 ['ceiling',{high:16,close:16},'explain the setup',/Invalidated by a close at 16 above 15/],
 ['inside',{low:7,close:8},'what’s missing for demand?',/close 8 needed to be above 8/],
 ['upper',{high:13,close:12},'what is missing for supply?',/close 12 needed to be below 12/],
 ['flat',{low:5},'why?',/needed a bullish body/],
 ['flat supply',{high:15},'why not?',/needed a bearish body/],
 ['candle',{},'which candle did you check?',/open 10, high 11, low 9, close 10.*Previous close 11.*excluded/]
])test(name,async()=>{
 const p=zonePage();Object.assign(p.bars[58],bar);await p.ask(start);
 const r=await p.ask(question);assert.match(r.text,pattern);assert.equal(p.layers.length,0);
});
test('preview survives questions and forming bar ticks',async()=>{
 const p=zonePage();Object.assign(p.bars[58],{low:7,open:9});await p.ask(start);
 p.bars[59].high=77;assert.match((await p.ask('why?')).text,/low 7 touched/);
 assert.ok((await p.ask('mark that setup')).ok);
 assert.match((await p.ask('explain that setup')).text,/low 7 touched/);
 assert.equal(p.layers.length,0);assert.ok((await p.ask('approve drawing')).ok);assert.equal(p.layers.length,1);
});
test('no setup has no approval, fresh review reads changed data',async()=>{
 const p=zonePage();await p.ask(start);assert.equal((await p.ask('mark that setup')).ok,false);
 Object.assign(p.bars[58],{high:13,open:11});assert.match((await p.ask('check that setup again')).text,/Possible supply/);
});
for(const [key,change] of Object.entries({
 market:p=>p.state.market='new',frame:p=>p.state.frame='5m',pane:p=>p.state.activeChart++,layout:p=>p.state.layout++,
 replay:p=>p.cx.replay=()=>true,ready:p=>p.state.ready=false,tz:p=>p.cx.TZ++,instance:p=>p.env.drawingChart=()=>({...p.cx}),
 rollback:p=>p.env.now=()=>999,expiry:p=>p.env.now=()=>31000,history:p=>p.bars[13].open++,next:p=>p.bars.push({...p.bars[59],time:2000000000})
}))test('discard on '+key,async()=>{
 const p=zonePage();await p.ask(start);change(p);
 assert.match((await p.ask('explain that setup')).text,/fresh review/);
 assert.match((await p.ask('explain that setup')).text,/recent setup review/);
});
test('topic changes and compound orders',async()=>{
 const p=zonePage();await p.ask(start);tasks.planContext('tell me a joke',p.env);
 assert.equal((await p.ask('explain that setup')).ok,false);
 assert.equal(tasks.chartDrawingIntent('explain that setup and buy'),null);
});
const poll=p=>tasks.pollZoneWatch(p.env);
const demandBar={low:7,open:9},supplyBar={high:13,open:11};
function advance(p,changes={}){
 const live=p.bars.at(-1);
 Object.assign(live,changes);
 p.bars.push({open:10,close:10,low:9,high:11,time:live.time+3600});
}
test('rolling setup watch ignores live ticks and emits each matching close once',async()=>{
 const p=zonePage();Object.assign(p.bars[58],demandBar);
 assert.match((await p.ask('watch for a trade setup')).text,/every match/);
 Object.assign(p.bars[59],supplyBar);assert.equal(poll(p),'');
 advance(p);assert.match(poll(p),/Supply 12 to 15.*high 13 touched/);assert.equal(poll(p),'');
 advance(p,demandBar);assert.match(poll(p),/Demand 5 to 8/);
 assert.match((await p.ask('setup watch status')).text,/2 new candles checked, 2 matches/);
 assert.equal(p.layers.length,0);assert.equal((await p.ask('approve drawing')).ok,false);
});
for(const side of ['supply','demand'])test('conversation remembers '+side+' for a one-time watch',async()=>{
 const p=zonePage();await p.ask(start);await p.ask('why not '+side+'?');
 assert.match((await p.ask('let me know when it happens')).text,new RegExp('next match only for '+side));
 const [hit,miss]=side==='supply'?[supplyBar,demandBar]:[demandBar,supplyBar];
 advance(p,miss);assert.equal(poll(p),'');advance(p,hit);
 assert.match(poll(p),/one-time watch finished/);advance(p,hit);assert.equal(poll(p),'');
 assert.equal((await p.ask('setup watch status')).ok,false);
});
test('one-time watch takes first chronological hit during catch-up',async()=>{
 const p=zonePage();await p.ask('alert me when you see the next setup');
 advance(p,demandBar);advance(p,supplyBar);const alert=poll(p);
 assert.match(alert,/Demand 5/);assert.doesNotMatch(alert,/Supply 12/);assert.equal(poll(p),'');
});
test('resume skips paused bars and rejects a second resume',async()=>{
 const p=zonePage();await p.ask('watch for setups');await p.ask('pause my setup watch');
 advance(p,demandBar);assert.equal(poll(p),'');assert.match((await p.ask('setup watch status')).text,/Paused/);
 assert.ok((await p.ask('resume the setup watch')).ok);assert.equal(poll(p),'');
 advance(p,supplyBar);assert.equal((await p.ask('resume the setup watch')).ok,false);
 assert.match(poll(p),/Supply 12/);assert.ok((await p.ask('stop the setup watch')).ok);
 advance(p,demandBar);assert.equal(poll(p),'');
});
test('switching panes defers checks and blocks replacement',async()=>{
 const p=zonePage();await p.ask('watch for a setup');p.state.activeChart=2;
 advance(p,demandBar);assert.equal(poll(p),'');assert.match((await p.ask('setup watch status')).text,/Waiting/);
 assert.equal((await p.ask('watch for supply setups')).ok,false);
 advance(p,supplyBar);p.state.activeChart=1;assert.match(poll(p),/Demand 5.*\n.*Supply 12/);
});
for(const [label,change] of Object.entries({
 revision:p=>p.bars[22].low--,timestamp:p=>p.bars[59].time++,malformed:p=>p.bars.at(-1).open=NaN,
 lost:p=>p.bars.splice(58,1),short:p=>p.bars.splice(0,15)
}))test('watch stops on '+label,async()=>{
 const p=zonePage();await p.ask('monitor trade setups');advance(p,demandBar);change(p);
 assert.match(poll(p),/Setup watch stopped/);assert.equal(poll(p),'');
});
test('fixed length feed can roll by one',async()=>{
 const p=zonePage();p.bars.splice(0,9);await p.ask('watch for demand retests');advance(p,demandBar);p.bars.shift();
 assert.match(poll(p),/Demand 5/);
});
test('bounded catch-up summary preserves full count',async()=>{
 const p=zonePage();await p.ask('watch for a setup');
 for(let i=0;i<6;i++)advance(p,demandBar);
 assert.match(poll(p),/latest 4 of 6/);assert.match((await p.ask('setup watch status')).text,/6 matches/);
});
test('review cannot start a watch after a chart change',async()=>{
 const p=zonePage();await p.ask(start);p.state.frame='5m';assert.equal((await p.ask('watch for that')).ok,false);
 advance(p,supplyBar);assert.equal(poll(p),'');
});
test('watch is isolated and cleared with the conversation',async()=>{
 const p=zonePage(),other=zonePage();await p.ask('watch for setups');advance(other,demandBar);assert.equal(poll(other),'');
 tasks.clearSetupQuestion(p.env);advance(p,supplyBar);assert.equal(poll(p),'');
});
test('setup watch preserves unrelated pending drawing and rejects compound action',async()=>{
 const p=zonePage();await p.ask('mark demand');await p.ask('watch for setups');advance(p,demandBar);poll(p);
 assert.equal(p.layers.length,0);assert.equal(tasks.chartDrawingIntent('watch for setups and buy'),null);
 assert.match((await p.ask('approve drawing')).text,/changed|preview/i);
});
test('a one-time watch matches the positive review side after a candle question',async()=>{
 const p=zonePage();Object.assign(p.bars[58],supplyBar);await p.ask(start);await p.ask('which candle did you use?');
 assert.match((await p.ask('watch for it')).text,/next match only for supply/);
 advance(p,demandBar);assert.equal(poll(p),'');advance(p,supplyBar);assert.match(poll(p),/Possible supply retest/);
});
test('reject stale conversational watches',async()=>{
 const p=zonePage();await p.ask(start);p.env.now=()=>31000;assert.match((await p.ask('watch for it')).text,/expired/);
});
test('reject short feeds and replay',async()=>{
 assert.equal((await drawingPage().ask('watch for setups')).ok,false);
 const p=zonePage();p.cx.replay=()=>true;assert.equal((await p.ask('watch for setups')).ok,false);
});
test('watch and preview coexist before next close',async()=>{
 const p=zonePage();await p.ask('mark demand');await p.ask('watch for setups');poll(p);
 assert.ok((await p.ask('approve drawing')).ok);assert.equal(p.layers.length,1);
 advance(p,demandBar);assert.match(poll(p),/Possible demand retest/);
});
async function alerted(...bars){
 const p=zonePage();await p.ask('watch for setups');
 for(const bar of bars)advance(p,bar);
 p.message=poll(p);return p;
}
test('alert ids and side filters survive watch cancellation',async()=>{
 const p=await alerted(demandBar,supplyBar,demandBar);
 assert.match(p.message,/#1 .*Demand.*\n#2 .*Supply.*\n#3 .*Demand/);
 await p.ask('stop my setup watch');
 assert.match((await p.ask('list setup alerts')).text,/#3 .*\n.*#2 .*\n.*#1 /);
 assert.match((await p.ask('show supply setup alerts')).text,/1 retained.*\n.*#2 /);
 assert.match((await p.ask('why did the last demand setup alert fire?')).text,/#3 .*low 7 touched/);
 assert.match((await p.ask('explain setup alert number 1')).text,/#1 .*bullish/);
 assert.equal((await p.ask('explain supply setup alert #1')).ok,false);
 assert.equal(p.layers.length,0);
});
test('one-time alert can still be inspected',async()=>{
 const p=zonePage();await p.ask('watch for the next setup');advance(p,supplyBar);poll(p);
 assert.match((await p.ask('explain that setup alert')).text,/#1 .*high 13 touched/);
 assert.match((await p.ask('check the latest setup alert')).text,/0 completed candles/);
});
test('alert drawing pins the chosen event through new alerts and questions',async()=>{
 const p=await alerted(demandBar,supplyBar);
 const r=await p.ask('mark setup alert 1');assert.match(r.text,/#1 .*demand 5 to 8.*approve drawing/);
 assert.equal(p.layers.length,0);advance(p,supplyBar);poll(p);
 assert.match((await p.ask('explain the latest setup alert')).text,/#3 .*Supply/);
 const done=await p.ask('approve drawing');assert.match(done.text,/Added.*#1 .*demand 5 to 8/);assert.equal(p.layers.length,1);
 await p.ask('undo Saturn drawing');assert.equal(p.layers.length,0);
});
for(const [side,bar,broken] of [['demand',demandBar,{low:4,close:4}],['supply',supplyBar,{high:16,close:16}]]){
 test(side+' closing break remains invalid after recovery',async()=>{
  const p=await alerted(bar);advance(p,bar);advance(p,broken);advance(p);
  assert.match((await p.ask('what happened since setup alert 1?')).text,/3 completed candles.*1 touched.*Invalidated/);
  assert.match((await p.ask('draw that setup alert')).text,/Invalidated/);
  assert.equal((await p.ask('approve drawing')).ok,false);assert.equal(p.layers.length,0);
 });
 test(side+' live breach is provisional and blocks approval',async()=>{
  const p=await alerted(bar);assert.ok((await p.ask('preview setup alert #1')).ok);
  Object.assign(p.bars.at(-1),broken);assert.match((await p.ask('approve drawing')).text,/still open/);
  assert.equal(p.layers.length,0);p.bars.at(-1).close=10;
  assert.match((await p.ask('check setup alert 1')).text,/No closing break/);
 });
}
for(const [key,change] of Object.entries({
 pane:p=>p.state.activeChart++, replay:p=>p.cx.replay=()=>true, revision:p=>p.bars[21].low--,
 missing:p=>p.bars.splice(0,15),reset:p=>tasks.clearSetupQuestion(p.env),expiry:p=>p.env.now=()=>31000
}))test('alert approval revalidates '+key,async()=>{
 const p=await alerted(demandBar);assert.ok((await p.ask('mark the latest setup alert')).ok);
 change(p);assert.equal((await p.ask('approve drawing')).ok,false);assert.equal(p.layers.length,0);
});
test('past evidence is readable across charts but current checks require the original',async()=>{
 const p=await alerted(demandBar);p.state.market='other';
 assert.match((await p.ask('explain setup alert 1')).text,/xau 1h.*at alert time/);
 assert.equal((await p.ask('check setup alert 1')).ok,false);
 assert.equal((await p.ask('mark setup alert 1')).ok,false);
 tasks.clearSetupQuestion(p.env);assert.equal((await p.ask('show setup alerts')).ok,false);
});
test('bounded alert records retain stable ids and isolate conversations',async()=>{
 const p=await alerted(...Array(36).fill(demandBar));
 assert.match((await p.ask('show recent setup alerts')).text,/32 retained.*\n.*#36 /);
 assert.equal((await p.ask('explain setup alert 4')).ok,false);
 assert.match((await p.ask('explain setup alert 5')).text,/#5 /);
 assert.equal((await zonePage().ask('explain setup alert 5')).ok,false);
 assert.equal(tasks.chartDrawingIntent('mark setup alert 1 and approve drawing'),null);
});
test('explicit selection survives newer alerts, navigation and preview questions',async()=>{
 const p=await alerted(demandBar,supplyBar);await p.ask('explain setup alert 1');
 assert.equal((await p.ask('previous one')).ok,false);
 assert.match((await p.ask('next one')).text,/#2 .*Supply/);
 assert.match((await p.ask('previous alert')).text,/#1 .*Demand/);
 advance(p,supplyBar);poll(p);
 assert.match((await p.ask('is it still valid?')).text,/#1 .*2 completed candles/);
 assert.match((await p.ask('mark it')).text,/#1 .*demand/);
 assert.match((await p.ask('why did it fire?')).text,/#1 .*bullish/);
 assert.match((await p.ask('approve drawing')).text,/Added.*#1 /);
});
test('short alert replies expire and unrelated turns clear topic',async()=>{
 const p=await alerted(demandBar,supplyBar);await p.ask('explain setup alert 1');
 p.env.now=()=>31000;assert.match((await p.ask('mark it')).text,/expired/);
 tasks.planContext('tell me a story',p.env);assert.equal(tasks.planContext('is it still valid?',p.env)?.[0]?.kind==='setupAlert',false);
});
import {talk35} from './helpers/talk.mjs';
for(const [q,id,action] of [
 ['Why did alert 1 fire?',1,'explain'],['Why did alert one go off?',1,'explain'],
 ['What triggered alert number twenty-one?',21,'explain'],['Why did I get alert #2?',2,'explain'],
 ['Saturn, could you please explain set up alert twenty three?',23,'explain'],
 ['Is alert one hundred and five still valid?',105,'since'],['What happened after alert two?',2,'since'],
 ['Can you check alert number three please?',3,'since'],['Why did the latest setup alert trigger?',undefined,'explain']
])test('spoken alert request '+q,()=>{
 const step=tasks.plan(q)?.[0];assert.equal(step?.kind,'setupAlert');assert.equal(step.id,id);assert.equal(step.action,action);
});
test('spoken alert numbers do not swallow unnumbered zone requests or ambiguous commands',()=>{
 for(const q of ['why did you alert me','why did I get that alert','show supply alerts'])assert.equal(tasks.chartDrawingIntent(q)?.kind,'zoneAlert');
 for(const q of ['mark alert','draw alert zero','mark alert two and buy','mark alert one or two','mark setup alert one hundred hundred','mark alert 1 then approve drawing','mark alert too','explain alert twenty zero'])assert.equal(tasks.chartDrawingIntent(q),null,q);
});
test('frozen newest-first list references survive new alerts and keep side filter',async()=>{
 const p=await alerted(demandBar,supplyBar,demandBar);await p.ask('show me my demand setup alerts');
 advance(p,demandBar);poll(p);
 assert.match((await p.ask('the first one')).text,/#3 .*Demand/);
 assert.match((await p.ask('next one')).text,/#1 .*Demand/);
 assert.match((await p.ask('previous one')).text,/#3 .*Demand/);
 assert.match((await p.ask('check the second one')).text,/#1 .*completed candles/);
 assert.equal((await p.ask('mark the third one')).ok,false);
 assert.equal(p.layers.length,0);
});
test('alert correction requests evidence, never approval',async()=>{
 const p=await alerted(demandBar,supplyBar);await p.ask('explain alert one');
 assert.match((await p.ask('No, I meant two')).text,/#2 .*Supply/);
 assert.match((await p.ask('could you mark it?')).text,/#2 .*approve drawing/);
 assert.equal(p.layers.length,0);
});
test('short speech stays attached to the original receipt',async()=>{
 const p=await alerted(demandBar,supplyBar);
 for(const [q,pattern] of [['show setup alerts',/2 setup alerts.*number 2/],['why did alert one fire?',/touched demand.*above 8 at 10/],['explain alert two',/touched supply.*below 12 at 10/],['is it still valid?',/No closing break/],[start,/No confirmed retest|Possible/]]){
  const r=await p.ask(q),lead=tasks.dueSpeechLead(r,r.text);
  assert.match(lead,pattern);assert.doesNotMatch(lead,/chart time|•|#/);
  assert.equal(tasks.dueSpeechLead(r,r.text+'!'),null);assert.equal(tasks.dueSpeechLead({...r},r.text),null);
 }
});
test('live transcript path resolves alert number, correction and drawing preview',async t=>{
 const p=await alerted(demandBar,supplyBar);
 const a=await talk35(false,{receipt:p.ask});
 t.after(()=>a.live.dispose());
 assert.match(await a.voice('Why did alert one fire?'),/touched demand/);
 assert.match(await a.voice('No, I meant two.'),/touched supply/);
 assert.match(await a.voice('Is it still valid?'),/No closing break/);
 assert.match(await a.voice('Mark it.'),/supply zone.*approval command/);
 assert.equal(p.layers.length,0);
});
test('spoken correction cancels a stale alert drawing before approval',async()=>{
 for(const target of ['two','eleven','too']){
  const p=await alerted(demandBar,supplyBar);await p.ask('mark alert one');
  await p.ask('no, I meant '+target);
  assert.equal((await p.ask('approve drawing')).ok,false);
  assert.equal(p.layers.length,0);
 }
});
async function spokenSetups(t,options={}){
 const p=zonePage();await p.ask('watch for setups');
 const a=await talk35(false,{speechChart:()=>p.state,receipt:p.ask,...options});
 t.after(()=>a.live.dispose());
 const tick=ms=>{const fn=a.scheduled.get(ms);a.scheduled.delete(ms);fn?.();};
 const fire=(...bars)=>{for(const bar of bars)advance(p,bar);return tasks.pollZoneWatch(p.env,a.live.distanceNotice,a.live.setupNotice);};
 const command=async q=>{const response=await a.voice(q);tick(260);a.spoken.length=0;return response};
 const enable=()=>command('Speak my setup alerts.');
 return {p,a,tick,fire,command,enable};
}
test('spoken setup alerts default off, with text and history intact',async t=>{
 const {a,fire,tick,command}=await spokenSetups(t);assert.match(fire(demandBar),/Possible demand/);
 tick(450);assert.deepEqual(a.spoken,[]);assert.match(await command('Setup alert voice status'),/chat only/);
 assert.match(await command('Why did alert one fire?'),/touched demand/);
});
test('spoken catch-up announces only the latest match and resolves why',async t=>{
 const {a,fire,tick,enable,command}=await spokenSetups(t);
 assert.match(await enable(),/during this call/);
 assert.match(fire(demandBar,supplyBar),/#1 .*Demand.*\n#2 .*Supply/);fire();
 tick(450);tick(260);tick(450);
 assert.equal(a.spoken.length,1);assert.match(a.spoken[0],/two setup alerts.*number two.*supply retest.*ten/);
 assert.match(await command('Why did that fire?'),/Alert two.*supply/);
 assert.match(await command('Is it still valid?'),/No closing break/);
});
test('side control narrows voice independently of chat and distance alerts',async t=>{
 const {a,fire,tick,command,enable}=await spokenSetups(t);await enable();
 assert.match(await command('Mute supply setup alerts'),/speak demand/);
 assert.match(await command('Are you speaking setup alerts?'),/on for demand/);
 assert.match(fire(supplyBar),/Possible supply/);tick(450);assert.deepEqual(a.spoken,[]);
 fire(demandBar);await command('Silence distance alerts.');tick(450);
 assert.match(a.spoken[0],/demand retest/);tick(260);
 await command('Stop speaking setup alerts');assert.match(fire(demandBar),/Possible demand/);
 tick(450);assert.deepEqual(a.spoken,[]);
});
test('distance queue survives setup voice cancellation',async t=>{
 const {a,fire,tick,command,enable}=await spokenSetups(t);await enable();await command('Speak distance alerts');
 a.live.distanceNotice([{market:'xau',frame:'1h',side:'demand',close:10}]);fire(supplyBar);
 await command('Mute setup alerts');tick(450);tick(260);tick(450);
 assert.equal(a.spoken.length,1);assert.match(a.spoken[0],/distance alert/);
});
test('newest setup replaces older waiting messages without interrupting audio input',async t=>{
 const {a,fire,tick,enable}=await spokenSetups(t);await enable();fire(demandBar);a.feed(.09,1200);tick(450);
 assert.deepEqual(a.spoken,[]);fire(supplyBar);tick(450);assert.deepEqual(a.spoken,[]);
});
test('setup alert waits through transcription and keeps the requested reply available for replay',async t=>{
 const {a,fire,tick,enable,command}=await spokenSetups(t);await enable();
 a.speak();fire(demandBar);tick(450);assert.deepEqual(a.spoken,[]);
 a.requests.at(-1).finish('Setup watch status');await a.flush();tick(450);
 assert.doesNotMatch(a.spoken.join(' '),/Possible demand retest/);
 tick(260);tick(450);assert.match(a.spoken.at(-1),/Possible demand retest/);tick(260);
 assert.match(await command('Repeat that.'),/Watching/);
});
for(const condition of ['panel','reset','mute','hidden','replay','revision','expired','rollback','live breach','close breach','end'])test('suppress stale setup speech on '+condition,async t=>{
 let doc;
 const {p,a,fire,tick,enable}=await spokenSetups(t,{setup:w=>doc=w.document});await enable();fire(demandBar);
 if(condition==='panel')p.state.activeChart++;
 if(condition==='reset')tasks.clearSetupQuestion(p.env);
 if(condition==='mute'){a.mute();a.mute();}
 if(condition==='hidden')doc.hidden=true;
 if(condition==='replay')p.cx.replay=()=>true;
 if(condition==='revision')p.bars[23].low--;
 if(condition==='expired')p.env.now=()=>31000;
 if(condition==='rollback')p.env.now=()=>999;
 if(condition==='live breach')Object.assign(p.bars.at(-1),{low:4,close:4});
 if(condition==='close breach')advance(p,{low:4,close:4});
 if(condition==='end')a.live.end();
 tick(450);assert.deepEqual(a.spoken,[]);assert.equal(a.scheduled.has(450),false);
});
test('voice callback failure leaves the watch and the chat receipt intact',async()=>{
 const p=zonePage();await p.ask('watch for setups');advance(p,demandBar);
 assert.match(tasks.pollZoneWatch(p.env,null,()=>{throw Error('no audio')}),/Possible demand/);
 advance(p,supplyBar);assert.match(poll(p),/#2 .*Supply/);
});
test('call restart resets setup speech without discarding the watch',async t=>{
 const {a,fire,tick,enable}=await spokenSetups(t);await enable();a.live.end();await a.start();
 assert.match(fire(demandBar),/Possible demand/);tick(450);assert.deepEqual(a.spoken,[]);
});
test('speaking a filtered alert and selecting a different record do not interfere',async t=>{
 const {a,p,fire,tick,command}=await spokenSetups(t);
 await command('Announce demand setup alerts');fire(demandBar,supplyBar);
 await p.ask('explain alert two');tick(450);tick(260);
 assert.match(a.spoken[0],/Setup alert one/);
 assert.match(await command('What triggered that alert?'),/Alert one.*demand/);
 assert.match(await command('Read out my setup alerts'),/two setup alerts.*number 2/);
});
test('busy chart defers audio, coalesces notifications and keeps both receipts',async t=>{
 let busy=false;const {a,fire,tick,enable,p}=await spokenSetups(t,{busy:()=>busy});await enable();
 busy=true;fire(demandBar);tick(450);fire(supplyBar);tick(450);assert.deepEqual(a.spoken,[]);
 busy=false;tick(450);tick(260);tick(450);assert.equal(a.spoken.length,1);
 assert.match(a.spoken[0],/Setup alert two.*supply/);assert.match((await p.ask('list setup alerts')).text,/2 retained/);
});
async function compared(){
 const p=await alerted(demandBar,supplyBar,demandBar);
 await p.ask('stop the setup watch');
 advance(p,{low:4,close:4});advance(p,{high:16,close:16});advance(p,{close:11});return p;
}
test('paired setup comparison measures the same forward window, including first break and recovery',async()=>{
 const p=await compared(),r=await p.ask('compare setup alerts one and two over three candles');
 assert.match(r.text,/2 of 2 measured over 3 completed candles/);
 assert.match(r.text,/#1 demand .*close 10 to 4 .*below.*First touch on candle 2.*First closing break on candle 3/);
 assert.match(r.text,/#2 supply .*close 10 to 16 .*above.*First closing break on candle 3/);
 assert.match(tasks.dueSpeechLead(r,r.text),/2 of 2.*supply.*demand/);
 assert.equal(p.layers.length,0);
});
test('summary separates sides, reports median raw change and keeps equal horizons',async()=>{
 const p=await compared(),r=await p.ask('compare supply and demand setup alerts over the next three bars');
 assert.match(r.text,/3 of 3 measured/);
 assert.match(r.text,/demand .*2 of 2.*Median price change -25.00%/);
 assert.match(r.text,/supply .*1 of 1.*Median price change \+60.00%/);
 assert.match((await p.ask('only demand')).text,/2 of 2 measured/);
 assert.match((await p.ask('what about two candles?')).text,/1 of 2 closed beyond/);
 assert.match((await p.ask('both sides')).text,/3 of 3 measured over 2/);
});
test('waiting excludes the active candle and later refresh uses the same alerts',async()=>{
 const p=await alerted(demandBar,supplyBar);Object.assign(p.bars.at(-1),{close:17,high:17});
 const r=await p.ask('compare setup alerts over one candle');
 assert.match(r.text,/1 of 2 measured.*\n.*0 of 1.*\nSkipped #2 \(waiting for 1 more\)/);
 advance(p,{high:13,open:11,close:10});poll(p);
 assert.match((await p.ask('refresh the comparison')).text,/2 of 2 measured/);
 assert.match((await p.ask('compare setup alerts over one candle')).text,/2 of 3 measured/);
});
test('exclude overlapping windows and inspect skipped records',async()=>{
 const p=await compared();await p.ask('compare setup alerts over 1 candle');
 assert.match((await p.ask('exclude overlaps')).text,/2 of 3 measured.*excluded.*\n.*\nSkipped #2 \(overlap\)/);
 assert.match((await p.ask('show skipped alerts')).text,/#2 supply .*overlap/);
 assert.match((await p.ask('include overlapping windows')).text,/3 of 3 measured/);
});
test('review subsets with ordinal drill-down to original candle and protected preview',async()=>{
 const p=await compared();await p.ask('compare setup alerts over 2 candles');
 assert.match((await p.ask('show the breaks')).text,/#3 demand .*First closing break on candle 1/);
 assert.match((await p.ask('show alerts that held')).text,/#2 supply .*No closing break.*\n#1 demand .*No closing break/);
 assert.match((await p.ask('show the retests')).text,/#1 demand .*First touch on candle 2/);
 assert.match((await p.ask('explain the first one')).text,/#1 .*low 7 touched/);
 assert.match((await p.ask('mark it')).text,/Invalidated/);assert.equal(p.layers.length,0);
});
test('default comparison waits for five completed candles',async()=>{
 const p=await alerted(demandBar);const r=await p.ask('compare my setup alerts');
 assert.match(r.text,/0 of 1 measured over 5.*\nSkipped #1 \(waiting for 5 more\)/);
 assert.doesNotMatch(r.text,/Median|0 of 0/);
});
test('revised alert inputs, missing bars and malformed future candles are disclosed separately',async()=>{
 const p=await compared();p.bars[10].low--;p.bars[63].open=NaN;
 const r=await p.ask('compare setup alerts over 3 bars');
 assert.match(r.text,/#1 \(history changed\).*#2 \(invalid candles\).*#3 \(invalid candles\)/);
 p.bars.splice(0,11);assert.match((await p.ask('refresh the comparison')).text,/#1 \(history missing\)/);
});
test('reject inaccessible records, duplicates, out of range windows and mixed actions',async()=>{
 const p=await compared();
 for(const q of ['compare alerts 1 and 1','compare setup alerts 1 and 9','compare setup alerts over 101 candles','compare setup alerts over zero candles']){
  assert.equal((await p.ask(q)).ok,false,q);
 }
 assert.equal(tasks.chartDrawingIntent('compare setup alerts and buy'),null);
 assert.equal(tasks.chartDrawingIntent('compare alerts one and two then approve drawing'),null);
 assert.equal(p.layers.length,0);
});
for(const event of ['market','pane','replay','expired','rollback','chart'])test('comparison follow-up refuses '+event,async()=>{
 const p=await compared();await p.ask('compare setup alerts');
 if(event==='market')p.state.market='other';
 if(event==='pane')p.state.activeChart++;
 if(event==='replay')p.cx.replay=()=>true;
 if(event==='expired')p.env.now=()=>31000;
 if(event==='rollback')p.env.now=()=>999;
 if(event==='chart')p.env.drawingChart=()=>({...p.cx});
 assert.equal((await p.ask('show the examples')).ok,false);
});
test('compare setup alerts via Talk and ask about another horizon',async t=>{
 const p=await compared();const a=await talk35(false,{receipt:p.ask});t.after(()=>a.live.dispose());
 assert.match(await a.voice('Compare alert one with alert two over three candles.'),/2 of 2 measured/);
 assert.match(await a.voice('What about two candles?'),/2 of 2 measured over 2/);
 assert.match(await a.voice('Show the examples.'),/starting with alert two/);
});
test('comparison examples bound the displayed selection to eight without exposing chart handles',async()=>{
 const p=await alerted(...Array(12).fill(demandBar));p.cx.self=p.cx;
 await p.ask('compare demand setup alerts over one candle');
 const steps=tasks.planContext('show the examples',p.env);
 const copy=JSON.parse(JSON.stringify(steps));assert.equal((await tasks.run(copy,p.env)).ok,false);
 const r=await tasks.run(steps,p.env);assert.match(r.text,/latest 8 of 11/);
 assert.match((await p.ask('explain the last one')).text,/#4 /);
});
test('repeated historical review uses only the requested candles even after a later closing break',async()=>{
 const p=await compared();const r=await p.ask('compare alert one versus alert two over one bar');
 assert.match(r.text,/#1 demand .*No closing break/);
 assert.match((await p.ask('try three bars')).text,/#1 demand .*First closing break on candle 3/);
});

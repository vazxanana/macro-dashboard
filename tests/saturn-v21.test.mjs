import {test} from 'node:test';
import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
const T=createRequire(import.meta.url)('../assets/pet-tasks.js');
async function series21(body,expected){
 const calls=[],env={now:()=>new Date(2026,0,5,12).getTime(),load:()=>({}),alerts:()=>[],onDesk:()=>true,snap:()=>JSON.stringify(calls),desk:s=>{calls.push(s);return 'OK'}};
 const run=q=>T.run(T.plan(q),env);
 const preview=await run('preview replay series for silver 1h on '+body);
 assert.deepEqual(calls,[]);assert.equal(preview.ok,!!expected,preview.text);
 assert.equal((await run('apply chart setup')).ok,false);assert.deepEqual(calls,[]);
 if(!expected)return;
 for(const date of expected){
  const r=await run('apply next replay');assert.ok(r.ok,r.text);
  const s=calls.at(-1);assert.equal(s.date,date);assert.equal(s.market,'xag');assert.equal(s.frame,'1h');
 }
 assert.equal(calls.filter(s=>s.do==='replay'&&s.off).length,expected.length-1);
}
test('Monthly weekday boundaries roll weekends inward',async()=>{
 await series21('first weekday from 2025-11 for 3 months',['2025-11-03','2025-12-01','2026-01-01']);
 await series21('last weekday from 2025-10 for 3 months',['2025-10-31','2025-11-28','2025-12-31']);
});
test('Month ends use exact calendar dates including leap day',async()=>{
 await series21('month end from 2024-01 for 3 months',['2024-01-31','2024-02-29','2024-03-31']);
 await series21('month end from 2025-13 for 2 months');
});
test('Quarter ends cross calendar years and reject future tails',async()=>{
 await series21('quarter ends from 2024 q4 for 3 quarters',['2024-12-31','2025-03-31','2025-06-30']);
 await series21('quarter ends from 2025 q4 for 2 quarters');
});
test('Anchored monthly dates recover original day after February',async()=>{
 await series21('3 monthly dates from 2025-01-30',['2025-01-30','2025-02-28','2025-03-30']);
 await series21('2 monthly dates from 2025-02-29');
});
test('Weekday spacing spans weekends without dropping the anchor',async()=>{
 await series21('4 dates every 2 weekdays from 2025-12-26',['2025-12-26','2025-12-30','2026-01-01','2026-01-05']);
 await series21('3 dates every 0 weekdays from 2025-12-01');
});
test('Centered event replay includes the event between weekday offsets',async()=>{
 await series21('2026-01-03 and 1 weekday either side',['2026-01-02','2026-01-03','2026-01-05']);
 await series21('2026-01-05 and 1 weekday either side');
});
async function scoped21(rules,expected,order='by date',charts='gold 15m vs silver 1h'){
 const calls=[],env={now:()=>new Date(2026,0,5,12).getTime(),load:()=>({}),alerts:()=>[],onDesk:()=>true,snap:()=>JSON.stringify(calls),desk:s=>{calls.push(s);return 'OK'}};
 const run=q=>T.run(T.plan(q),env);
 const p=await run('preview replay series for '+charts+' on 2 weekly dates from 2025-12-01 '+order+' using '+rules);
 assert.equal(p.ok,!!expected,p.text);assert.deepEqual(calls,[]);
 if(!expected){assert.equal((await run('apply next replay')).ok,false);assert.deepEqual(calls,[]);return;}
 for(let i=0;i<4;i++){const r=await run('apply next replay');assert.ok(r.ok,r.text);}
 assert.deepEqual(calls.filter(x=>x.do==='ind').map(s=>s.list.map(x=>x.t+x.n).join('/')),expected);
}
test('Replay chart and date intersection follows both orderings',async()=>{
 const rule='EMA 20 for chart 1 on date 2 plus ATR 9 for remaining replays';
 await scoped21(rule,['atr9','atr9','ema20','atr9']);await scoped21(rule,['atr9','ema20','atr9','atr9'],'by chart');
});
test('Replay exclusions retain common studies and reject absent exceptions',async()=>{
 await scoped21('RSI 14 for all plus EMA 20 for all except chart 2',['rsi14/ema20','rsi14','rsi14/ema20','rsi14']);
 await scoped21('EMA 20 for all except chart 3');
});
test('Replay ranges respect inclusive limits',async()=>{
 await scoped21('EMA 20 for replays 2 through 3 plus ATR 9 for remaining replays',['atr9','ema20','ema20','atr9']);
 await scoped21('EMA 20 for replays 3 through 2 plus ATR 9 for remaining replays');
});
test('Alternating replay studies follow execution order',async()=>{
 await scoped21('EMA 20 for odd replays plus ATR 9 for even replays',['ema20','atr9','ema20','atr9'],'by chart');
});
test('Named replay markets keep their indicators when order changes',async()=>{
 await scoped21('EMA 20 for market gold plus ATR 9 for market silver',['atr9','atr9','ema20','ema20'],'by chart','silver 1h vs gold 15m');
 await scoped21('EMA 20 for market gold and buy silver plus ATR 9 for remaining replays');
});
test('Interval targeting distinguishes two charts for the same instrument',async()=>{
 await scoped21('EMA 20 for interval 1h plus RSI 14 for interval 15m',['rsi14','ema20','rsi14','ema20'],'by date','gold 15m vs gold 1h');
});
async function gated21(body='gold 15m vs silver 1h on 2025-12-05 and 2025-12-06 using EMA 20 for chart 1 plus RSI 14 for chart 2'){
 const calls=[],env={now:()=>new Date(2026,0,5,12).getTime(),load:()=>({}),alerts:()=>[],onDesk:()=>true,snap:()=>JSON.stringify(calls),desk:s=>{calls.push(s);return 'OK'}};
 const run=q=>T.run(T.plan(q),env);
 const p=await run('preview replay series for '+body);assert.ok(p.ok,p.text);
 const check=async(condition,ok=true)=>{
 const n=calls.length,r=await run('apply next replay'+(condition?' if '+condition:''));assert.equal(r.ok,ok,r.text);assert.equal(calls.length>n,ok);};
 return {calls,run,check};
}
test('Weekday gate checks before exiting the prior replay',async()=>{
 const f=await gated21();await f.check('weekday');await f.check('weekday');await f.check('weekday',false);await f.check('dated 2025-12-06');
});
test('Exact chart gate requires instrument and interval',async()=>{
 const f=await gated21();for(const t of ['gold','silver 15m','gold 1h','gold 15m and buy gold'])await f.check('chart is '+t,false);await f.check('chart is gold 15m');
});
test('Exact study set gate matches every queued addition regardless of order',async()=>{
 const f=await gated21('gold 1h on 2025-12-01 and 2025-12-03 using EMA 20 and RSI 14');await f.check('studies are EMA 20',false);await f.check('studies are EMA 20 and RSI 9',false);await f.check('studies are RSI 14 and EMA 20');
});
test('Later date gate requires prior start and strict increase',async()=>{
 const f=await gated21();await f.check('later date',false);await f.check();await f.check('later date',false);await f.check();await f.check('later date');
});
test('Same date different market excludes date changes and interval-only switches',async()=>{
 const f=await gated21();await f.check();await f.check('same date different market');await f.check('same date different market',false);
 const g=await gated21('gold 1h vs gold 4h on 2025-12-01');await g.check();await g.check('same date different market',false);
});
test('Compare studies with most recent matching chart across interleaved starts',async()=>{
 const f=await gated21();await f.check();await f.check('studies match last on this chart',false);await f.check();await f.check('studies match last on this chart');
 const g=await gated21('gold 1h on 2025-12-01 and 2025-12-02 using EMA 20 for date 1 plus EMA 50 for date 2');await g.check();await g.check('studies match last on this chart',false);
});
async function audit21(mode,pattern,body){
 const f=await gated21(body);await f.check();const n=f.calls.length;
 const r=await f.run(mode);assert.ok(r.ok,r.text);assert.match(r.text,pattern);assert.equal(f.calls.length,n);await f.check();
}
test('Replay chronology compares the same chart across intervening markets',()=>audit21('audit replay chronology',/Gold 15m.*Pending 2.*2 calendar days backward/,'gold 15m vs silver 1h on 2025-12-05 and 2025-12-03'));
test('Replay study spans use requested bars and interval, not elapsed session time',()=>audit21('audit replay study spans',/EMA 20.*300 nominal minutes[\s\S]+RSI 14.*840 nominal minutes/i));
test('Replay switches separate interval changes from market changes',()=>audit21('audit replay chart switches',/Market changes 0.*interval changes 3/,'gold 15m vs gold 1h on 2025-12-05 and 2025-12-03'));
test('Replay study coverage groups starts by indicator and period',()=>audit21('audit replay study coverage',/EMA 20.*2 of 4 starts.*Started 1, Pending 2/i));
test('Replay studies compare instruments on the same date across grouped charts',()=>audit21('compare replay studies by date',/2025-12-05.*Gold.*Silver.*Added.*RSI 14.*Omitted.*EMA 20/i,'gold 15m vs silver 1h on 2025-12-05 and 2025-12-06 by chart using EMA 20 for chart 1 plus RSI 14 for chart 2'));

async function edit21(body,edit,expected=true){
 const calls=[],env={now:()=>new Date(2026,0,5,12).getTime(),load:()=>({}),alerts:()=>[],onDesk:()=>true,snap:()=>JSON.stringify(calls),desk:s=>{calls.push(s);return 'OK'}};
 const run=q=>T.run(T.plan(q),env);
 const p=await run('preview replay series for '+body);assert.ok(p.ok,p.text);
 const r=await run('edit chart setup: '+edit);assert.equal(r.ok,expected,r.text);assert.deepEqual(calls,[]);
 const review=await run('show replay progress');assert.ok(review.ok,review.text);
 return {run,calls,text:review.text};
}
test('Anchor first replay and move irregular gaps together, rejecting future tails',async()=>{
 const body='gold 1h on 2025-11-01 and 2025-11-04 and 2025-11-12 using RSI 14';
 const f=await edit21(body,'anchor first replay to 2025-12-01');assert.match(f.text,/2025-12-12/);await f.run('apply next replay');assert.equal(f.calls.at(-2).date,'2025-12-01');assert.equal(f.calls.at(-1).list[0].n,14);
 const g=await edit21(body,'anchor first replay to 2026-01-01',false);assert.match(g.text,/2025-11-01/);
});
test('Pick nearest starts strictly around an event',async()=>{
 const f=await edit21('gold 1h on 2025-12-01 and 2025-12-03 and 2025-12-05 and 2025-12-09','keep replay neighbors around 2025-12-05');
 assert.doesNotMatch(f.text,/2025-12-01|2025-12-05/);assert.match(f.text,/2025-12-09/);await f.run('apply next replay');assert.equal(f.calls.at(-1).date,'2025-12-03');
});
test('Group replay dates by reference weekday without assuming a trading day',async()=>{
 const f=await edit21('gold 1h on 2025-12-01 and 2025-12-03 and 2025-12-08','keep replays on weekday of 2025-12-15');assert.doesNotMatch(f.text,/2025-12-03/);await f.run('apply next replay');assert.equal(f.calls.at(-1).date,'2025-12-01');
});
test('Thin each chart to the last recorded date in calendar buckets',async()=>{
 const body='gold 1h on 2025-12-29 and 2025-12-31 and 2026-01-02 and 2026-01-05';
 for(const [unit,first] of [['week','2026-01-02'],['month','2025-12-31']]){
 const f=await edit21(body,'keep last replay per chart per '+unit);await f.run('apply next replay');assert.equal(f.calls.at(-1).date,first);assert.match(f.text,/2026-01-05/);}
});
test('Copy each date-specific study assignment from a reference chart',async()=>{
 const b='gold 15m vs silver 1h on 2025-12-01 and 2025-12-02 by chart using EMA 20 for replay 1 plus ATR 9 for replay 2 plus RSI 14 for remaining replays';
 const f=await edit21(b,'match replay studies by date to chart 1');
 for(let i=0;i<4;i++)assert.ok((await f.run('apply next replay')).ok);
 assert.deepEqual(f.calls.filter(s=>s.do==='ind').map(s=>s.list[0].n),[20,9,20,9]);
});
async function warnings21(body,pattern){
 const calls=[],env={now:()=>new Date(2026,0,5,12).getTime(),load:()=>({}),alerts:()=>[],onDesk:()=>true,snap:()=>JSON.stringify(calls),desk:s=>{calls.push(s);return 'OK'}};
 const run=q=>T.run(T.plan(q),env);
 const p=await run('preview chart setup: '+body);assert.ok(p.ok,p.text);
 const audit=await run('check chart setup');assert.match(p.text,pattern);
 if(body.startsWith('save layout'))assert.match(audit.text,/saves the same layout/);
 else if(body.startsWith('hide markup'))assert.match(audit.text,/reverses step/);
 else assert.match(audit.text,pattern);
 const guarded=await run('apply chart setup if no warnings');assert.equal(guarded.ok,false);assert.deepEqual(calls,[]);
}
test('Review layout save during historical replay',()=>warnings21('replay gold 1h yesterday then save layout morning',/saves a layout during the replay/));
test('Flag reused layout names without reproducing the name',()=>warnings21('save layout morning then save layout Morning',/reuses the layout name saved at step 1/));
test('Flag double exit before guarded execution',()=>warnings21('exit replay then exit replay',/repeats the preceding replay exit/));
test('Repeated replay date warning spans an intervening exit',()=>warnings21('replay gold 1h yesterday then exit replay then replay gold 1h yesterday',/repeats the chart and replay date/));
test('Cleared mark warning includes level and previous day references',()=>warnings21('mark previous day high and low then mark level 2200 then clear marks',/clears chart marks requested at steps 1, 2/));
test('Immediate markup reversal holds guarded setup',()=>warnings21('hide markup then show markup',/immediately reverses the switch/));
async function repair21(body,edit,ok=true){
 const calls=[],env={now:()=>new Date(2026,0,5,12).getTime(),load:()=>({}),alerts:()=>[],onDesk:()=>true,snap:()=>JSON.stringify(calls),desk:s=>{calls.push(s);return 'OK'}};
 const run=q=>T.run(T.plan(q),env);
 const p=await run('preview chart setup: '+body);assert.ok(p.ok,p.text);
 const r=await run('edit chart setup: '+edit);assert.equal(r.ok,ok,r.text);assert.deepEqual(calls,[]);
 if(ok){const applied=await run('apply chart setup');assert.ok(applied.ok,applied.text);}
 else assert.ok((await run('check chart setup')).ok);
 return calls;
}
test('Stage replay exit before a layout save',async()=>{
 const calls=await repair21('replay gold 1h yesterday then save layout morning','exit replay before saving layouts');
 assert.deepEqual(calls.map(s=>s.off?'exit':s.do),['charts','replay','exit','layout']);
});
test('Drop saves only while the replay is active',async()=>{
 const calls=await repair21('replay gold 1h yesterday then save layout morning then exit replay then save layout evening','omit replay layout saves');
 assert.deepEqual(calls.filter(s=>s.do==='layout').map(s=>s.name),['evening']);
});
test('Keep the earliest pending layout save without breaking later loads',async()=>{
 const calls=await repair21('save layout morning then add RSI 14 then save layout Morning','keep first layout saves');
 assert.deepEqual(calls.map(s=>s.do),['layout','ind']);
 await repair21('save layout morning then save layout morning then load layout morning','keep first layout saves',false);
});
test('Preserve new marks and retain the original clearing step',async()=>{
 const calls=await repair21('clear marks then mark level 2200 then clear marks','preserve new chart marks');
 assert.deepEqual(calls.map(s=>s.do),['unmark','level']);
});

function learning21(days=[1,2,4,6,7,9,10,11,12]){
 const mem=new Map(),store=()=>({getItem:k=>mem.get(k),setItem:(k,v)=>mem.set(k,v),removeItem:k=>mem.delete(k)});
 let time=new Date(2026,11,1,12).getTime();
 const calls=[],b=T.brain('local',store,store,()=>time),ask=q=>b.respond(q);
 const env={now:()=>time,load:()=>({}),alerts:()=>[],onDesk:()=>true,snap:()=>JSON.stringify(calls),desk:s=>{calls.push(s);return 'OK'}};
 ask('learn my habits');
 for(let i=1;i<=12;i++){
  if(days.includes(i))b.observe([{do:'chart',market:'xau',frame:'1h'}]);
  if([1,2,10,11].includes(i))ask('log mistake private lapse');
  time+=86400000;
 }
 const run=q=>T.run(ask(q)?.steps||T.plan(q),env);
 const preview=async(q,n)=>{
  const p=ask(q);assert.ok(p?.steps,p?.text);assert.doesNotMatch(JSON.stringify(p),/private lapse/);
  const r=await T.run(p.steps,env);assert.ok(r.ok,r.text);assert.deepEqual(calls,[]);
  for(let i=0;i<n;i++)assert.ok((await run('apply next replay')).ok);
  assert.doesNotMatch(JSON.stringify(calls),/private lapse/);
  return calls.filter(s=>s.do==='replay'&&!s.off).map(s=>s.date);
 };
 return {ask,run,calls,preview};
}
test('Compare matching logs after visits with and without a prior match',()=>{
 const f=learning21(),r=f.ask('review visit transitions for mistake 1 on gold 1h');assert.ok(r.private);assert.match(r.text,/After a match • 2 of 4\nAfter no matching log • 1 of 4/);assert.doesNotMatch(r.text,/private lapse/);assert.deepEqual(f.calls,[]);
});
test('Weekday frequencies report denominators without private labels',()=>{
 const r=learning21().ask('review weekday frequency for mistake 1 on gold 1h');assert.ok(r.private);assert.match(r.text,/Tuesday • 1 of 1/);assert.match(r.text,/Wednesday • 1 of 2/);assert.doesNotMatch(r.text,/private lapse/);
});
test('Lead up uses previous recorded visits, including skipped calendar dates',async()=>{
 const q='preview lead up for mistake 3 on gold 1h';assert.deepEqual(await learning21().preview(q,4),['2026-12-06','2026-12-07','2026-12-09','2026-12-10']);
});
test('Recurrence contrast deduplicates a common endpoint',async()=>{
 const q='preview recurrence contrast for mistake 1 on gold 1h';assert.deepEqual(await learning21().preview(q,3),['2026-12-10','2026-12-11','2026-12-12']);
});
test('Find a matching return after the longest break in chart records',async()=>{
 const q='preview return after gap for mistake 1 on gold 1h';assert.deepEqual(await learning21([1,2,4,6,10,11,12]).preview(q,2),['2026-12-06','2026-12-10']);assert.equal(learning21().ask(q).steps,undefined);
});

function linked21(){
 const mem=new Map(),store=()=>({getItem:k=>mem.get(k),setItem:(k,v)=>mem.set(k,v),removeItem:k=>mem.delete(k)});
 let now=new Date(2026,11,1,12).getTime();const calls=[],b=T.brain('account',store,store,()=>now);
 const env={now:()=>now,load:()=>({}),alerts:()=>[],onDesk:()=>true,snap:()=>JSON.stringify(calls),desk:s=>{calls.push(s);return 'OK'}};
 const ask=q=>b.respond(q),run=q=>T.run(ask(q)?.steps||T.plan(q),env);
 ask('learn my habits');ask('add goal private objective');ask('link chart for goal 1 to gold 1h');
 for(let i=1;i<=10;i++){
  b.observe([{do:'chart',market:'xau',frame:i===3?'4h':'1h'}]);
  if([1,3,4,6,8,10].includes(i))ask('worked on goal 1');
  if([2,5,7,8].includes(i))ask('log mistake private lapse');
  now+=86400000;
 }
 const play=async(q,n)=>{
  const p=ask(q);assert.ok(p?.steps,p?.text);assert.equal(p.private,true);assert.doesNotMatch(JSON.stringify(p.steps),/private|lapse|objective/);
  assert.ok((await T.run(p.steps,env)).ok);
  for(let i=0;i<n;i++)assert.ok((await run('apply next replay')).ok);
  assert.doesNotMatch(JSON.stringify(calls),/private/);return calls.filter(s=>s.do==='replay'&&!s.off).map(s=>s.days);
 };
 return {ask,run,play,calls};
}
for(const [kind,expected] of [
 ['missing chart dates',/2026-12-03 • progress only/],
 ['progress delays',/2026-12-07 • matching log repeated[\s\S]*2026-12-02 • 2026-12-04 • calendar days 2/],
 ['progress transitions',/After progress recorded • 3 of 4\nAfter no progress record • 1 of 4/]
])test('Private linked report '+kind,()=>{
 const f=linked21(),q='review '+kind+' for goal 1 and mistake 1',r=f.ask(q);assert.ok(r.private);assert.match(r.text,expected);assert.doesNotMatch(r.text,/private|objective|lapse/);assert.deepEqual(f.calls,[]);
 f.ask('exclude gold from chart learning');assert.doesNotMatch(f.ask(q).text,/2026/);
});
for(const [kind,expected] of [
 ['progress neighbors',[10,9,7]],
 ['longest progress delay',[3,1]],
 ['logging change',[4,3]],
 ['next visit contrast',[4,3,2]]
])test('Private linked replay '+kind,async()=>{
 const q='preview '+kind+' for goal 1 and mistake 1';assert.deepEqual(await linked21().play(q,expected.length),expected);
 const f=linked21();assert.ok((await f.run(q)).ok);f.ask('unlink chart for goal 1');assert.equal((await f.run('apply next replay')).ok,false);assert.deepEqual(f.calls,[]);
});
function checkin21(enable=true){
 const mem=new Map(),store=()=>({getItem:k=>mem.get(k),setItem:(k,v)=>mem.set(k,v),removeItem:k=>mem.delete(k)});
 const f={now:new Date(2026,11,1,12).getTime(),calls:[]},b=T.brain('local',store,store,()=>f.now);
 const env={now:()=>f.now,load:()=>({}),alerts:()=>[],onDesk:()=>true,snap:()=>JSON.stringify(f.calls),desk:s=>{f.calls.push(s);return 'OK'}};
 f.ask=q=>b.respond(q);f.run=q=>T.run(f.ask(q)?.steps||T.plan(q),env);
 f.resolve=q=>b.referenceSubject(q);
 f.visit=(frame='1h')=>b.observe([{do:'chart',market:'xau',frame}],{ok:true});
 for(const q of ['learn my habits','add goal private target','link chart for goal 1 to gold 1h','add goal other target','link chart for goal 2 to gold 4h'])f.ask(q);
 f.visit();f.ask('worked on goal 1');f.now+=86400000;
 if(enable)f.ask('enable chart goal check-ins');return f;
}
test('Opt-in goal hint respects quiet modes and progress already logged',()=>{
 assert.equal(checkin21(false).visit(),undefined);
 for(const q of ['worked on goal 1','use planning only recaps','pause learning','exclude gold from chart learning','disable chart goal check-ins']){
 const f=checkin21();f.ask(q);assert.equal(f.visit(),undefined,q);}
 const f=checkin21(),hint=f.visit();assert.match(hint,/review chart check-in/);assert.doesNotMatch(hint,/gold|target|private target|goal 1/i);assert.equal(f.visit(),undefined);
});
test('Check-in reports exact linked goals privately and rechecks progress',()=>{
 const f=checkin21();f.visit();const r=f.ask('review chart check-in');assert.ok(r.private);assert.match(r.text,/Goal 1.*2026-12-01/);assert.doesNotMatch(r.text,/target|Goal 2/);f.ask('worked on goal 1');assert.match(f.ask('review chart check-in').text,/No current/);
});
test('Skip only today and resume next day',()=>{
 const f=checkin21();f.ask('skip chart goal check-ins today');assert.equal(f.visit(),undefined);f.now+=86400000;assert.match(f.visit(),/check-in/);
});
test('Dismiss check-in and invalidate its replay without touching other links',async()=>{
 const f=checkin21();f.visit();assert.ok((await f.run('preview check-in progress for goal 1')).ok);f.ask('dismiss chart check-in');assert.equal((await f.run('apply next replay')).ok,false);assert.deepEqual(f.calls,[]);assert.match(f.visit('4h'),/check-in/);
});
test('Preview only linked historical progress while check-in is active',async()=>{
 const q='preview check-in progress for goal 1',f=checkin21();f.visit();assert.doesNotMatch(JSON.stringify(f.ask(q).steps),/private|target/);
 assert.equal(f.ask('preview check-in progress for goal 2').steps,undefined);
 assert.ok((await f.run(q)).ok);assert.ok((await f.run('apply next replay')).ok);assert.equal(f.calls.at(-1).date,'2026-12-01');
 const g=checkin21();g.visit();await g.run(q);g.now+=120000;assert.equal((await g.run('apply next replay')).ok,false);assert.deepEqual(g.calls,[]);
});
function checkinHistory21(){
 const f=checkin21();f.visit();f.now+=86400000;f.visit();f.visit('4h');f.ask('worked on goal 1');f.now+=5*86400000;f.visit();return f;
}
test('Check-in coverage excludes today and other intervals',()=>{
 const f=checkinHistory21(),r=f.ask('review check-in coverage');assert.ok(r.private);assert.match(r.text,/Goal 1.*2 of 3/);assert.doesNotMatch(r.text,/Goal 2|target/);
});
for(const [kind,expected] of [
 ['contrast',[[6,'1h'],[5,'1h']]],
 ['weekday progress',[[7,'1h']]],
 ['alongside 4h',[[5,'1h'],[5,'4h']]]
])test('Check-in replay '+kind,async()=>{
 const f=checkinHistory21(),q='preview check-in '+kind+' for goal 1';assert.ok((await f.run(q)).ok);assert.deepEqual(f.calls,[]);
 for(const _ of expected)assert.ok((await f.run('apply next replay')).ok);
 assert.deepEqual(f.calls.filter(s=>s.do==='replay'&&!s.off).map(s=>[s.days,s.frame]),expected);
 const g=checkinHistory21();await g.run(q);g.ask('worked on goal 1');assert.equal((await g.run('apply next replay')).ok,false);assert.deepEqual(g.calls,[]);
});
test('Check-in Library lookup uses resolved instrument only and stops at dismissal',async()=>{
 const f=checkinHistory21(),queries=[];
 const reader=T.sourceReader({clock:()=>f.now,storage:()=>({getItem:()=>null}),allowed:()=>true,resolve:f.resolve,paint:()=>{},lookup:async req=>{queries.push(req.prompt);return {references:[]}}});
 const ask=async()=>{assert.ok(reader.handle('check my notes for trend on my chart check-in'));await new Promise(r=>setImmediate(r));};
 await ask();f.ask('dismiss chart check-in');await ask();assert.deepEqual(queries,['gold 1h trend']);
});
async function library21(texts,q='gold risk'){
 const f={calls:0,now:1000,allowed:true,valid:true};
 const reader=T.sourceReader({clock:()=>f.now,storage:()=>({getItem:()=>null}),allowed:()=>f.allowed,paint:data=>f.view=data,
 resolve:subject=>subject==='chart record 1'?(f.valid?'gold risk':null):undefined,
 lookup:async()=>{f.calls++;return {references:texts.map((excerpt,i)=>({file:'Example'+i,excerpt,offset:31}))}}});
 f.control=label=>{const c=f.view?.controls?.find(c=>c.label===label);assert.ok(c,JSON.stringify(f.view)?.slice(0,600));return c.run;};
 f.run=label=>f.control(label)();f.reset=reader.reset;
 assert.ok(reader.handle('check my notes for '+q));await new Promise(r=>setImmediate(r));return f;
}
test('Review differences keeps the original passage beside conflicting wording',async()=>{
 const f=await library21(['Gold risk 1%.','Gold risk example.','Gold risk 2%.']);f.run('Compare differences');assert.deepEqual(f.view.rows.map(r=>r.file),['Example0','Example2']);f.run('All results');assert.equal(f.view.rows.length,3);assert.equal(f.calls,1);
});
test('Step through private passages with original offsets and no repeated lookup',async()=>{
 const f=await library21(['Gold risk 1%.','Gold risk example.','Gold risk 2%.']);f.run('Compare differences');f.run('Read one at a time');const old=f.control('Next passage');old();assert.equal(f.view.rows[0].quoteOffset,32);assert.equal(f.view.rows[0].file,'Example2');f.run('Previous passage');old();assert.equal(f.view.rows[0].file,'Example0');f.run('Return to selection');assert.equal(f.view.rows.length,2);assert.equal(f.calls,1);
});
test('Filter to passages also found in other files',async()=>{
 const f=await library21(['Gold risk low.','Gold risk low.','Gold risk different.']);f.run('Repeated across files');assert.equal(f.view.rows.length,1);assert.equal(f.view.rows[0].also.length,1);
});
test('Filter clipped contexts from manual Library results',async()=>{
 const f=await library21(['Gold risk low. '+'sample '.repeat(250),'Gold risk different.']);f.run('Unclipped excerpts');assert.deepEqual(f.view.rows.map(r=>r.file),['Example1']);
});
test('Filter out partial matches',async()=>{
 const f=await library21(['Gold risk management plan.','Gold risk management.'],'gold risk management plan');f.run('Full matches only');assert.equal(f.view.rows.length,1);
});
test('Stale result controls stop after reset, expiry, revoked access or changed record',async()=>{
 for(const mode of ['reset','expiry','access','changed']){
 const f=await library21(['Gold risk low.','Gold risk different.'],'chart record 1');const run=f.control('Read one at a time');
 if(mode==='reset')f.reset();if(mode==='expiry')f.now+=300000;if(mode==='access')f.allowed=false;if(mode==='changed')f.valid=false;
 run();assert.ok(!f.view?.rows?.length);assert.equal(f.calls,1);}
});
import {readFileSync} from 'node:fs';
import {runInNewContext} from 'node:vm';
function reading21(){
 const src=readFileSync(new URL('../assets/global-companion.js',import.meta.url),'utf8').replace(/\r\n/g,'\n');
 const document={activeElement:null,hidden:false};
 const element=(tag,cls,textContent)=>({tag,textContent,children:[],append(...nodes){this.children.push(...nodes)},replaceChildren(){this.children=[]},focus(){document.activeElement=this},contains(el){return this===el||this.children.some(c=>c.contains?.(el))}});
 const reading=element('section'),input=element('textarea'),ctx={document,element,reading,input,panel:{hidden:false},identityReady:true,disposed:false};
 const paint=runInNewContext('(function '+src.slice(src.indexOf('paint(data){'),src.indexOf('\n });\n localOnly.addEventListener'))+')',ctx);
 ctx.reader={reset(){paint(null)}};
 const row={file:'A',quote:'<b>gold</b>',excerpt:'A <b>gold</b> B',offset:21,quoteOffset:23};
 const show=()=>paint({status:'Results',rows:[row,{...row,quoteOffset:90}]});show();
 const button=text=>reading.children.find(c=>c.textContent===text);
 const articles=()=>reading.children.filter(c=>c.tag==='article');
 const details=()=>articles().map(a=>a.children[2]);
 const key=(key,opts={})=>reading.onkeydown({key,target:document.activeElement,preventDefault(){},stopPropagation(){},...opts});
 return {show,button,articles,details,reading,input,document,key};
}
test('Highlight only verified matching text in context, keeping markup inert',()=>{
 const f=reading21(),[a,b]=f.details().map(d=>d.children[1]);assert.equal(a.children[1].tag,'mark');assert.equal(a.children[1].textContent,'<b>gold</b>');assert.equal(b.textContent,'A <b>gold</b> B');
});
test('Bulk context controls expand and collapse the displayed passages',()=>{
 const f=reading21();f.button('Expand all contexts').onclick();assert.ok(f.details().every(d=>d.open));f.button('Collapse all contexts').onclick();assert.ok(f.details().every(d=>!d.open));
});
test('Escape folds expanded material before dismissal and preserves composition',()=>{
 const f=reading21();f.button('Expand all contexts').onclick();f.key('Escape',{isComposing:true});assert.ok(f.details()[0].open);f.key('Escape');assert.ok(!f.details()[0].open);assert.equal(f.reading.hidden,false);f.key('Escape');assert.ok(f.reading.hidden);
});
test('Page keys move between displayed Library articles',()=>{
 const f=reading21();f.button('Dismiss').focus();f.key('PageDown');assert.equal(f.document.activeElement,f.articles()[0]);f.key('PageDown');assert.equal(f.document.activeElement,f.articles()[1]);f.key('PageUp');assert.equal(f.document.activeElement,f.articles()[0]);
});
test('Filter repaint retains keyboard access and dismissal restores input focus',()=>{
 const f=reading21();assert.equal(f.document.activeElement,null);f.button('Dismiss').focus();f.reading.scrollTop=99;f.show();assert.equal(f.document.activeElement,f.button('Dismiss'));assert.equal(f.reading.scrollTop,0);f.button('Dismiss').onclick();assert.equal(f.document.activeElement,f.input);
});
async function panels21(edit,expected,body='compare gold 15m vs silver 1h vs oil 4h'){
 const calls=[],env={now:()=>1000,load:()=>({}),alerts:()=>[],onDesk:()=>true,snap:()=>JSON.stringify(calls),desk:s=>{calls.push(s);return 'OK'}};
 const run=q=>T.run(T.plan(q),env);
 const p=await run('preview chart setup: '+body);assert.ok(p.ok,p.text);
 const r=await run('edit chart setup: '+edit);assert.equal(r.ok,!!expected,r.text);assert.deepEqual(calls,[]);
 const applied=await run('apply chart setup');assert.equal(applied.ok,!!expected,applied.text);
 if(!expected)return assert.deepEqual(calls,[]);
 assert.deepEqual(calls[0].list.map(x=>x.k+':'+x.tf),expected);
}
test('Move one pending panel without swapping other positions',async()=>{
 await panels21('move panel 1 after panel 3',['xag:1h','wtico:4h','xau:15m']);await panels21('move panel 1 after panel 3',null,'compare gold 15m vs silver 1h vs oil 4h then add RSI 14');
});
test('Add both adjacent intervals around one panel',async()=>{
 await panels21('bracket panel 1 with adjacent intervals',['xau:30m','xau:1h','xau:4h','xag:1h'],'compare gold 1h vs silver 1h');
 await panels21('bracket panel 1 with adjacent intervals',null,'compare gold 1m vs silver 1h');
});
test('Shift an entire grid along supported intervals or reject it together',async()=>{
 await panels21('shift all intervals 1 higher',['xau:30m','xag:4h','wtico:1d']);await panels21('shift all intervals 3 higher');
});
test('Replace mixed panel intervals with one ordered list',async()=>{
 await panels21('assign panel intervals 1h, 15m and 30m respectively',['xau:1h','xag:15m','wtico:30m']);await panels21('assign panel intervals 1h and 15m respectively');
});
test('Insert a specific panel between neighbors without displacing their order',async()=>{
 await panels21('insert panel gold 4h before panel 2',['xau:15m','xau:4h','xag:1h','wtico:4h']);await panels21('insert panel silver 1h after panel 1');
});
test('Reorder and reduce a staged comparison in one operation',async()=>{
 await panels21('keep panels in order 3 and 1',['wtico:4h','xau:15m']);await panels21('keep panels in order 3 and 3');
});
async function studies21(edit,expected,body='EMA 10/20/50 and SMA 20/50 and ATR 14'){
 const calls=[],env={now:()=>1000,load:()=>({}),alerts:()=>[],onDesk:()=>true,snap:()=>JSON.stringify(calls),desk:s=>{calls.push(s);return 'OK'}};
 const run=q=>T.run(T.plan(q),env);
 assert.ok((await run('preview chart setup: add '+body)).ok);
 const r=await run('edit chart setup: '+edit);assert.equal(r.ok,!!expected,r.text);assert.deepEqual(calls,[]);
 const applied=await run('apply chart setup');assert.equal(applied.ok,!!expected,applied.text);
 if(!expected)return assert.deepEqual(calls,[]);
 assert.deepEqual(calls.at(-1).list.map(x=>x.t+x.n),expected);return calls;
}
test('Period range spans indicator families',async()=>{
 await studies21('keep study periods between 14 and 20',['ema20','sma20','atr14']);await studies21('keep study periods between 30 and 40');
});
test('Keep extremes independently including singleton families',()=>studies21('keep study endpoints per family',['ema10','ema50','sma20','sma50','atr14']));
test('Shared periods must be represented across all families',async()=>{
 await studies21('keep periods shared by all families',['ema20','sma20','atr20'],'EMA 10/20 and SMA 20/50 and ATR 20');await studies21('keep periods shared by all families');
});
test('Interleave uneven study groups while preserving their internal order',()=>studies21('interleave study families',['ema10','sma20','atr14','ema20','sma50','ema50']));
test('Group identical periods in order of appearance',()=>studies21('group studies by period',['ema10','ema20','sma20','ema50','sma50','atr14']));
test('Retime targeted studies preserving whole nominal bar spans',async()=>{
 const calls=await studies21('retime studies to 1h',['ema3','ema6','rsi4'],'EMA 12/24 and RSI 16 to Gold 15m');assert.equal(calls[0].list[0].tf,'1h');assert.equal(calls[0].list[0].k,'xau');
 await studies21('retime studies to 1h',null,'EMA 12 and RSI 14 to Gold 15m');await studies21('retime studies to 1h');
});

async function inspect21(values){
 const f={calls:[],time:Date.now()};
 const env={now:()=>f.time,load:()=>({}),alerts:()=>[],onDesk:()=>true,snap:()=>'desk',desk:s=>{f.calls.push(s);return 'OK'}};
 f.run=q=>T.run(T.plan(q),env);
 const r=await f.run('preview chart setup: draw levels at '+values+' on gold 1h');assert.ok(r.ok,r.text);
 return f;
}
for(const [q,expected] of [
 ['show widest pending level gap',/1.05 → 1.15 • 0.1\n1.15 → 1.25 • 0.1/],
 ['find common pending level spacing',/Largest common spacing • 0.05 from 1\./],
 ['count pending gaps in ticks of 0.03',/1.05 → 1.15 • 3 whole ticks • remainder 0.01/],
 ['group pending levels within 0.1',/Group 1 • 1, 1.05\nGroup 2 • 1.15, 1.25/],
 ['check pending level symmetry around 1.15',/1 • missing counterpart 1.3\n1.05 ↔ 1.25\n1.15 • center/],
 ['show pending level neighbors of 1.05',/At reference • 1.05\nNearest below • 1\nNearest above • 1.15/]
])test(q,async()=>{
 const f=await inspect21('1.25, 1.05, 1.15 and 1');const r=await f.run(q);assert.ok(r.ok,r.text);assert.match(r.text,expected);assert.deepEqual(f.calls,[]);
 assert.ok((await f.run('apply chart setup')).ok);assert.deepEqual(f.calls.slice(1).map(s=>s.price),[1.25,1.05,1.15,1]);
});
test('Reject zero tick and preserve the original deadline',async()=>{
 const f=await inspect21('1 and 2');f.time+=119000;assert.equal((await f.run('count pending gaps in ticks of 0')).ok,false);f.time+=1000;assert.equal((await f.run('apply chart setup')).ok,false);assert.deepEqual(f.calls,[]);
});
for(const [command,expected] of [
 ['complete level symmetry around 1.15',[1.25,1.05,1.15,1,1.3]],
 ['keep level pairs around 1.15',[1.25,1.05]],
 ['bisect largest gap',[1,1.05,1.1,1.225,1.35]],
 ['merge levels within 0.1',[1,1.15]],
 ['space levels at least 0.1',[1,1.1,1.2,1.3]],
 ['round levels up to 0.04',[1.28,1.08,1.16,1]]
])test(command,async()=>{
 const f=await inspect21(command==='bisect largest gap'?'1.1, 1, 1.05 and 1.35':'1.25, 1.05, 1.15 and 1');
 const r=await f.run('edit chart setup: '+command);assert.ok(r.ok,r.text);assert.deepEqual(f.calls,[]);
 assert.ok((await f.run('apply chart setup')).ok);assert.deepEqual(f.calls.slice(1).map(s=>s.price),expected);
});
test('Reject ambiguous, nonpositive and colliding level edits before drawing',async()=>{
 for(const cmd of ['bisect largest gap','complete level symmetry around 1','round levels down to 2','space levels at least 0','keep level pairs around 8']){
  const f=await inspect21('1, 2 and 3');
  assert.equal((await f.run('edit chart setup: '+cmd)).ok,false,cmd);assert.deepEqual(f.calls,[]);
 }
});
for(const [reject,accept] of [
 ['count is 4','count is 3'],
 ['minimum gap is at least 0.10000001','minimum gap is at least 0.1'],
 ['aligned to 0.2','aligned to 0.05'],
 ['between 1 and 1.19999999','between 1 and 1.2'],
 ['symmetric around 1','symmetric around 1.1'],
 ['bracketing 1.2','bracketing 1.05']
])test('Conditionally draw manual levels if '+accept,async()=>{
 const f=await inspect21('1.2, 1 and 1.1');
 const bad=await f.run('apply levels if '+reject);assert.equal(bad.ok,false);assert.match(bad.text,/Preview unchanged/);assert.deepEqual(f.calls,[]);
 const good=await f.run('apply levels if '+accept);assert.ok(good.ok,good.text);assert.deepEqual(f.calls.slice(1).map(s=>s.price),[1.2,1,1.1]);
});
test('Level guards cannot apply extra steps or extend approval',async()=>{
 const f=await inspect21('1 and 2');
 assert.ok((await f.run('preview chart setup: draw levels at 1 and 2 on gold 1h then zoom in')).ok);
 assert.equal((await f.run('apply levels if count is 2')).ok,false);assert.deepEqual(f.calls,[]);
 const g=await inspect21('1 and 2');g.time+=119000;
 assert.equal((await g.run('apply levels if aligned to 0')).ok,false);g.time+=1000;
 assert.equal((await g.run('apply levels if count is 2')).ok,false);assert.deepEqual(g.calls,[]);
});

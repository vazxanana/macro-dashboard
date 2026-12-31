import {test} from 'node:test';
import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
const T=createRequire(import.meta.url)('../assets/pet-tasks.js');
async function calendar19(when,expected){
 const calls=[],env={now:()=>new Date(2026,0,5,12).getTime(),load:()=>({}),alerts:()=>[],onDesk:()=>true,snap:()=>JSON.stringify(calls),desk:s=>{calls.push(s);return 'OK'}};
 const run=q=>T.run(T.plan(q),env);
 const p=await run('preview chart setup: replay gold 15m from '+when+' then add RSI 14');
 assert.deepEqual(calls,[]);const applied=await run('apply chart setup');
 if(!expected){assert.equal(p.ok,false,when);assert.equal(applied.ok,false);assert.deepEqual(calls,[]);return;}
 assert.ok(p.ok,p.text);assert.ok(p.text.includes(expected),p.text);assert.ok(applied.ok,applied.text);
 assert.deepEqual(calls.map(s=>s.do),['charts','replay','ind']);assert.equal(calls[1].date,expected);
}
test('resolve an ordinal weekday within a month without spilling into the next month',async()=>{
 await calendar19('the first friday of 2025-12','2025-12-05');
 await calendar19('last monday of 2025-12','2025-12-29');
 await calendar19('fifth thursday of 2024-02','2024-02-29');
 await calendar19('fifth monday of 2025-02');await calendar19('second friday of 2026-01');
});
test('count weekdays strictly before or after a chosen date',async()=>{
 await calendar19('2 weekdays before 2026-01-05','2026-01-01');
 await calendar19('1 weekday after 2026-01-02','2026-01-05');
 await calendar19('2 weekdays after 2026-01-02');await calendar19('0 weekdays before 2025-12-01');
});
test('roll a weekend reference to an inclusive weekday boundary',async()=>{
 await calendar19('weekday on or before 2026-01-04','2026-01-02');
 await calendar19('weekday on or after 2026-01-03','2026-01-05');
 await calendar19('weekday on or before 2026-01-05','2026-01-05');
});
test('calendar month offsets clamp to valid month ends without normalizing invalid dates',async()=>{
 await calendar19('1 month before 2024-03-31','2024-02-29');
 await calendar19('2 months after 2024-12-31','2025-02-28');
 await calendar19('1 month before 2025-02-29');await calendar19('1 month after 2025-12-31');
});
async function series19(body,expected){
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
test('explicit replay dates keep request order and require separate advances',async()=>{
 await series19('2026-01-02 and 2025-12-01',['2026-01-02','2025-12-01']);
 await series19('2025-12-01 and 2025-12-01');await series19('2025-12-01 and 2025-12-32');
});
test('weekly replay starts cross year boundaries and reject future tails',async()=>{
 await series19('3 weekly dates from 2025-12-22',['2025-12-22','2025-12-29','2026-01-05']);
 await series19('4 weekly dates from 2025-12-22');
});
test('paired weekday replays skip weekends and omit the center date',async()=>{
 await series19('2 weekdays either side of 2025-12-31',['2025-12-29','2026-01-02']);
 await series19('0 weekdays either side of 2025-12-31');
});
test('monthly occurrence replay advances through December and fails on missing occurrences',async()=>{
 await series19('first friday from 2025-11 for 3 months',['2025-11-07','2025-12-05','2026-01-02']);
 await series19('fifth friday from 2025-01 for 2 months');
});
async function multi19(body,expected,studies=false){
 const calls=[],env={now:()=>new Date(2026,0,5,12).getTime(),load:()=>({}),alerts:()=>[],onDesk:()=>true,snap:()=>JSON.stringify(calls),desk:s=>{calls.push(s);return 'OK'}};
 const run=q=>T.run(T.plan(q),env);
 const p=await run('preview replay series for '+body);assert.equal(p.ok,!!expected,p.text);assert.deepEqual(calls,[]);
 assert.equal((await run('apply chart setup')).ok,false);assert.deepEqual(calls,[]);
 if(!expected)return;
 for(const key of expected){
  const r=await run('apply next replay');assert.ok(r.ok,r.text);
  if(studies)assert.deepEqual(calls.at(-1).list.map(x=>x.t+x.n),['ema20','rsi14']);
  const s=calls.at(studies?-2:-1);assert.equal(s.market+' '+s.frame+' '+s.date,key);
 }
 assert.equal(calls.filter(s=>s.do==='replay'&&s.off).length,expected.length-1);
}
const two19='gold 15m vs silver 1h on ',days19='2025-12-01 and 2025-12-15';
test('single shared replay date across explicit charts with repeated instruments allowed at distinct intervals',async()=>{
 await multi19('gold 15m vs silver 1h vs gold 4h on 2025-12-01',['xau 15m 2025-12-01','xag 1h 2025-12-01','xau 4h 2025-12-01']);
 await multi19('gold 1h vs gold 1h on 2025-12-01');await multi19('gold 1h on 2025-12-01');
});
test('cross chart and date axes in either review order without silently truncating',async()=>{
 const a='xau 15m 2025-12-01',b='xag 1h 2025-12-01',c='xau 15m 2025-12-15',d='xag 1h 2025-12-15';
 await multi19(two19+days19+' by date',[a,b,c,d]);await multi19(two19+days19+' by chart',[a,c,b,d]);
 await multi19(two19+'3 weekly dates from 2025-12-01');
});
test('pair charts and dates by position only for equal length lists',async()=>{
 await multi19(two19+days19+' respectively',['xau 15m 2025-12-01','xag 1h 2025-12-15']);
 await multi19(two19+'2025-12-01 respectively');
});
test('stage indicators inside each replay group before the next exit',async()=>{
 await multi19(two19+'2025-12-01 using EMA 20 and RSI 14',['xau 15m 2025-12-01','xag 1h 2025-12-01'],true);
 await multi19(two19+'2025-12-01 using RSI 0');
});
async function scoped19(rules,expected,order='by date'){
 const calls=[],env={now:()=>new Date(2026,0,5,12).getTime(),load:()=>({}),alerts:()=>[],onDesk:()=>true,snap:()=>JSON.stringify(calls),desk:s=>{calls.push(s);return 'OK'}};
 const run=q=>T.run(T.plan(q),env);
 const p=await run('preview replay series for '+two19+'2 weekly dates from 2025-12-01 '+order+' using '+rules);
 assert.equal(p.ok,!!expected,p.text);assert.deepEqual(calls,[]);
 if(!expected){assert.equal((await run('apply next replay')).ok,false);assert.deepEqual(calls,[]);return;}
 for(let i=0;i<4;i++){const r=await run('apply next replay');assert.ok(r.ok,r.text);}
 assert.deepEqual(calls.filter(x=>x.do==='ind').map(s=>s.list.map(x=>x.t+x.n).join('/')),expected);
}
test('chart study references follow instrument and interval across alternating replay dates',async()=>{
 await scoped19('EMA 20 for chart 1 plus RSI 14 for chart 2',['ema20','rsi14','ema20','rsi14']);
 await scoped19('EMA 20 for chart 1 plus RSI 14 for chart 3');
});
test('date-specific studies follow generated dates in chart-first order',async()=>{
 await scoped19('EMA 20 for date 1 plus ATR 10 for date 2',['ema20','atr10','ema20','atr10'],'by chart');
 await scoped19('EMA 20 for date 1');
});
test('apply a one-start overlay while rejecting conflicting duplicate assignments',async()=>{
 await scoped19('EMA 20 for all plus SMA 50 for replay 3',['ema20','ema20','ema20/sma50','ema20']);
 await scoped19('EMA 20 for all plus EMA 20 for replay 3');
});
test('fill uncovered replays after crossing chart and date rules, refusing unused defaults',async()=>{
 await scoped19('RSI 14 for remaining replays plus EMA 20 for date 1 plus ATR 9 for chart 1',['ema20/atr9','ema20','atr9','rsi14']);
 await scoped19('ATR 9 for all plus EMA 20 for remaining replays');
});
async function audit19(body=two19+'2025-12-06 and 2025-12-15 by chart using EMA 20 for date 1 plus RSI 14 for date 2'){
 const calls=[],env={now:()=>new Date(2026,0,5,12).getTime(),load:()=>({}),alerts:()=>[],onDesk:()=>true,snap:()=>JSON.stringify(calls),desk:s=>{calls.push(s);return 'OK'}};
 const run=q=>T.run(T.plan(q),env);
 const p=await run('preview replay series for '+body);assert.ok(p.ok,p.text);
 assert.ok((await run('apply next replay')).ok);return {run,calls};
}
test('coverage distinguishes applied, remaining and absent chart dates without changing the queue',async()=>{
 const f=await audit19(two19+days19+' respectively'),n=f.calls.length;
 const r=await f.run('audit replay coverage');assert.match(r.text,/2025-12-01.*Gold 15m.*Started 1/);assert.match(r.text,/2025-12-01.*Silver 1h.*Missing/);
 assert.match(r.text,/2025-12-15.*Silver 1h.*Pending 1/);assert.equal(f.calls.length,n);assert.ok((await f.run('apply next replay')).ok);
});
test('weekend audit separates completed and upcoming weekend starts without claiming market availability',async()=>{
 const f=await audit19(),r=await f.run('audit replay weekends');assert.match(r.text,/Started 1.*Saturday/);assert.match(r.text,/Pending 2.*Saturday/);assert.doesNotMatch(r.text,/2025-12-15/);
});
test('next replay comparison preserves temporal direction and identifies indicator changes',async()=>{
 const f=await audit19(),r=await f.run('compare next replay');assert.match(r.text,/9 calendar days later/);assert.match(r.text,/Added.*RSI 14.*Omitted.*EMA 20/);
 await f.run('apply next replay');assert.match((await f.run('compare next replay')).text,/9 calendar days earlier/);
});
test('study consistency audit compares successive runs of each instrument and interval independently',async()=>{
 const f=await audit19(),r=await f.run('audit replay consistency');
 assert.match(r.text,/Gold 15m.*Added.*RSI 14/);assert.match(r.text,/Silver 1h.*Omitted.*EMA 20/);
 const g=await audit19(two19+days19+' by date using EMA 20 for chart 1 plus RSI 14 for chart 2');
 assert.equal((await g.run('audit replay consistency')).text.match(/Same studies/g).length,2);
});
async function edit19(body,edit,expected=true){
 const calls=[],env={now:()=>new Date(2026,0,5,12).getTime(),load:()=>({}),alerts:()=>[],onDesk:()=>true,snap:()=>JSON.stringify(calls),desk:s=>{calls.push(s);return 'OK'}};
 const run=q=>T.run(T.plan(q),env);
 const p=await run('preview replay series for '+body);assert.ok(p.ok,p.text);
 const r=await run('edit chart setup: '+edit);assert.equal(r.ok,expected,r.text);assert.deepEqual(calls,[]);
 const review=await run('show replay progress');assert.ok(review.ok,review.text);
 return {run,calls,text:review.text};
}
test('roll weekend starts to weekdays without collapsing two dates onto one chart',async()=>{
 const cmd='roll weekend replays backward';
 const f=await edit19('gold 1h on 2025-12-06 and 2025-12-15',cmd);
 assert.ok((await f.run('apply next replay')).ok);assert.equal(f.calls.at(-1).date,'2025-12-05');
 const g=await edit19('gold 1h on 2025-12-05 and 2025-12-06',cmd,false);assert.match(g.text,/2025-12-06/);
});
test('weekday lead time shifts each replay across weekends and preserves studies',async()=>{
 const f=await edit19('gold 1h on 2025-12-08 and 2025-12-15 using RSI 14','give replays 2 weekdays lead time');
 assert.match(f.text,/2025-12-11/);assert.ok((await f.run('apply next replay')).ok);assert.equal(f.calls.at(-2).date,'2025-12-04');assert.equal(f.calls.at(-1).list[0].n,14);
});
test('normalize each chart to its own earliest dated studies even with newest first',async()=>{
 const f=await edit19(two19+'2025-12-15 and 2025-12-01 using EMA 20 for chart 1 plus RSI 14 for chart 2 plus ATR 10 for date 1','match earliest replay studies per chart');
 for(let i=0;i<4;i++)assert.ok((await f.run('apply next replay')).ok);
 assert.deepEqual(f.calls.filter(s=>s.do==='ind').map(s=>s.list.map(x=>x.t)),[['ema'],['rsi'],['ema'],['rsi']]);
});
test('select nearest date per chart and keep original preview on distance ties',async()=>{
 const cmd='keep nearest replay per chart to ';
 const f=await edit19(two19+days19,cmd+'2025-12-05');assert.match(f.text,/2 pending/);assert.doesNotMatch(f.text,/2025-12-15/);
 const g=await edit19(two19+days19,cmd+'2025-12-08',false);assert.match(g.text,/4 pending/);
});
function guarded19(failExit=false){
 const calls=[],env={now:()=>1000,load:()=>({}),alerts:()=>[],onDesk:()=>true,snap:()=>JSON.stringify(calls),
 desk:s=>{calls.push(s);if(failExit&&s.do==='replay'&&s.off)throw Error('exit unavailable');return 'OK'},
 ask:async s=>{calls.push({do:'ask'});return 'Synthetic current reading'}};
 return {calls,run:q=>T.run(T.plan(q),env)};
}
test('direct mixed historical and current requests stop before opening a chart unless separated by exit',async()=>{
 const f=guarded19(),base='replay gold 1h yesterday then ';
 const r=await f.run(base+'what is gold price');assert.equal(r.ok,false);assert.match(r.text,/current data/);assert.deepEqual(f.calls,[]);
 assert.ok((await f.run(base+'exit replay then what is gold price')).ok);assert.equal(f.calls.at(-1).do,'ask');
});
test('failed exit blocks both current reading and subsequent replay chart changes',async()=>{
 for(const next of ['what is gold price','replay silver 4h yesterday then add RSI 14']){
  const f=guarded19(true),r=await f.run('exit replay then '+next);
  assert.equal(r.ok,false);assert.match(r.text,/confirm replay exit/);assert.deepEqual(f.calls.map(x=>x.do),['replay']);
 }
});
test('preview warns on consecutive replay starts without exit and guarded apply stays idle',async()=>{
 const f=guarded19(),r=await f.run('preview chart setup: replay gold 1h yesterday then replay silver 4h yesterday');
 assert.match(r.text,/another replay without exiting/);assert.equal((await f.run('apply chart setup if no warnings')).ok,false);assert.deepEqual(f.calls,[]);
});
test('preview catches a chart switch during replay but permits explicit exit',async()=>{
 const f=guarded19(),base='preview chart setup: replay gold 1h yesterday then ';
 assert.match((await f.run(base+'open silver 4h')).text,/switches charts without exiting/);
 const r=await f.run(base+'exit replay then open silver 4h');assert.ok(r.ok,r.text);assert.doesNotMatch(r.text,/switches charts without exiting/);
});
test('a skipped exit after a failed replay start cannot release subsequent readings',async()=>{
 const calls=[],env={now:()=>1000,load:()=>({}),alerts:()=>[],onDesk:()=>true,snap:()=> 'same',
 desk:s=>{calls.push(s.do);if(s.do==='replay')throw Error('failed start');return 'OK'},ask:async()=>{calls.push('ask');return 'Synthetic'}};
 const r=await T.run(T.plan('replay gold 1h yesterday then exit replay then what is gold price'),env);
 assert.equal(r.ok,false);assert.deepEqual(calls,['charts','replay']);assert.match(r.text,/exit was skipped/);
});
test('targeted indicators that reopen a chart raise a replay switch warning',async()=>{
 const f=guarded19(),r=await f.run('preview chart setup: replay gold 1h yesterday then add RSI 14 to silver 4h');
 assert.match(r.text,/switches charts without exiting/);assert.deepEqual(f.calls,[]);
});
test('insert exits across a staged boundary and between later replay starts',async()=>{
 const f=guarded19();assert.ok((await f.run('preview chart setup: replay yesterday then open silver 4h then replay yesterday then replay today')).ok);
 assert.ok((await f.run('apply next chart step')).ok);
 const r=await f.run('edit chart setup: insert missing replay exits');assert.ok(r.ok,r.text);assert.equal(r.text.match(/Exit replay/g).length,2);
 assert.equal(f.calls.length,1);assert.ok((await f.run('apply next chart step')).ok);assert.equal(f.calls.at(-1).off,true);
});
test('collapse consecutive exit commands without deleting independent exits',async()=>{
 const f=guarded19();await f.run('preview chart setup: exit replay then exit replay then replay yesterday then exit replay');
 const r=await f.run('edit chart setup: remove consecutive replay exits');assert.ok(r.ok,r.text);assert.equal(r.text.match(/Exit replay/g).length,2);
 assert.ok((await f.run('apply chart setup')).ok);assert.deepEqual(f.calls.map(s=>!!s.off),[true,false,true]);
});
test('append an explicit final exit after studies, preserving the preview on a repeated edit',async()=>{
 const f=guarded19();await f.run('preview chart setup: replay yesterday then add RSI 14');
 const q='edit chart setup: exit after final replay';const r=await f.run(q);assert.ok(r.ok,r.text);assert.equal((await f.run(q)).ok,false);
 assert.ok((await f.run('apply chart setup')).ok);assert.deepEqual(f.calls.map(s=>s.do),['replay','ind','replay']);assert.equal(f.calls.at(-1).off,true);
});
test('series audits and reordering preserve a requested trailing exit',async()=>{
 const f=guarded19();assert.ok((await f.run('preview chart setup: replay gold 1h yesterday then exit replay then replay silver 4h today then exit replay')).ok);
 assert.ok((await f.run('show replay progress')).ok);const r=await f.run('edit chart setup: order replays 2 and 1');assert.ok(r.ok,r.text);
 assert.equal(r.text.match(/Exit replay/g).length,2);assert.deepEqual(f.calls,[]);
});
test('inspect the next replay group including leading exit and studies without starting it',async()=>{
 const f=await audit19(),n=f.calls.length,r=await f.run('preview next replay');
 assert.ok(r.ok,r.text);assert.match(r.text,/Exit replay[\s\S]*2025-12-15[\s\S]*RSI 14/);assert.doesNotMatch(r.text,/Silver/);
 assert.equal(f.calls.length,n);assert.ok((await f.run('apply next replay')).ok);
});
test('date guard checks the actual next start before issuing even the preceding exit',async()=>{
 const f=await audit19(),n=f.calls.length,q='apply next replay if dated ';
 assert.equal((await f.run(q+'2025-12-06')).ok,false);assert.equal(f.calls.length,n);
 assert.ok((await f.run(q+'2025-12-15')).ok);assert.equal(f.calls[n].off,true);assert.equal(f.calls[n+2].date,'2025-12-15');
});
test('study guard compares previous and next requests including periods before advancing',async()=>{
 const q='apply next replay if studies match',f=await audit19(two19+days19+' by chart using EMA 20 for date 1 plus EMA 50 for date 2'),n=f.calls.length;
 assert.equal((await f.run(q)).ok,false);assert.equal(f.calls.length,n);assert.ok((await f.run('preview next replay')).ok);
 const g=await audit19(two19+days19+' using EMA 20 and RSI 14');const r=await g.run(q);assert.ok(r.ok,r.text);assert.equal(g.calls.at(-1).do,'ind');
});
function learning19(){
 const mem=new Map(),store=()=>({getItem:k=>mem.get(k),setItem:(k,v)=>mem.set(k,v),removeItem:k=>mem.delete(k)});
 let time=new Date(2026,11,1,12).getTime();
 const calls=[],b=T.brain('local',store,store,()=>time),ask=q=>b.respond(q);
 const env={now:()=>time,load:()=>({}),alerts:()=>[],onDesk:()=>true,snap:()=>JSON.stringify(calls),desk:s=>{calls.push(s);return 'OK'}};
 ask('learn my habits');
 for(let i=1;i<=12;i++){
  if([1,2,4,6,7,9,10,11,12].includes(i))b.observe([{do:'chart',market:'xau',frame:'1h'}]);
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
test('next observed chart dates distinguish relogging from absence of a record',()=>{
 const f=learning19(),r=f.ask('review next observations for mistake 1 on gold 1h');
 assert.match(r.text,/2026-12-01.*2026-12-02.*label logged again/);assert.match(r.text,/2026-12-02.*2026-12-04.*no matching log/);
 assert.doesNotMatch(r.text,/private lapse/);assert.deepEqual(f.calls,[]);
});
test('closest recurrence picks the latest shortest pair and respects exclusions',async()=>{
 const f=learning19(),q='preview closest recurrence for mistake 1 on gold 1h';
 assert.deepEqual(await f.preview(q,2),['2026-12-10','2026-12-11']);f.ask('exclude gold from chart learning');assert.equal(f.ask(q).steps,undefined);
});
test('between recurrences samples both boundaries and the nearest internal observations',async()=>{
 const f=learning19();assert.deepEqual(await f.preview('preview between recurrences for mistake 1 on gold 1h',4),['2026-12-02','2026-12-04','2026-12-09','2026-12-10']);
});
test('follow a selected date through three subsequent observations and invalidate after relabeling',async()=>{
 const q='preview next observations for mistake 1 on gold 1h',f=learning19();
 assert.deepEqual(await f.preview(q,4),['2026-12-01','2026-12-02','2026-12-04','2026-12-06']);
 const g=learning19();assert.ok((await g.run(q)).ok);g.ask('correct mistake 1 rush');
 assert.equal((await g.run('apply next replay')).ok,false);assert.deepEqual(g.calls,[]);
});
function linked19(){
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
test('follow through uses the next exact linked chart observation and keeps titles private',()=>{
 const f=linked19(),q='review follow through for goal 1 and mistake 1',r=f.ask(q);
 assert.ok(r.private);assert.match(r.text,/2026-12-02 → 2026-12-04 • progress logged/);assert.match(r.text,/2026-12-07 → 2026-12-08 • progress logged • label logged again/);
 assert.doesNotMatch(r.text,/private/);f.ask('exclude gold from chart learning');assert.doesNotMatch(f.ask(q).text,/2026/);
});
test('pair selected log with first later linked progress only before another recurrence',async()=>{
 const f=linked19(),q='preview next progress for goal 1 and mistake ';
 assert.equal(f.ask(q+'3').steps,undefined);assert.deepEqual(await f.play(q+'1',2),[9,7]);
});
test('weekday contrast requires a prior matching weekday with logged goal activity alone',async()=>{
 const f=linked19(),q='preview weekday contrast for goal 1 and mistake ';
 assert.equal(f.ask(q+'2').steps,undefined);assert.deepEqual(await f.play(q+'4',2),[10,3]);
});
test('sample the latest recorded day per log combination and invalidate on goal relinking',async()=>{
 const q='preview log combinations for goal 1 and mistake 1';
 assert.deepEqual(await linked19().play(q,4),[3,1,4,2]);
 const g=linked19();assert.ok((await g.run(q)).ok);g.ask('unlink chart for goal 1');g.ask('link chart for goal 1 to silver 1h');assert.match(g.ask('show chart for goal 1').text,/Silver/);
 assert.equal((await g.run('apply next replay')).ok,false);assert.deepEqual(g.calls,[]);
});
function reminder19(extra=false){
 const mem=new Map(),store=()=>({getItem:k=>mem.get(k),setItem:(k,v)=>mem.set(k,v),removeItem:k=>mem.delete(k)});
 const f={now:new Date(2026,10,1,12).getTime(),calls:[]},b=T.brain('local',store,store,()=>f.now);
 const env={now:()=>f.now,load:()=>({}),alerts:()=>[],onDesk:()=>true,snap:()=>JSON.stringify(f.calls),desk:s=>{f.calls.push(s);return 'OK'}};
 const open=()=>b.observe([{do:'chart',market:'xau',frame:'1h'}],{ok:true});
 f.ask=q=>b.respond(q);f.run=q=>T.run(f.ask(q)?.steps||T.plan(q),env);
 for(const q of ['learn my habits','enable chart mistake reminders','when I rush, remind me to check my checklist','add goal private target','link chart for goal 1 to gold 1h','add goal other','link chart for goal 2 to gold 4h'])f.ask(q);
 open();f.now+=31*86400000;
 for(let i=0;i<4;i++){open();if(extra&&i!==1)b.observe([{do:'chart',market:'xau',frame:'4h'}]);f.ask('log mistake rush');if(i%2===0)f.ask('worked on goal 1');f.now+=86400000;}
 assert.match(open(),/review chart reminder/);return f;
}
test('private hint identifies exact linked goals and overlap without exposing the saved response',()=>{
 const f=reminder19(),r=f.ask('review chart reminder goals');assert.ok(r.private);assert.match(r.text,/Goal 1.*2 of 4/);assert.doesNotMatch(r.text,/Goal 2|private|rush|checklist/);assert.deepEqual(f.calls,[]);
});
test('replay hint and goal intersection without exposing text and stop if the link changes',async()=>{
 const f=reminder19(),q='preview chart reminder progress for goal ';
 assert.equal(f.ask(q+'2').steps,undefined);const p=f.ask(q+'1');assert.doesNotMatch(JSON.stringify(p.steps),/private|rush|checklist/);
 assert.deepEqual(p.steps[0].steps.filter(x=>x.date).map(x=>x.date),['2026-12-04','2026-12-02']);
 assert.ok((await f.run(q+'1')).ok);f.ask('unlink chart for goal 1');assert.equal((await f.run('apply next replay')).ok,false);assert.deepEqual(f.calls,[]);
});
test('reminder replay preview cannot extend the original two minute hint deadline',async()=>{
 const f=reminder19();f.now+=119999;assert.ok((await f.run('preview chart reminder replays')).ok);
 f.now++;assert.equal((await f.run('apply next replay')).ok,false);assert.deepEqual(f.calls,[]);
});
test('contrast excludes older records outside the reminder evidence window',()=>{
 const f=reminder19();assert.equal(f.ask('preview chart reminder contrast').steps,undefined);
});
test('dismiss a single reminder and cancel the replay preview created from it',async()=>{
 const f=reminder19();assert.ok((await f.run('preview chart reminder replays')).ok);
 assert.match(f.ask('dismiss chart reminder').text,/dismissed/);assert.match(f.ask('review chart reminder').text,/No current/);
 assert.equal((await f.run('apply next replay')).ok,false);assert.deepEqual(f.calls,[]);
});
test('reminder interval evidence counts only same-market requests on matching days',()=>{
 const r=reminder19(true).ask('review chart reminder intervals');assert.ok(r.private);assert.match(r.text,/4h • 3 of 4/);assert.doesNotMatch(r.text,/rush|checklist|private/);
 assert.match(reminder19().ask('review chart reminder intervals').text,/No other intervals/);
});
test('reminder paired interval replay requires both observations and advances one chart at a time',async()=>{
 const f=reminder19(true),q='preview chart reminder alongside ';
 assert.equal(f.ask(q+'1h').steps,undefined);assert.equal(f.ask(q+'15m').steps,undefined);
 assert.ok((await f.run(q+'4h')).ok);assert.deepEqual(f.calls,[]);
 for(let i=0;i<4;i++)assert.ok((await f.run('apply next replay')).ok);
 assert.deepEqual(f.calls.filter(s=>s.do==='replay'&&!s.off).map(s=>[s.days,s.frame]),[[1,'1h'],[1,'4h'],[2,'1h'],[2,'4h']]);
 assert.doesNotMatch(JSON.stringify(f.calls),/rush|checklist|private/);
});
function notes19(){
 const data=new Map(),disk={getItem:k=>data.get(k),setItem:(k,v)=>data.set(k,v),removeItem:k=>data.delete(k)};
 const f={now:new Date(2026,11,1,12).getTime(),calls:[],allowed:true};
 const b=T.brain('local',()=>disk,()=>disk,()=>f.now);
 f.say=q=>b.respond(q);f.record=(market='xau',frame='1h')=>b.observe([{do:'chart',market,frame}],{ok:true});
 f.say('learn my habits');
 const reader=T.sourceReader({clock:()=>f.now,storage:()=>disk,allowed:()=>f.allowed,resolve:q=>b.referenceSubject(q),paint:v=>f.view=v,
 lookup:async req=>{f.calls.push(req.prompt);if(f.fail)throw Error('offline');return {references:[{file:'Synthetic',excerpt:req.prompt+' synthetic.',offset:0}]};}});
 f.command=async q=>{assert.ok(reader.handle(q));await new Promise(r=>setImmediate(r));return f.view};
 f.edit=async q=>{assert.ok(reader.handle(q+' in my notes search'));await new Promise(r=>setImmediate(r));return f.view};
 f.ask=async q=>{assert.ok(reader.handle('check my notes for '+q));await new Promise(r=>setImmediate(r));};
 return f;
}
test('private notes search identifies only an unambiguous next calendar day chart',async()=>{
 const f=notes19(),q='levels on chart the day after mistake 1';
 f.say('log mistake private lapse');f.record();await f.ask(q);f.now+=86400000;f.record('xag','4h');await f.ask(q);
 f.record();await f.ask(q);assert.deepEqual(f.calls,['silver 4h levels']);
});
test('use a unique repeated chart on joint log dates without sharing either label',async()=>{
 const f=notes19(),q='trend on chart shared by goal 1 and mistake 1';f.say('add goal private objective');
 for(let i=0;i<2;i++){f.say('worked on goal 1');f.say('log mistake private lapse');f.record();f.record('xag');f.now+=86400000;}
 await f.ask(q);assert.deepEqual(f.calls,[]);
 f.say('worked on goal 1');f.say('log mistake private lapse');f.record();await f.ask(q);
 f.say('pause learning');await f.ask(q);assert.deepEqual(f.calls,['gold 1h trend']);
});
test('resolve alternative interval on reminder dates only while the reminder is active',async()=>{
 const f=notes19(),q='alternate interval for my chart reminder';
 f.say('enable chart mistake reminders');f.say('when I rush, remind me to check my checklist');
 for(let i=0;i<3;i++){f.record();f.record('xau','4h');f.say('log mistake rush');f.now+=86400000;}
 assert.match(f.record(),/review chart reminder/);await f.ask(q);f.say('dismiss chart reminder');await f.ask(q);
 assert.deepEqual(f.calls,['gold 4h']);
});
test('replace one chart in a private search from a linked goal and invalidate refinements on unlink',async()=>{
 const f=notes19();f.say('add goal private objective');f.say('link chart for goal 1 to gold 15m');
 await f.ask('London gold 1h and silver 4h trend');await f.edit('replace chart 2 with goal chart 1');
 assert.equal(f.calls.at(-1),'london gold 1h and gold 15m trend');
 f.say('unlink chart for goal 1');await f.edit('keep chart 1');assert.equal(f.calls.length,2);
});
test('insert an alternate interval beside a chart without exceeding the search limit',async()=>{
 const f=notes19();await f.ask('gold 1h and silver 4h trend');await f.edit('add chart 2 at 15m');
 assert.equal(f.calls.at(-1),'gold 1h and silver 4h and silver 15m trend');
 await f.edit('add chart 2 at 15m');assert.equal(f.calls.length,2);
 await f.edit('add chart 1 at daily');await f.edit('add chart 1 at weekly');assert.equal(f.calls.length,3);
});
test('reduce a mixed notes search by reference market or interval with shared filters intact',async()=>{
 for(const [key,expected] of [['market','gold 1h and gold 4h'],['interval','gold 1h and silver 1h']]){
  const f=notes19();await f.ask('London gold 1h and silver 1h and gold 4h trend');await f.edit('keep charts matching chart 1 '+key);
  assert.equal(f.calls.at(-1),'london '+expected+' trend');
 }
});
test('remove multiple original search positions atomically, rejecting repeats or an empty remainder',async()=>{
 const f=notes19();await f.ask('gold 1h and silver 1h and gold 4h trend');
 for(const ids of ['2 and 2','1 and 2 and 3','3 and 4'])await f.edit('remove charts '+ids);
 assert.equal(f.calls.length,1);await f.edit('remove charts 1 and 3');assert.equal(f.calls.at(-1),'silver 1h trend');
});
async function evidence19(query,wrong,right){
 let view;
 const reader=T.sourceReader({clock:Date.now,storage:()=>({getItem:()=>null}),allowed:()=>true,paint:v=>view=v,
 lookup:async()=>({references:[{file:'Swapped',excerpt:wrong,offset:0},{file:'Matched',excerpt:right,offset:0}]})});
 assert.ok(reader.handle('check my notes for '+query));await new Promise(r=>setImmediate(r));
 assert.equal(view.rows?.length,1,JSON.stringify(view));assert.match(JSON.stringify(view.rows),/Matched/);
}
test('notes match each explicit chart to its indicator period across intervals of one market',async()=>{
 await evidence19('gold 1h EMA 20 and gold 4h EMA 50','Gold 1h EMA 50 and gold 4h EMA 20.','Gold 4h EMA 50 and gold 1h EMA 20.');
});
test('notes distinguish market sessions assigned to different explicit chart pairs',async()=>{
 await evidence19('gold 1h during London and silver 1h during Tokyo','Gold 1h during Tokyo and silver 1h during London.','Silver 1h during Tokyo and gold 1h during London.');
});
test('notes keep replay dates paired with intervals even for one instrument',async()=>{
 await evidence19('gold 1h on 2025-12-01 and gold 4h on 2025-12-02','Gold 1h on 2025-12-02 and gold 4h on 2025-12-01.','Gold 4h on 2025-12-02 and gold 1h on 2025-12-01.');
});
test('notes reject swapped analysis types when multiple markets share the same interval',async()=>{
 await evidence19('gold 1h trend and silver 1h levels','Silver 1h trend and gold 1h levels.','Silver 1h levels and gold 1h trend.');
});
test('single chart query rejects an interval supplied by a neighboring instrument',async()=>{
 await evidence19('gold 1h trend','Gold 4h and silver 1h trend.','Gold on 1h trend.');
});
test('chart-specific bounds cannot move between otherwise identical indicator periods',async()=>{
 await evidence19('gold 1h RSI 14 above 60 and gold 4h RSI 14 below 40','Gold 1h RSI 14 below 40 and gold 4h RSI 14 above 60.','Gold 4h RSI 14 < 40 and gold 1h RSI 14 > 60.');
});
test('directional claims keep their original market and timeframe',async()=>{
 await evidence19('gold 1h bullish and silver 4h bearish','Gold 1h bearish and silver 4h bullish.','Silver 4h is bearish and gold 1h is bullish.');
});
test('same named level must carry the right value for each explicit chart',async()=>{
 await evidence19('gold 1h support 2100 and gold 4h support 2000','Gold 1h support 2000 and gold 4h support 2100.','Gold 4h support at 2000 and gold 1h support at 2100.');
});
async function edits19(){
 const f=notes19();await f.ask('London gold 1h and silver 4h trend');
 await f.edit('add chart 1 at 15m');await f.edit('remove chart 3');return f;
}
test('undo manual search refinements through multiple chart changes using fresh lookups',async()=>{
 const f=await edits19();await f.edit('undo edit');await f.edit('undo edit');
 assert.deepEqual(f.calls.slice(3),[f.calls[1],f.calls[0]]);
});
test('redo a search edit and discard the forward branch after another edit',async()=>{
 const f=await edits19();await f.edit('undo edit');await f.edit('redo edit');assert.equal(f.calls.at(-1),f.calls[2]);
 await f.edit('undo edit');await f.edit('keep chart 3');const n=f.calls.length;await f.edit('redo edit');assert.equal(f.calls.length,n);
});
test('reset manual search edits as one reversible change and enforce source eligibility',async()=>{
 const f=await edits19();await f.edit('reset edits');assert.equal(f.calls.at(-1),f.calls[0]);
 await f.edit('undo edit');assert.equal(f.calls.at(-1),f.calls[2]);
 f.say('add goal private name');f.say('link chart for goal 1 to gold 4h');await f.edit('replace chart 1 with goal chart 1');
 f.say('unlink chart for goal 1');const n=f.calls.length;await f.edit('reset edits');assert.equal(f.calls.length,n);
});
test('inspect edit counts without showing excerpts or renewing the original search deadline',async()=>{
 const f=await edits19();f.now+=299000;await f.edit('undo edit');const n=f.calls.length;
 const v=await f.edit('inspect edits');assert.match(v.status,/undo 1.*redo 1.*1 second left/);assert.doesNotMatch(JSON.stringify(v),/synthetic|gold/i);
 f.now+=1000;await f.edit('redo edit');assert.equal(f.calls.length,n);
});
test('undo a failed refinement to retrieve the preceding search afresh',async()=>{
 const f=await edits19();f.fail=true;await f.edit('keep chart 1');f.fail=false;
 await f.edit('undo edit');assert.equal(f.calls.at(-1),f.calls[2]);assert.equal(f.calls.length,5);
});
test('a successful retry after an outage retains earlier chart edits',async()=>{
 const f=await edits19();f.fail=true;const v=await f.edit('keep chart 1');f.fail=false;
 await v.options[0].run();assert.equal(f.calls.at(-1),'london gold 1h trend');await f.edit('reset edits');assert.equal(f.calls.at(-1),f.calls[0]);
});
test('forgetting search edits invalidates old retry actions and keeps the current chart filters',async()=>{
 const f=await edits19();f.fail=true;const v=await f.edit('keep chart 1');f.fail=false;
 await f.edit('forget edits');const n=f.calls.length;await v.options[0].run();await f.edit('undo edit');assert.equal(f.calls.length,n);
 await f.command('search my notes again');assert.equal(f.calls.at(-1),'london gold 1h trend');
});
test('manual phrase replacements join the reversible filter history',async()=>{
 const f=await edits19();await f.command('in that library search replace london with tokyo');
 assert.match(f.calls.at(-1),/^tokyo/);await f.edit('undo edit');assert.equal(f.calls.at(-1),f.calls[2]);
 await f.edit('reset edits');assert.equal(f.calls.at(-1),f.calls[0]);
});
function page19(){
 const f={time:new Date(2026,11,26,12).getTime(),calls:[],allowed:['/#journal'],snap:'grid'};
 const env={now:()=>f.time,load:()=>({}),alerts:()=>[],onDesk:()=>true,snap:()=>f.snap,desk:s=>{f.calls.push(s);return 'OK'},canGo:k=>f.allowed.includes(k)};
 f.run=q=>T.run(T.plan(q),env);return f;
}
async function draft19(){
 const f=page19();await f.run('compare gold 15m and 1h vs silver on the same intervals');
 await f.run('preview studies for current comparison using EMA 20 for panel 1');return f;
}
test('guarded navigation and deadlines include incomplete chart assignments',async()=>{
 const f=await draft19();const r=await f.run('open journal if no chart work is pending');
 assert.equal(r.go,null);assert.match(r.text,/incomplete studies/);assert.match((await f.run('show chart work deadlines')).text,/incomplete studies.*120 seconds/);
 f.time+=120000;assert.doesNotMatch((await f.run('show chart work deadlines')).text,/incomplete studies/);
});
test('pending chart workload counts missing assignments and urgent review opens the draft without applying',async()=>{
 const f=await draft19();await f.run('assign draft studies for panel 2 with RSI 14');
 assert.match((await f.run('count pending chart actions')).text,/unassigned charts 2.*undoable edits 1/);
 const r=await f.run('review most urgent chart draft');assert.ok(r.ok,r.text);assert.match(r.text,/EMA 20[\s\S]*RSI 14/);assert.equal(f.calls.length,1);
});
test('unresolved comparison choice protects departure and expires at the earlier grid deadline',async()=>{
 const f=page19();await f.run('compare gold 15m and 1h vs silver on the same intervals');f.time+=590000;
 await f.run('read price for the gold panel');assert.match((await f.run('show chart work deadlines')).text,/panel choice.*10 seconds/);
 assert.match((await f.run('open journal if no chart work is pending')).text,/panel choice/);
 f.time+=10000;assert.doesNotMatch((await f.run('show chart work deadlines')).text,/panel choice/);
});
test('append only newly allowed scoped routes without renumbering or renewing the list',async()=>{
 const f=page19();await f.run('number available pages from profile and journal');f.allowed=['/#profile'];f.time+=119999;
 const r=await f.run('append newly available page picks');assert.match(r.text,/2. profile\n/);
 assert.match((await f.run('recheck page picks')).text,/1. journal • unavailable\n2. profile • available/);
 assert.match((await f.run('show page access changes')).text,/profile • now available/);
 f.time++;assert.equal((await f.run('open page pick 2')).go,null);
});
async function picks19(){
 const f=page19();f.allowed.push('/#profile');await f.run('number available pages from journal and profile');return f;
}
test('confirm only the exact destination previewed, refusing a new fallback',async()=>{
 const f=await picks19(),q='preview first available page pick 2 and 1';
 assert.match((await f.run(q)).text,/profile/);f.allowed=['/#journal'];
 assert.equal((await f.run('open previewed page pick')).go,null);assert.match((await f.run(q)).text,/journal/);
 assert.equal((await f.run('open previewed page pick')).go,'/#journal');assert.equal((await f.run('open previewed page pick')).go,null);
});
test('review fallback priority in original requested order without opening or changing the preview',async()=>{
 const f=await picks19();await f.run('preview first available page pick 2 and 1');f.allowed=['/#journal'];
 const r=await f.run('review page pick priority');assert.equal(r.go,null);assert.match(r.text,/2. profile • unavailable\n1. journal • first available\nPriority changed/);
 assert.equal((await f.run('open previewed page pick')).ok,false);
});
test('guarded preview checks work before preview, confirmation and actual departure',async()=>{
 const f=await picks19(),q='preview first available page pick 1 and 2 if no chart work is pending';
 assert.ok((await f.run(q)).ok);await f.run('preview chart setup: add RSI 14');
 assert.equal((await f.run('open previewed page pick')).go,null);assert.equal((await f.run(q)).ok,false);
 await f.run('cancel chart setup');assert.ok((await f.run(q)).ok);
 const r=await f.run('open previewed page pick');assert.equal(r.departureReady(),true);
 await f.run('preview chart setup: add EMA 20');assert.equal(r.departureReady(),false);
});
test('delayed navigation cannot outlive pick expiration or switch to a newly preferred route',async()=>{
 const f=await picks19();f.time+=119999;const r=await f.run('open page pick 2');assert.ok(r.departureReady());f.time++;assert.equal(r.departureReady(),false);
 const g=await picks19();g.allowed=['/#journal'];const second=await g.run('open first available page pick 2 and 1');
 assert.ok(second.departureReady());g.allowed.push('/#profile');assert.equal(second.departureReady(),false);
});
test('select a named page priority within the original list and reject duplicate aliases',async()=>{
 const f=await picks19(),q='preview page picks by name ';
 assert.equal((await f.run(q+'profile and settings')).ok,false);assert.equal((await f.run(q+'calendar and journal')).ok,false);
 const r=await f.run(q+'settings and journal');assert.match(r.text,/2. profile/);assert.equal(r.go,null);
 assert.equal((await f.run('open previewed page pick')).go,'/#profile');
});
test('cancel one pending page preview without losing numbering or renewing the deadline',async()=>{
 const f=await picks19();await f.run('preview first available page pick 2 and 1');f.time+=119999;
 assert.ok((await f.run('cancel page pick preview')).ok);assert.equal((await f.run('open previewed page pick')).go,null);
 assert.ok((await f.run('recheck page picks')).ok);f.time++;assert.equal((await f.run('recheck page picks')).ok,false);
});
test('add chart protection to a previously unguarded selection and retain it after a blocked attempt',async()=>{
 const f=await picks19();await f.run('preview first available page pick 2 and 1');await f.run('preview chart setup: add RSI 14');
 assert.match((await f.run('protect previewed page pick')).text,/chart setup/);
 assert.equal((await f.run('open previewed page pick')).go,null);await f.run('cancel chart setup');
 const r=await f.run('open previewed page pick');assert.equal(r.go,'/#profile');await f.run('preview chart setup: add RSI 14');assert.equal(r.departureReady(),false);
});
test('an invalid replacement priority cannot leave an earlier route ready for accidental confirmation',async()=>{
 const f=await picks19();
 for(const invalid of ['preview first available page pick 1 and 1','preview first available page pick 0','preview page picks by name unknown']){
  assert.ok((await f.run('preview first available page pick 2 and 1')).ok);assert.equal((await f.run(invalid)).ok,false);
  assert.equal((await f.run('open previewed page pick')).go,null);
 }
});
import {readFileSync} from 'node:fs';
import {runInNewContext} from 'node:vm';
function site19(){
 const src=readFileSync(new URL('../assets/global-companion.js',import.meta.url),'utf8');
 const code=src.slice(src.indexOf('const pages='),src.indexOf('function displayContext('))+src.slice(src.indexOf(' let pendingDeparture='),src.indexOf(' async function doSteps('));
 const f={visits:[],timers:[],links:[],status:{}};
 f.link=(pathname,blocked='')=>f.links.push({origin:'local',pathname,closest:q=>blocked&&q.includes(blocked)?{}:null,getClientRects:()=>[{}]});
 f.link('/pro');f.link('/markets');f.link('/toolbox');
 const ctx={disposed:false,identityReady:true,busy:false,document:{querySelectorAll:()=>f.links,hidden:false},getComputedStyle:()=>({visibility:'visible'}),
 location:{origin:'local',href:'local/pro',pathname:'/pro',assign:t=>f.visits.push(t)},setTimeout:fn=>f.timers.push(fn),
 element:(tag,c,textContent)=>({textContent,remove(){}}),feedback:{append(){}},clearRecovery:()=>{},input:{value:''},status:f.status,petWorld:{canGo:path=>path!==f.denied}};
 f.choose=runInNewContext(code+'\nsiteChoices',ctx);return f;
}
test('site fallback cancels rather than departing to an obsolete lower priority link',()=>{
 const f=site19();f.denied='/markets';f.choose('open first available site link from markets and toolbox');
 f.denied=null;f.timers[0]();assert.deepEqual(f.visits,[]);
});
test('explicit other-site selection skips the current destination and all aliases',()=>{
 const f=site19();assert.ok(f.choose('preview first other available site link from charts, x charts and markets'));
 assert.match(f.status.textContent,/First available • markets/);assert.deepEqual(f.timers,[]);
 f.choose('open first other available site link from charts, x charts and markets');f.timers[0]();assert.deepEqual(f.visits,['/markets']);
});
test('linked access requirements reject repeated route aliases even with a valid additional route',()=>{
 const f=site19();f.choose('open site link markets if available with toolbox and calculator');
 assert.deepEqual(f.timers,[]);assert.match(f.status.textContent,/distinct/);
});
test('site choices reject hidden navigation links and inaccessible collapsed menu toggles',()=>{
 const f=site19();f.link('/live','aria-hidden');
 const toggle={matches:()=>true,getAttribute:()=>'menu',getClientRects:()=>[{}],closest:q=>q.includes('disabled')?{}:null};
 f.links.push({origin:'local',pathname:'/backtest',closest:q=>q==='nav.mx-sections'?{id:'menu',previousElementSibling:toggle}:null,getClientRects:()=>[]});
 f.choose('check site links for live and chronos');assert.match(f.status.textContent,/live • unavailable\nchronos • unavailable/);
});
function departure19(hidden=false){
 const src=readFileSync(new URL('../assets/global-companion.js',import.meta.url),'utf8');
 const code=src.slice(src.indexOf(' let pendingDeparture='),src.indexOf(' async function doSteps('));
 const f={timers:[],buttons:[],visits:[],status:{},raw:'mine',modals:[]};
 const owner=()=>{const handlers=new Map();return {handlers,addEventListener:(k,v)=>handlers.set(k,v),removeEventListener:k=>handlers.delete(k)}};
 const win=owner(),doc={...owner(),hidden,defaultView:win,querySelectorAll:()=>f.modals};
 const ctx={disposed:false,identityReady:true,busy:false,carryKey:'account',status:f.status,document:doc,input:{value:'',focus:opts=>f.focused=opts.preventScroll},getComputedStyle:()=>({visibility:'visible'}),
 location:{href:'current',assign:t=>f.visits.push(t)},setTimeout:fn=>f.timers.push(fn),
 element:(tag,c,textContent)=>({textContent,remove(){}}),feedback:{append:b=>f.buttons.push(b)},
 sessionStorage:{getItem:()=>f.raw,removeItem:()=>{f.raw=null}},linkAllows:()=>true,petWorld:{canGo:()=>true}};
 runInNewContext(code+'\nqueueDeparture',ctx)('/pro','current','mine');
 f.doc=doc;f.emit=(type,event={})=>(['pagehide','hashchange','popstate'].includes(type)?win:doc).handlers.get(type)?.(event);
 f.finish=()=>{f.timers[0]();assert.equal(doc.handlers.size+win.handlers.size,0)};
 return f;
}
test('composition start protects unfinished IME input before an input event without reading text',()=>{
 const f=departure19();f.emit('compositionstart',{isTrusted:true,get data(){throw Error('private')}});f.finish();assert.deepEqual(f.visits,[]);assert.match(f.status.textContent,/typing/);
});
test('trusted form submission cancels delayed navigation without accessing the form',()=>{
 const f=departure19();f.emit('submit',{isTrusted:true,get target(){throw Error('private')}});f.finish();assert.deepEqual(f.visits,[]);assert.equal(f.raw,null);
 const g=departure19();g.emit('submit',{isTrusted:false});g.finish();assert.deepEqual(g.visits,['/pro']);
});
test('pagehide cancels paused navigation before back-forward cache restore while preserving newer work',()=>{
 const f=departure19();f.buttons[0].onclick();f.raw='newer';f.emit('pagehide',{persisted:true});f.buttons[0].onclick();f.finish();assert.deepEqual(f.visits,[]);assert.equal(f.raw,'newer');
});
test('visible custom modal blocks navigation, hidden dialog templates do not',()=>{
 for(const visible of [true,false]){
  const f=departure19();f.modals.push({matches:q=>q.includes('alertdialog'),closest:()=>visible?null:{},getClientRects:()=>[{}]});f.finish();
  assert.deepEqual(f.visits,visible?[]:['/pro']);
 }
});
test('Tab pauses the departure timer without consuming focus movement or resuming on a second Tab',()=>{
 const f=departure19();f.emit('keydown',{key:'Tab',isTrusted:true});f.emit('keydown',{key:'Tab',shiftKey:true,isTrusted:true});
 f.timers[0]();assert.deepEqual(f.visits,[]);assert.equal(f.buttons[0].textContent,'Continue navigation');
 f.buttons[0].onclick();assert.deepEqual(f.visits,['/pro']);assert.equal(f.doc.handlers.size,0);
});
test('cancel returns focus to the composer only if a removed control held it',()=>{
 for(const held of [true,false]){
  const f=departure19();f.doc.activeElement=held?f.buttons[1]:{};f.buttons[1].onclick();f.finish();assert.equal(!!f.focused,held);
 }
});
test('history events invalidate a paused departure even when the original URL reappears',()=>{
 for(const type of ['popstate','hashchange']){
  const f=departure19();f.buttons[0].onclick();f.emit(type);f.buttons[0].onclick();f.finish();
  assert.deepEqual(f.visits,[]);assert.equal(f.raw,null);
 }
});
test('manual same-tab navigation supersedes Saturn while separate-tab and download clicks stay independent',()=>{
 for(const [target,download,ctrlKey,cancelled] of [['_self',false,false,true],['_blank',false,false,false],['',true,false,false],['',false,true,false]]){
  const f=departure19();f.emit('click',{isTrusted:true,button:0,ctrlKey,target:{closest:()=>({target,hasAttribute:()=>download})}});
  f.finish();assert.deepEqual(f.visits,cancelled?[]:['/pro']);
 }
});
test('pending departure protects a primary press before click and cancels an interrupted press',()=>{
 for(const i of [0,1]){
  const f=departure19();f.emit('pointerdown',{isTrusted:true,button:0,target:f.buttons[i]});f.timers[0]();assert.deepEqual(f.visits,[]);
  f.buttons[i].onclick();if(i===0){assert.equal(f.buttons[0].textContent,'Continue navigation');f.buttons[0].onclick();}
  assert.deepEqual(f.visits,i===0?['/pro']:[]);
 }
 const g=departure19();g.emit('pointerdown',{isTrusted:true,button:0,target:g.buttons[0]});g.emit('pointercancel');g.finish();assert.deepEqual(g.visits,[]);
});
test('dragging files into the page cancels navigation without inspecting file names or contents',()=>{
 const f=departure19();f.emit('dragenter',{isTrusted:true,dataTransfer:{types:['Files'],get files(){throw Error('private')}}});f.finish();
 assert.deepEqual(f.visits,[]);assert.match(f.status.textContent,/dropping files/);
 const g=departure19();g.emit('dragenter',{isTrusted:true,dataTransfer:{types:['text/plain']}});g.finish();assert.deepEqual(g.visits,['/pro']);
});
test('a request that starts in the background cannot navigate on immediate return',()=>{
 const f=departure19(true);f.doc.hidden=false;assert.equal(f.timers.length,0);assert.equal(f.raw,null);assert.deepEqual(f.visits,[]);
 assert.match(f.status.textContent,/background/);
});

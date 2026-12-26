import {test} from 'node:test';
import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
const T=createRequire(import.meta.url)('../assets/pet-tasks.js');
function history(){
 const memory=new Map(),store=()=>({getItem:k=>memory.get(k),setItem:(k,v)=>memory.set(k,v),removeItem:k=>memory.delete(k)});
 const today=new Date(2026,11,26,12).getTime();let t=today-12*86400000;
 const brain=T.brain('account',store,store,()=>t),ask=q=>brain.respond(q);
 ask('learn my habits');
 for(const [ago,keys] of [[12,['xau','xag']],[9,['xau']],[6,['eurusd']],[4,['xau','eurusd']],[1,['xau','eurusd']],[0,['xau','xag']]]){
  t=today-ago*86400000;
  if([12,9,0].includes(ago))ask('log mistake private test label');
  for(const market of keys)brain.observe([{do:'chart',market,frame:'15m'}]);
 }
 const calls=[],env={now:()=>t,load:()=>({}),alerts:()=>[],onDesk:()=>true,snap:()=>JSON.stringify(calls),ask:a=>{calls.push(a);return 'fresh'},
 chart:(market,frame)=>{calls.push({market,frame});return 'OK'},desk:s=>{calls.push(s);return 'OK'}};
 return {ask,calls,run:steps=>T.run(steps,env),advance:ms=>t+=ms,open:async q=>{const r=ask(q);assert.ok(r.steps,q);await T.run(r.steps,env);return calls.at(-1)}};
}
test('intersect the last N recorded chart days, ignoring idle dates',async()=>{
 const f=history();assert.deepEqual(await f.open('open my charts used on each of the last 3 active days'),{market:'xau',frame:'15m'});
 assert.equal(f.ask('open my charts used on each of the last 7 active days').steps,undefined);
});
test('identify recently introduced recurring charts within retained history',async()=>{
 const f=history();assert.equal((await f.open('open my new recurring charts')).market,'eurusd');
 assert.ok(f.ask('show my new recurring charts').private);
});
test('find returning charts after a full seven-day absence',async()=>{
 const f=history();assert.equal((await f.open('open my returning charts today')).market,'xag');
});
test('look for repeated use in both seven-day windows',async()=>{
 const f=history();assert.equal((await f.open('open my steady charts')).market,'xau');
});
test('account isolation, exclusions and erasure apply to new chart lists',()=>{
 const f=history();f.ask('exclude gold from chart learning');assert.equal(f.ask('open my steady charts').steps,undefined);
 f.ask('forget habits');assert.equal(f.ask('open my new recurring charts').steps,undefined);
 const other=history();assert.ok(other.ask('open my steady charts').steps);
});
test('explain chart picks privately by distinct recorded dates and preserve selection',async()=>{
 const f=history();f.ask('show my frequent charts');const r=f.ask('explain chart pick 1');
 assert.ok(r.private);assert.match(r.text,/Gold 15m • 5 recorded days/);assert.deepEqual(f.calls,[]);
 assert.equal((await f.open('open chart pick 1')).market,'xau');
});
test('compare shared and exclusive chart dates without assuming simultaneous use',()=>{
 const f=history();f.ask('show my frequent charts');const r=f.ask('compare chart picks 1 and 2 by day');
 assert.ok(r.private);assert.match(r.text,/Shared recorded days: 2/);assert.match(r.text,/Only pick 1: 3 • only pick 2: 1/);
 assert.deepEqual(f.calls,[]);
});
test('retime individual displayed picks in user order',async()=>{
 const f=history();f.ask('show my frequent charts');const r=await f.open('open chart picks 3 and 1 on 1h and 4h');
 assert.deepEqual(r.list,[{k:'xag',tf:'1h'},{k:'xau',tf:'4h'}]);
});
test('prepare chosen panels with fresh readings only for those markets',async()=>{
 const f=history();f.ask('show my frequent charts');await f.open('prep chart picks 1 and 3 reading trend');
 assert.deepEqual(f.calls.slice(1),[{intent:'trend',market:'xau'},{intent:'trend',market:'xag'}]);
 assert.equal(f.calls[0].list.length,2);
});
test('invalid or expired pick requests do not open charts or expose dates',()=>{
 const f=history();f.ask('show my frequent charts');
 for(const q of ['open chart picks 1 and 2 on 1h and 4h and daily','prep chart pick 9','compare chart picks 1 and 1 by day'])assert.equal(f.ask(q).steps,undefined);
 f.ask('forget habits');assert.doesNotMatch(f.ask('explain chart pick 1').text,/Gold|2026/);assert.deepEqual(f.calls,[]);
});
test('filter chart records by interval and exact chart without renumbering',()=>{
 const f=history();f.ask('correct chart record 1 to 1h');
 const r=f.ask('chart history for 1h');assert.match(r.text,/1\. 2026-12-14 • Gold 1h/);assert.doesNotMatch(r.text,/15m/);
 assert.doesNotMatch(f.ask('chart history for gold 15m').text,/Gold 1h|Silver/);
});
test('review one calendar day across markets',()=>{
 const f=history();const r=f.ask('chart history on 2026-12-14');assert.ok(r.private);assert.match(r.text,/Gold/);assert.match(r.text,/Silver/);assert.doesNotMatch(r.text,/2026-12-26/);
 assert.match(f.ask('chart history on 2026-12-31').text,/valid date/);
});
test('recreate an eligible recorded day without feeding the history back into learning',async()=>{
 const f=history();const r=await f.open('reopen charts on yesterday');assert.deepEqual(r.list.map(p=>p.k),['xau','eurusd']);
 f.ask('exclude gold from chart learning');assert.equal((await f.open('reopen charts on today')).market,'xag');
});
test('compare nonconsecutive records across dates in exact user order',async()=>{
 const f=history();const r=await f.open('compare chart records 4, 2 and 1');
 assert.deepEqual(r.list.map(p=>p.k),['eurusd','xag','xau']);
 for(const cmd of ['compare chart records 1 and 3','compare chart records 1 and 99'])assert.equal(f.ask(cmd).steps,undefined);
});
test('correct learned market or interval without changing the date or duplicating observations',()=>{
 const f=history();f.ask('show my frequent charts');assert.match(f.ask('correct chart record 1 to silver').text,/unchanged/);
 assert.match(f.ask('correct chart record 1 to EURUSD 4h').text,/2026-12-14/);assert.match(f.ask('chart history for EURUSD 4h').text,/1\. 2026-12-14/);
 assert.equal(f.ask('open chart pick 1').steps,undefined);
 f.ask('exclude silver from chart learning');assert.match(f.ask('correct chart record 1 to silver 4h').text,/excluded/);
});
test('preview and apply a batch chart correction without changing the page',()=>{
 const f=history();const r=f.ask('preview chart correction for records 1 and 3 to 4h');
 assert.ok(r.private);assert.match(r.text,/Gold 15m → Gold 4h/);assert.doesNotMatch(f.ask('show chart history').text,/4h/);
 assert.match(f.ask('apply chart correction').text,/Corrected 2/);assert.equal(f.ask('chart history for 4h').text.split('\n').length,2);assert.deepEqual(f.calls,[]);
});
test('reject any bulk correction that would collide and clear prior pending correction',()=>{
 const f=history();f.ask('preview chart correction for record 3 to 4h');
 assert.match(f.ask('preview chart correction for records 1 and 3 to silver').text,/duplicate/);
 assert.match(f.ask('apply chart correction').text,/No recent/);assert.doesNotMatch(f.ask('show chart history').text,/4h/);
});
test('undo and redo a correction without rolling back unrelated learning',()=>{
 const f=history();f.ask('correct chart record 1 to 4h');f.ask('add goal collect notes');f.ask('undo chart correction');
 assert.doesNotMatch(f.ask('show chart history').text,/4h/);f.ask('redo chart correction');assert.match(f.ask('show chart history').text,/Gold 4h/);assert.match(f.ask('my goals').text,/collect notes/);
});
test('review current correction state and cancel without committing',()=>{
 const f=history();f.ask('preview chart correction for records 1 and 3 to 1h');assert.match(f.ask('review chart correction').text,/Pending correction/);
 f.ask('cancel chart correction');f.ask('apply chart correction');assert.doesNotMatch(f.ask('show chart history').text,/1h/);
});
test('history deletion, learning exclusions and original expiry prevent stale restoration',()=>{
 for(const cmd of ['forget habits','exclude gold from chart learning','remove chart record 2','expire']){
  const f=history();f.ask('correct chart record 1 to 4h');
  if(cmd==='expire')f.advance(120000);else f.ask(cmd);
  assert.match(f.ask('undo chart correction').text,/No recent/,cmd);
 }
});
test('list and open only eligible panels from the selected mistake date',async()=>{
 const f=history();const r=f.ask('show charts for mistake 1');assert.ok(r.private);
 assert.match(r.text,/1\. Gold 15m/);assert.match(r.text,/2\. Silver 15m/);assert.doesNotMatch(r.text,/private test label/);
 assert.deepEqual((await f.open('open charts for mistake 1')).list.map(p=>p.k),['xau','xag']);
 f.ask('exclude silver from chart learning');assert.equal((await f.open('open charts for mistake 1')).market,'xau');
});
test('compare repeated same-day chart use against recorded days for that label',()=>{
 const f=history();const r=f.ask('show recurring charts for mistake 1');assert.ok(r.private);assert.match(r.text,/Gold 15m • 3 of 3 logged days • 5 chart days overall/);
 assert.match(r.text,/Silver 15m • 2 of 3/);assert.doesNotMatch(r.text,/EUR|private test label/);
});
test('preview historical chart replay with optional lead time and no immediate edits',async()=>{
 const f=history();const plan=f.ask('preview replay for chart record 1 from 2 days earlier');
 const r=await f.run(plan.steps);assert.match(r.text,/2026-12-12/);assert.deepEqual(f.calls,[]);
 await f.run(T.plan('apply chart setup'));assert.deepEqual(f.calls[0].list,[{k:'xau',tf:'15m'}]);assert.equal(f.calls[1].days,14);
});
test('replay mistake dates only with an unambiguous same-day chart and no private labels in actions',async()=>{
 const f=history();assert.equal(f.ask('preview replay for mistake 1').steps,undefined);
 assert.equal(f.ask('preview replay for mistake 1 on chart record 3').steps,undefined);
 const r=f.ask('preview replay for mistake 1 on chart record 2');assert.doesNotMatch(JSON.stringify(r.steps),/private test label/);
 assert.match((await f.run(r.steps)).text,/2026-12-14/);await f.run(T.plan('apply chart setup'));assert.equal(f.calls[1].market,'xag');
 assert.equal(f.ask('preview replay for mistake 2').steps[0].steps[0].market,'xau');
});
test('edited history previews expire after correction, exclusion or forgetting',async()=>{
 for(const cmd of ['correct chart record 1 to 4h','exclude gold from chart learning','forget habits']){
  const f=history();await f.run(f.ask('preview replay for chart record 1').steps);await f.run(T.plan('edit chart setup: append add RSI'));
  f.ask(cmd);const r=await f.run(T.plan('apply chart setup'));assert.equal(r.ok,false);assert.match(r.text,/source records/);assert.deepEqual(f.calls,[]);
 }
});
test('forgetting mistakes blocks a pending mistake replay even with intact chart records',async()=>{
 const f=history();await f.run(f.ask('preview replay for mistake 2').steps);f.ask('forget mistakes');
 assert.equal((await f.run(T.plan('apply chart setup'))).ok,false);assert.deepEqual(f.calls,[]);
});
test('history replay cannot be repeated through again',async()=>{
 const f=history();await f.run(f.ask('preview replay for chart record 1').steps);await f.run(T.plan('apply chart setup'));
 const n=f.calls.length;await f.run(T.plan('again'));assert.equal(f.calls.length,n);
});
test('review multiple historical replays in order with explicit exits and a pause',async()=>{
 const f=history();const r=await f.run(f.ask('preview replays for chart records 2 and 4').steps);
 assert.match(r.text,/2\. Exit replay/);assert.equal((await f.run(T.plan('apply chart setup'))).ok,false);assert.deepEqual(f.calls,[]);
 await f.run(T.plan('apply next chart step'));assert.equal(f.calls.at(-1).market,'xag');
 await f.run(T.plan('apply chart setup'));assert.equal(f.calls[2].off,true);assert.equal(f.calls.at(-1).market,'eurusd');
});
test('history-bound previews cannot be revived by copying their action data',async()=>{
 const f=history();const plan=structuredClone(f.ask('preview replay for chart record 1').steps);
 assert.equal((await f.run(plan)).ok,false);assert.deepEqual(f.calls,[]);
});
test('numbered partial apply cannot bypass the one replay pause',async()=>{
 const f=history();await f.run(f.ask('preview replays for chart records 1 and 4').steps);
 const r=await f.run(T.plan('apply chart setup through step 3'));assert.equal(r.ok,false);assert.deepEqual(f.calls,[]);
 assert.ok((await f.run(T.plan('apply next replay'))).ok);
});
test('advance one replay at a time, exiting the prior replay and leaving the next pending',async()=>{
 const f=history();await f.run(f.ask('preview replays for chart records 2, 1 and 4').steps);
 for(const k of ['xag','xau','eurusd']){
  await f.run(T.plan('apply next replay'));assert.equal(f.calls.at(-1).market,k);
 }
 assert.equal(f.calls.filter(s=>s.off).length,2);
});
test('add the same indicator set to each replay before advancing',async()=>{
 const f=history();await f.run(f.ask('preview replays for chart records 2 and 4').steps);
 await f.run(T.plan('edit chart setup: add to each replay EMA 20/50'));assert.deepEqual(f.calls,[]);
 for(let i=0;i<2;i++){
  await f.run(T.plan('apply next replay'));assert.deepEqual(f.calls.at(-1).list.map(x=>x.n),[20,50]);
 }
});
test('sort complete replay blocks while keeping studies with their original chart',async()=>{
 const f=history();await f.run(f.ask('preview replays for chart records 4 and 1').steps);
 await f.run(T.plan('edit chart setup: insert before step 2: add RSI'));
 await f.run(T.plan('edit chart setup: sort replays oldest first'));
 await f.run(T.plan('apply next replay'));assert.equal(f.calls.at(-1).market,'xau');
 await f.run(T.plan('apply next replay'));assert.equal(f.calls.at(-1).do,'ind');assert.equal(f.calls.at(-2).market,'eurusd');
});
test('select latest matching recorded replay dates with no silent truncation',async()=>{
 const f=history();const r=await f.run(f.ask('preview last 3 replays for gold 15m').steps);
 assert.match(r.text,/2026-12-26[\s\S]+2026-12-25[\s\S]+2026-12-22/);assert.deepEqual(f.calls,[]);
 assert.equal(f.ask('preview last 3 replays for silver 15m').steps,undefined);
});
async function editSeries(command){
 const f=history();await f.run(f.ask('preview replays for chart records 1, 2 and 3').steps);
 await f.run(T.plan('edit chart setup: add to each replay RSI'));
 const r=await f.run(T.plan('edit chart setup: '+command));assert.deepEqual(f.calls,[]);return {f,r};
}
test('filter complete replay groups by market, preserving attached studies',async()=>{
 const {f,r}=await editSeries('keep replays for gold');assert.ok(r.ok);assert.doesNotMatch(r.text,/Silver/);
 for(let i=0;i<2;i++)await f.run(T.plan('apply next replay'));
 assert.deepEqual(f.calls.filter(x=>x.do==='replay'&&!x.off).map(x=>x.market),['xau','xau']);assert.equal(f.calls.filter(x=>x.do==='ind').length,2);
});
test('skip a replay after staging without losing the pending exit',async()=>{
 const f=history();await f.run(f.ask('preview replays for chart records 1, 2 and 4').steps);
 await f.run(T.plan('apply next replay'));await f.run(T.plan('edit chart setup: skip next replay'));
 await f.run(T.plan('apply next replay'));assert.equal(f.calls[2].off,true);assert.equal(f.calls.at(-1).market,'eurusd');
});
test('shift an entire recorded series earlier while preserving spacing',async()=>{
 const {f,r}=await editSeries('give replays 3 days lead time');assert.match(r.text,/2026-12-11[\s\S]+2026-12-14/);
 await f.run(T.plan('apply next replay'));assert.equal(f.calls[1].days,15);
 assert.equal((await editSeries('give replays 999 days lead time')).r.ok,false);
});
test('assign a different interval per replay without changing its market or date',async()=>{
 const {f,r}=await editSeries('set replay intervals to 1h, 4h and daily');assert.ok(r.ok);
 for(let i=0;i<3;i++)await f.run(T.plan('apply next replay'));
 assert.deepEqual(f.calls.filter(x=>x.do==='replay'&&!x.off).map(x=>[x.frame,x.days]),[['1h',12],['4h',12],['1d',9]]);
 assert.equal((await editSeries('set replay intervals to 1h and 4h')).r.ok,false);
});
test('revalidate historical source after asynchronous chart selection',async()=>{
 const f=history(),calls=[],env={now:Date.now,load:()=>({}),alerts:()=>[],onDesk:()=>true,snap:()=>JSON.stringify(calls),desk:s=>{calls.push(s);f.ask('forget habits');return 'OK'}};
 env.now=()=>new Date(2026,11,26,12).getTime();
 await T.run(f.ask('preview replay for chart record 1').steps,env);
 const r=await T.run(T.plan('apply chart setup'),env);assert.equal(r.ok,false);assert.deepEqual(calls.map(s=>s.do),['charts']);
});
function learner(){
 let now=new Date(2026,11,12,12).getTime();const map=new Map(),store=()=>({getItem:k=>map.get(k),setItem:(k,v)=>map.set(k,v),removeItem:k=>map.delete(k)});
 const b=T.brain('a',store,store,()=>now);
 const ask=q=>b.respond(q);ask('learn my habits');
 return {ask,observe:s=>b.observe(s),record:q=>b.observe(T.plan(q)),next:()=>now+=86400000,stored:()=>[...map.values()].join('')};
}
test('learn every explicitly selected comparison chart once per recorded day',()=>{
 const f=learner();f.record('compare gold and silver each on 15m and 1h');f.record('open gold 15m');
 assert.equal(f.ask('show chart history').text.split('\n').length,4);
 f.ask('exclude gold from chart learning');f.next();f.record('compare gold 1h and silver 15m');
 assert.equal(f.ask('show chart history').text.split('\n').length,5);
});
test('learn named indicator and drawing chart targets without storing prices or studies',()=>{
 const f=learner();f.record('add EMA 83 to gold 1h');f.record('draw level at 37.12345 on silver 15m');
 assert.match(f.ask('show chart history').text,/Gold 1h/);assert.match(f.ask('show chart history').text,/Silver 15m/);
 assert.doesNotMatch(f.stored(),/37\.12345|"ema"/);
});
test('learned comparisons and reopening numbered records do not reinforce themselves',()=>{
 const f=learner();for(let i=0;i<2;i++){f.record('compare gold 1h and silver 15m');f.next();}
 f.observe(f.ask('open my frequent charts').steps);f.observe(f.ask('reopen chart record 1').steps);
 assert.equal(f.ask('show chart history').text.split('\n').length,4);
});
test('compare markets using each independently learned leading interval',async()=>{
 const f=learner();for(let i=0;i<2;i++){f.record('compare gold 1h and silver 15m');f.next();}
 const r=f.ask('compare silver and gold on my most used intervals'),calls=[];
 await T.run(r.steps,{now:Date.now,onDesk:()=>true,load:()=>({}),alerts:()=>[],snap:()=>JSON.stringify(calls),desk:s=>{calls.push(s);return 'OK'}});
 assert.deepEqual(calls[0].list,[{k:'xag',tf:'15m'},{k:'xau',tf:'1h'}]);
});
test('ambiguous or insufficient leaders never open a partial comparison',()=>{
 const f=learner();for(let i=0;i<2;i++){f.record('compare gold 15m and gold 1h');f.next();}
 const r=f.ask('compare gold and silver on my most used intervals');assert.match(r.text,/ties/);assert.match(r.text,/two distinct days/);assert.equal(r.steps,undefined);
});
function ambiguous(){
 const f=learner();for(let i=0;i<2;i++){f.record('compare gold 15m and gold 1h and silver 4h');f.next();}
 f.ask('compare gold and silver and EURUSD on my most used intervals');return f;
}
test('resolve missing intervals over multiple turns, preserving panel order and requiring explicit open',async()=>{
 const f=ambiguous();assert.match(f.ask('review pending charts').text,/Silver • 4h/);
 f.ask('set pending interval for gold to 1h');assert.equal(f.ask('open pending charts').steps,undefined);
 assert.equal(f.ask('set pending interval for EURUSD to daily').steps,undefined);
 const calls=[];await T.run(f.ask('open pending charts').steps,{now:Date.now,onDesk:()=>true,load:()=>({}),alerts:()=>[],snap:()=>JSON.stringify(calls),desk:s=>{calls.push(s);return 'OK'}});
 assert.deepEqual(calls[0].list.map(p=>p.tf),['1h','4h','1d']);assert.equal(f.ask('open pending charts').steps,undefined);
});
test('fill missing intervals without replacing learned ones',()=>{
 const f=ambiguous();f.ask('fill missing intervals with 5m');assert.deepEqual(f.ask('open pending charts').steps[0].list.map(p=>p.tf),['5m','4h','5m']);
});
test('drop unresolved markets and retain the single resolved chart',()=>{
 const f=ambiguous();f.ask('drop pending market EURUSD');f.ask('drop pending market gold');
 assert.equal(f.ask('open pending charts').steps[0].market,'xag');
});
test('review, cancel and expire pending choices without changing preferences',()=>{
 for(const action of ['cancel pending charts','exclude silver from chart learning','forget habits','expire']){
  const f=ambiguous();f.ask('fill missing intervals with 5m');if(action==='expire'){f.next();}else f.ask(action);
  assert.equal(f.ask('open pending charts').steps,undefined);
 }
});
test('invalid interval choices keep the draft and never add an unrequested panel',()=>{
 const f=ambiguous();f.ask('set pending interval for gold to 2h');f.ask('set pending interval for bitcoin to 1h');
 const r=f.ask('review pending charts');assert.ok(r.private);assert.match(r.text,/Gold • needs interval/);assert.doesNotMatch(r.text,/Bitcoin/);
});
test('choose the interval shared on the most distinct dates by every requested market',()=>{
 const f=learner();for(let i=0;i<3;i++){f.record('compare gold 1h and silver 4h');if(i<2)f.record('compare gold 15m and silver 15m');f.next();}
 const r=f.ask('compare silver and gold on my most common shared interval');
 assert.deepEqual(r.steps[0].list,[{k:'xag',tf:'15m'},{k:'xau',tf:'15m'}]);
});
test('shared interval requires overlap, not just separate frequency',()=>{
 const f=learner();for(const k of ['gold','gold','silver','silver']){f.record('open '+k+' 1h');f.next();}
 assert.equal(f.ask('compare silver and gold on my most common shared interval').steps,undefined);
});
test('use each markets latest recorded day and ask when its timeframes tie',()=>{
 const f=learner();f.record('open silver 4h');f.next();f.record('open gold 1h');
 assert.deepEqual(f.ask('compare gold and silver on my latest recorded intervals').steps[0].list.map(p=>p.tf),['1h','4h']);
 f.record('open gold 15m');assert.equal(f.ask('compare gold and silver on my latest recorded intervals').steps,undefined);
});
test('recent window adapts to new usage before it dominates the full history',()=>{
 const f=learner();for(const tf of ['1h','1h','1h','5m','5m']){f.record('open gold '+tf);f.next();}
 assert.equal(f.ask('open gold on my most used intervals over the last 3 days').steps[0].frame,'5m');
 assert.equal(f.ask('open gold on my most used intervals').steps[0].frame,'1h');
});
test('weekday selection uses prior matching weekdays only',()=>{
 const f=learner();for(let i=0;i<14;i++){f.record('open gold '+(i%7===0?'1h':'15m'));f.next();}
 f.record('open gold 5m');assert.equal(f.ask('open gold on my most used intervals for this weekday').steps[0].frame,'1h');
});
test('prepare learned comparison and request fresh readings in order',async()=>{
 const f=history(),p=f.ask('prep silver and gold on my most used intervals');
 await f.run(p.steps);assert.deepEqual(f.calls[0].list.map(x=>x.k),['xag','xau']);
 assert.deepEqual(f.calls.slice(1).map(s=>s.intent),['trend','news','trend','news']);
});
test('resume a preparation after resolving intervals, selecting only fresh price reads',async()=>{
 const f=ambiguous();f.ask('prep gold and silver on my most used intervals');
 assert.equal(f.ask('prep pending charts').steps,undefined);
 assert.match(f.ask('fill missing intervals with 1h').text,/prep pending charts/);
 const r=f.ask('prep pending charts reading price'),calls=[];
 const env={now:Date.now,onDesk:()=>true,load:()=>({}),alerts:()=>[],snap:()=>JSON.stringify(calls),desk:s=>{calls.push(s);return 'OK'},ask:a=>{calls.push(a);return 'fresh'}};
 await T.run(r.steps,env);assert.deepEqual(calls[0].list.map(s=>s.tf),['1h','4h']);assert.deepEqual(calls.slice(1).map(s=>s.intent),['price','price']);
});
test('review individual timeframe evidence within the original selection window',()=>{
 const f=learner();f.record('open gold 4h');f.next();f.record('open gold 15m');f.next();
 f.ask('compare gold and silver on my most used intervals over the last 2 days');
 const r=f.ask('explain pending intervals for gold');assert.ok(r.private);assert.match(r.text,/15m/);assert.doesNotMatch(r.text,/4h/);
 assert.match(f.ask('explain pending intervals for silver').text,/No matching/);
});
test('add one explicit market without reopening the selection or exceeding four panels',()=>{
 const f=ambiguous();f.ask('add pending chart GBPUSD 1h');f.ask('add pending chart USDJPY 4h');f.ask('fill missing intervals with 15m');
 const rows=f.ask('open pending charts').steps[0].list;
 assert.equal(rows.length,4);assert.equal(rows[3].tf,'1h');assert.equal(new Set(rows.map(x=>x.k)).size,4);
});
test('undo and redo a multi-row fallback before opening the comparison',()=>{
 const f=ambiguous();f.ask('fill missing intervals with 1h');
 assert.match(f.ask('undo pending chart edit').text,/needs interval/);
 assert.equal(f.ask('open pending charts').steps,undefined);
 f.ask('redo pending chart edit');assert.deepEqual(f.ask('open pending charts').steps[0].list.map(x=>x.tf),['1h','4h','1h']);
});
test('new pending choices invalidate the redo branch and leave chart history untouched',()=>{
 const f=ambiguous(),before=f.ask('show chart history').text;
 f.ask('drop pending market gold');f.ask('undo pending chart edit');f.ask('set pending interval for gold to 4h');
 assert.match(f.ask('redo pending chart edit').text,/No matching/);assert.equal(f.ask('show chart history').text,before);
});
test('convert learned chart groups into an editable preview before opening them',async()=>{
 const f=history();const p=f.ask('preview my frequent charts');await f.run(p.steps);
 await f.run(T.plan('edit chart setup: remove panel 2'));assert.deepEqual(f.calls,[]);
 await f.run(T.plan('apply chart setup'));assert.deepEqual(f.calls[0].list.map(p=>p.k),['xau','xag']);
});
test('combine displayed picks with studies and explicit intervals before applying',async()=>{
 const f=history();f.ask('show my frequent charts');const p=f.ask('preview chart picks 3 and 1 on 1h and 4h with RSI 14');
 assert.ok((await f.run(p.steps)).ok);assert.deepEqual(f.calls,[]);await f.run(T.plan('apply chart setup'));
 assert.deepEqual(f.calls[0].list.map(p=>p.tf),['1h','4h']);assert.equal(f.calls[1].list[0].t,'rsi');
});
test('changed rankings invalidate the preview even after editing',async()=>{
 const f=history();await f.run(f.ask('preview my frequent charts').steps);await f.run(T.plan('edit chart setup: append add RSI'));
 f.ask('forget habits');assert.equal((await f.run(T.plan('apply chart setup'))).ok,false);assert.deepEqual(f.calls,[]);
});
test('transfer a fully clarified comparison into a single editable plan',()=>{
 const f=ambiguous();assert.equal(f.ask('preview pending charts').steps,undefined);f.ask('fill missing intervals with 1h');
 const r=f.ask('preview pending charts');assert.equal(r.steps[0].do,'setupPreview');assert.equal(r.steps[0].steps[0].list.length,3);
 assert.equal(f.ask('open pending charts').steps,undefined);
});
test('contrast latest interval against most frequently used, skipping duplicate panels',()=>{
 const f=learner();for(let i=0;i<3;i++){f.record('open gold 1h');f.next();}
 assert.match(f.ask('compare latest vs most used interval for gold').text,/match/);
 f.record('open gold 5m');const r=f.ask('compare latest vs most used interval for gold');
 assert.deepEqual(r.steps[0].list.map(x=>x.tf),['5m','1h']);
});
test('link a goal to a specific chart, protecting old choices until explicit replacement',()=>{
 const f=history();f.ask('add goal Review charts');f.ask('link chart for goal 1 to gold 15m');
 assert.match(f.ask('link chart for goal 1 to silver 1h').text,/already uses/);
 assert.match(f.ask('show chart for goal 1').text,/Gold 15m/);
 f.ask('replace chart for goal 1 with silver 1h');assert.match(f.ask('show chart for goal 1').text,/Silver 1h/);
 f.ask('unlink chart for goal 1');assert.equal(f.ask('open chart for goal 1').steps,undefined);
});
test('open a linked chart through goal focus after renaming without exposing goal text',async()=>{
 const f=history();f.ask('add goal private focus');f.ask('link chart for goal 1 to gold 4h');f.ask('rename goal 1 confidential');
 f.ask('discuss goal 1');const r=f.ask('open chart for this goal');assert.doesNotMatch(JSON.stringify(r.steps),/confidential/);
 await f.run(r.steps);assert.deepEqual(f.calls,[{market:'xau',frame:'4h'}]);assert.match(f.ask('progress for goal 1').text,/No days logged/);
});
test('prepare a linked chart with fresh readings without marking progress',async()=>{
 const f=history();f.ask('add goal daily review');f.ask('link chart for goal 1 to silver 1h');await f.open('prep chart for goal 1');
 assert.deepEqual(f.calls.map(s=>s.do||s.intent||s.market),['xag','mark','trend','news']);assert.match(f.ask('progress for goal 1').text,/No days logged/);
});
test('compare charts in requested goal order, rejecting missing and duplicate selections',async()=>{
 const f=history();f.ask('add goal one');f.ask('add goal two');f.ask('link chart for goal 1 to gold 15m');
 assert.equal(f.ask('compare charts for goals 2 and 1').steps,undefined);f.ask('link chart for goal 2 to silver 4h');
 assert.deepEqual((await f.open('compare charts for goals 2 and 1')).list.map(p=>p.k),['xag','xau']);
 f.ask('complete goal 2');assert.equal(f.ask('compare charts for goals 2 and 1').steps,undefined);
});
test('report recorded goal and chart overlap without conflating the two',()=>{
 const f=history();f.ask('add goal focus');f.ask('link chart for goal 1 to gold 15m');f.ask('worked on goal 1');
 assert.match(f.ask('review chart for goal 1').text,/1 of 1 logged goal days/);f.ask('exclude gold from chart learning');
 assert.match(f.ask('review chart for goal 1').text,/excluded/);
});
test('suggest recurring goal-day charts using distinct dates without changing links',()=>{
 const f=learner();f.ask('add goal focus');
 for(let i=0;i<2;i++){f.record('compare gold 1h and silver 4h');f.ask('worked on goal 1');f.next();}
 f.ask('exclude gold from chart learning');const r=f.ask('suggest charts for goal 1');
 assert.ok(r.private);assert.match(r.text,/Silver 4h • 2 of 2 goal days/);assert.doesNotMatch(r.text,/Gold/);
 assert.equal(f.ask('open chart for goal 1').steps,undefined);
});
test('distinguish today’s chart requests from confirmed goal activity',()=>{
 const f=history();f.ask('add goal focus');f.ask('link chart for goal 1 to gold 15m');
 assert.match(f.ask('which goal charts did i open today').text,/no progress logged/);
 f.ask('worked on goal 1');assert.match(f.ask('which goal charts did i open today').text,/15m • progress logged/);
});
test('review upcoming linked charts in deadline order and collapse duplicate selections',async()=>{
 const f=history();for(let i=1;i<=3;i++){f.ask('add goal project '+i);f.ask('link chart for goal '+i+' to '+(i===2?'silver 1h':'gold 15m'));f.ask('set deadline for goal '+i+' 2026-12-'+(i===2?'26':'27'));}
 const r=await f.open('open charts for goals due this week');assert.deepEqual(r.list.map(x=>x.k),['xag','xau']);
 assert.equal((await f.open('open charts for goals due today')).market,'xag');
});
test('do not silently skip unresolved links in an overdue selection',async()=>{
 const f=history();for(let i=1;i<=2;i++){f.ask('add goal project '+i);f.ask('set deadline for goal '+i+' 2026-12-25');}
 f.ask('link chart for goal 1 to gold 1h');assert.equal(f.ask('open charts for overdue goals').steps,undefined);
 f.ask('link chart for goal 2 to silver 4h');await f.open('prep charts for overdue goals');assert.equal(f.calls[0].list.length,2);
});
test('weekly attention charts exclude already logged and unreachable targets',async()=>{
 const f=history();for(let i=1;i<=3;i++){f.ask('add goal project '+i);f.ask('discuss goal '+i);f.ask('aim for '+i+' days a week on this goal');}
 f.ask('link chart for goal 2 to silver 1h');assert.equal((await f.open('open charts for weekly targets needing today')).market,'xag');
 f.ask('worked on goal 2');assert.equal(f.ask('open charts for weekly targets needing today').steps,undefined);
});
function linkedGoals(){
 const f=history();f.ask('add goal private example');f.ask('add goal second');f.ask('link chart for goal 1 to gold 15m');f.ask('link chart for goal 2 to silver 1h');return f;
}
test('preview linked goals with studies without including labels or touching controls',async()=>{
 const f=linkedGoals(),p=f.ask('preview charts for goals 2 and 1 with RSI 14');
 assert.doesNotMatch(JSON.stringify(p),/private example/);assert.ok((await f.run(p.steps)).ok);assert.deepEqual(f.calls,[]);
 await f.run(T.plan('apply chart setup'));assert.deepEqual(f.calls[0].list.map(r=>r.k),['xag','xau']);assert.equal(f.calls[1].list[0].t,'rsi');
});
test('test alternative intervals without replacing goal links',async()=>{
 const f=linkedGoals();await f.run(f.ask('preview charts for goals 1 and 2 on 1h and 4h').steps);
 await f.run(T.plan('apply chart setup'));assert.deepEqual(f.calls[0].list.map(r=>r.tf),['1h','4h']);assert.match(f.ask('show chart for goal 1').text,/15m/);
 assert.equal(f.ask('preview charts for goals 1 and 1 on 1h').steps,undefined);
});
test('link changes invalidate edited previews',async()=>{
 const f=linkedGoals();await f.run(f.ask('preview chart for goal 1').steps);await f.run(T.plan('edit chart setup: append add RSI'));
 f.ask('unlink chart for goal 1');assert.equal((await f.run(T.plan('apply chart setup'))).ok,false);assert.deepEqual(f.calls,[]);
});
test('goal replays require a shared date and remain bound to chart history',async()=>{
 const f=linkedGoals();const q='preview last 1 replay for goal 1';assert.equal(f.ask(q).steps,undefined);
 f.ask('worked on goal 1');assert.equal(f.ask('preview last 2 replays for goal 1').steps,undefined);
 const p=f.ask(q);assert.equal(p.steps[0].steps[0].date,'2026-12-26');assert.ok((await f.run(p.steps)).ok);
 f.ask('exclude gold from chart learning');assert.equal((await f.run(T.plan('apply chart setup'))).ok,false);assert.deepEqual(f.calls,[]);
});
test('review all three date groups for a label and one interval privately',()=>{
 const f=history(),r=f.ask('review dates for mistake 1 on silver 15m');
 assert.ok(r.private);assert.match(r.text,/Both recorded • 2026-12-26, 2026-12-14/);assert.match(r.text,/Label without chart record • 2026-12-17/);
 assert.match(r.text,/Chart without that label • none/);assert.doesNotMatch(r.text,/private test label/);
});
test('queue recurring mistake dates on a specified chart, skipping unrelated days',async()=>{
 const f=history(),p=f.ask('preview last 2 replays for mistake 1 on gold 15m');
 assert.deepEqual(p.steps[0].steps.filter(r=>r.date).map(r=>r.date),['2026-12-26','2026-12-17']);
 assert.doesNotMatch(JSON.stringify(p),/private test label/);await f.run(p.steps);await f.run(T.plan('apply next replay'));
 assert.equal(f.calls.at(-1).date,'2026-12-26');
});
test('paired replay uses nearest earlier observation without the same label then the specific entry date',async()=>{
 const f=history(),q='preview paired replays for mistake 3 on gold 15m',p=f.ask(q);
 assert.deepEqual(p.steps[0].steps.filter(r=>r.date).map(r=>r.date),['2026-12-25','2026-12-26']);
 assert.equal(f.ask('preview paired replays for mistake 1 on gold 15m').steps,undefined);
 await f.run(p.steps);f.ask('correct mistake 3 rush');assert.equal((await f.run(T.plan('apply next replay'))).ok,false);assert.deepEqual(f.calls,[]);
});
test('exclude markets and reject insufficient matching dates before replay',()=>{
 const f=history(),q='preview last 3 replays for mistake 1 on silver 15m';
 assert.match(f.ask(q).text,/Available: 2/);f.ask('exclude silver from chart learning');assert.match(f.ask(q).text,/eligible/);
});
test('single mistake replay expires after relabeling the same entry without changing its date',async()=>{
 const f=history();await f.run(f.ask('preview replay for mistake 2').steps);f.ask('correct mistake 2 rush');
 assert.equal((await f.run(T.plan('apply chart setup'))).ok,false);assert.deepEqual(f.calls,[]);
});
async function expandReplay(command){
 const f=history();await f.run(f.ask('preview replay for chart record 1').steps);
 await f.run(T.plan('edit chart setup: add to each replay RSI'));
 const r=await f.run(T.plan('edit chart setup: expand replay across '+command));assert.deepEqual(f.calls,[]);return {r,f};
}
test('compare a single recorded date across intervals with attached indicators, one replay at a time',async()=>{
 const {f,r}=await expandReplay('intervals 15m, 1h and 4h');assert.ok(r.ok,r.text);
 assert.equal((await f.run(T.plan('apply chart setup'))).ok,false);
 for(let i=0;i<3;i++)await f.run(T.plan('apply next replay'));
 assert.deepEqual(f.calls.filter(x=>x.do==='replay'&&!x.off).map(x=>[x.frame,x.days]),[['15m',12],['1h',12],['4h',12]]);
 assert.equal(f.calls.filter(x=>x.do==='ind').length,3);
});
test('compare markets at the same historical start and interval',async()=>{
 const {f,r}=await expandReplay('markets silver and gold');assert.ok(r.ok,r.text);
 for(let i=0;i<2;i++)await f.run(T.plan('apply next replay'));
 assert.deepEqual(f.calls.filter(x=>x.do==='replay'&&!x.off).map(x=>[x.market,x.frame,x.days]),[['xag','15m',12],['xau','15m',12]]);
});
test('reject duplicate targets, unknown markets and overlong grids',async()=>{
 for(const spec of ['markets gold and xau','markets silver and unknown','intervals 1m, 5m, 15m, 1h and 4h'])assert.equal((await expandReplay(spec)).r.ok,false);
});
test('attach studies to a particular replay and preserve them when manually reordering',async()=>{
 const {f,r}=await editSeries('add to replay 2 EMA 20/50');assert.ok(r.ok,r.text);
 const order=await f.run(T.plan('edit chart setup: order replays 2, 3 and 1'));assert.ok(order.ok,order.text);
 await f.run(T.plan('apply next replay'));assert.deepEqual(f.calls.at(-1).list.map(x=>x.n),[20,50]);
 await f.run(T.plan('apply next replay'));assert.equal(f.calls.at(-1).list[0].t,'rsi');
 assert.deepEqual(f.calls.filter(x=>x.do==='replay'&&!x.off).map(x=>[x.market,x.days]),[['xag',12],['xau',9]]);
});
test('order requires each pending replay exactly once',async()=>{
 for(const order of ['1 and 2','2, 2 and 1','1, 4 and 2'])assert.equal((await editSeries('order replays '+order)).r.ok,false);
});
test('review remaining replay numbers, completed starts and original deadline without advancing',async()=>{
 const {f}=await editSeries('add to replay 2 EMA 20');await f.run(T.plan('apply next replay'));f.advance(15000);
 const n=f.calls.length,r=await f.run(T.plan('show replay progress'));assert.match(r.text,/1 started • 2 pending • 105 seconds left/);
 assert.match(r.text,/exits the current replay first/);assert.match(r.text,/1\. Replay from 2026-12-14 on Silver/);assert.equal(f.calls.length,n);
 f.advance(105000);assert.equal((await f.run(T.plan('apply next replay'))).ok,false);
});
test('compare shared and additional pending study settings without changing the preview',async()=>{
 const {f}=await editSeries('add to replay 2 EMA 20/50');const r=await f.run(T.plan('compare replay studies'));
 assert.match(r.text,/every replay • RSI/);assert.match(r.text,/Replay 2 extras • EMA 20, EMA 50/);assert.deepEqual(f.calls,[]);
});
test('copy one full study sequence over other queued studies and advance normally',async()=>{
 const {f}=await editSeries('add to replay 2 EMA 20/50');
 const r=await f.run(T.plan('edit chart setup: match studies to replay 2'));assert.ok(r.ok,r.text);
 assert.match((await f.run(T.plan('compare replay studies'))).text,/every replay • RSI, EMA 20, EMA 50/);
 await f.run(T.plan('apply next replay'));assert.deepEqual(f.calls.at(-1).list.map(x=>x.n),[20,50]);
});
test('remove queued studies from one replay without sending indicator removal commands',async()=>{
 const {f,r}=await editSeries('clear studies from replay 1');assert.ok(r.ok,r.text);
 await f.run(T.plan('apply next replay'));assert.equal(f.calls.at(-1).do,'replay');
 await f.run(T.plan('apply next replay'));assert.equal(f.calls.at(-1).list[0].t,'rsi');assert.ok(!f.calls.some(x=>x.do==='unind'));
});
test('recheck a goal link between asynchronous chart selection and indicator application',async()=>{
 const f=linkedGoals(),calls=[],env={now:Date.now,load:()=>({}),alerts:()=>[],onDesk:()=>true,snap:()=>JSON.stringify(calls),
 chart:async()=>{calls.push('chart');f.ask('unlink chart for goal 1');return 'OK'},desk:s=>{calls.push(s);return 'OK'}};
 await T.run(f.ask('preview chart for goal 1 with RSI').steps,env);
 const r=await T.run(T.plan('apply chart setup'),env);assert.equal(r.ok,false);assert.deepEqual(calls,['chart']);
});
test('expired replay cannot start after a slow chart switch',async()=>{
 const f=history(),calls=[];let t=new Date(2026,11,26,12).getTime();
 const env={now:()=>t,load:()=>({}),alerts:()=>[],onDesk:()=>true,snap:()=>JSON.stringify(calls),desk:async s=>{calls.push(s);t+=120000;return 'OK'}};
 await T.run(f.ask('preview replay for chart record 1').steps,env);
 const r=await T.run(T.plan('apply next replay'),env);assert.equal(r.ok,false);assert.deepEqual(calls.map(s=>s.do),['charts']);
});
test('history shortcuts cannot repopulate an erased selection through again or same setup',async()=>{
 for(const command of ['reopen chart record 1','open my frequent charts']){
  const f=history();await f.open(command);const n=f.calls.length;f.ask('forget habits');
  await f.run(T.plan('again'));assert.equal(f.calls.length,n);assert.equal((await f.run(T.plan('same setup on silver'))).ok,false);
 }
});
test('direct numbered reopen honors market exclusions while allowing named chart requests',async()=>{
 const f=history();f.ask('exclude gold from chart learning');assert.equal(f.ask('reopen chart record 1').steps,undefined);
 await f.run(T.plan('open gold 15m'));assert.equal(f.calls[0].market,'xau');
});
function sharedDraft(){
 const f=learner();for(const tf of ['1h','1h','15m','15m']){f.record('compare gold and silver each on '+tf+' and 4h');f.next();}
 f.ask('compare gold and silver on my latest recorded intervals');return f;
}
test('shared pending evidence shows all common dates and avoids guessing on the same day',()=>{
 const f=sharedDraft(),r=f.ask('explain shared pending intervals');assert.ok(r.private);assert.match(r.text,/4h • 4 shared dates/);
 assert.match(r.text,/15m • 2 shared dates • 2026-12-15, 2026-12-14/);assert.match(f.ask('use latest shared pending interval').text,/Several intervals/);
});
test('resolve a frequency tie by explicitly requesting the latest shared date and undo it',()=>{
 const f=learner();for(const tf of ['1h','1h','15m','15m']){f.record('compare gold '+tf+' and silver '+tf);f.next();}
 f.ask('compare gold and silver on my most common shared interval');assert.match(f.ask('use latest shared pending interval').text,/15m • latest/);
 assert.match(f.ask('undo pending chart edit').text,/needs interval/);f.ask('redo pending chart edit');
 assert.deepEqual(f.ask('open pending charts').steps[0].list.map(r=>r.tf),['15m','15m']);
});
test('replace one market in a full draft without changing its position',()=>{
 const f=ambiguous();f.ask('add pending chart GBPUSD 1h');f.ask('replace pending market silver with USDJPY 15m');
 f.ask('fill missing intervals with 1h');assert.deepEqual(f.ask('open pending charts').steps[0].list[1],{k:'usdjpy',tf:'15m'});
});
test('open a changed lead interval across adjacent windows, older first',async()=>{
 const f=learner();for(const [i,tf] of ['4h','4h','15m','15m'].entries()){if(i)f.next();f.record('open gold '+tf);}
 const p=f.ask('compare interval shift for gold over 2 days'),desk=history();await desk.run(p.steps);
 assert.deepEqual(desk.calls[0].list.map(r=>r.tf),['4h','15m']);f.ask('exclude gold from chart learning');assert.equal(f.ask('compare interval shift for gold over 2 days').steps,undefined);
});
function mixedDates(){
 const f=learner();
 for(let i=0;i<5;i++){if(i<2)f.record('compare gold 1h and silver 4h');else f.record('open gold 15m');f.next();}
 f.ask('compare silver and gold on my most common shared interval');f.ask('set pending interval for silver to 4h');return f;
}
test('resolve by co-occurrence with the selected chart rather than global frequency',()=>{
 const f=mixedDates();assert.match(f.ask('fill missing intervals from matching dates').text,/Gold • 1h/);
 assert.match(f.ask('undo pending chart edit').text,/needs interval/);f.ask('redo pending chart edit');
 assert.deepEqual(f.ask('open pending charts').steps[0].list.map(r=>r.tf),['4h','1h']);
});
test('leave all choices pending if one conditional interval cannot be resolved',()=>{
 const f=mixedDates();f.ask('compare silver and gold and EURUSD on my most common shared interval');f.ask('set pending interval for silver to 4h');
 assert.match(f.ask('fill missing intervals from matching dates').text,/unchanged/);assert.match(f.ask('review pending charts').text,/Gold • needs interval/);
});
test('show missing selections on dates without full chart coverage',()=>{
 const f=mixedDates();f.ask('set pending interval for gold to 15m');
 const r=f.ask('show pending chart coverage');assert.ok(r.private);assert.match(r.text,/2026-12-16 • 1\/2 • missing Silver 4h/);assert.match(r.text,/missing Gold 15m/);
 assert.equal(f.ask('preview pending replays').steps,undefined);
});
test('preview same-day mixed interval replays in pending market order on latest or chosen common date',async()=>{
 const f=mixedDates();f.ask('fill missing intervals from matching dates');
 assert.equal(f.ask('preview pending replays on 2026-12-14').steps,undefined);
 const p=f.ask('preview pending replays');assert.deepEqual(p.steps[0].steps.filter(r=>r.date).map(r=>[r.market,r.frame,r.date]),[['xag','4h','2026-12-13'],['xau','1h','2026-12-13']]);
 assert.match(f.ask('review pending charts').text,/No pending/);
 const g=mixedDates();g.ask('fill missing intervals from matching dates');
 const desk=history();await desk.run(g.ask('preview pending replays on 2026-12-12').steps);await desk.run(T.plan('apply next replay'));
 assert.equal(desk.calls.at(-1).date,'2026-12-12');g.ask('forget habits');assert.equal((await desk.run(T.plan('apply next replay'))).ok,false);
});
test('start a mixed explicit and unresolved chart draft with a bounded lookback',async()=>{
 const f=history(),r=f.ask('draft charts for gold 15m and silver over the last 3 days');
 assert.ok(r.private);assert.match(r.text,/Silver • needs interval/);assert.deepEqual(f.calls,[]);
 assert.match(f.ask('explain pending intervals for silver').text,/1 day • latest/);f.ask('fill missing intervals with 4h');
 assert.deepEqual((await f.open('open pending charts')).list.map(r=>r.tf),['15m','4h']);
 f.ask('exclude gold from chart learning');assert.match(f.ask('draft charts for gold and silver').text,/eligible/);
});
test('recommend only interval changes that improve full group overlap without changing the draft',()=>{
 const f=mixedDates();f.ask('set pending interval for gold to 15m');const r=f.ask('suggest pending interval changes');
 assert.match(r.text,/Gold 15m → 1h • 2 shared dates/);assert.match(f.ask('review pending charts').text,/Gold • 15m/);
 f.ask('set pending interval for gold to 1h');assert.match(f.ask('suggest pending interval changes').text,/No single/);
});
test('reconstruct pending intervals on a chosen date atomically and undo the entire change',()=>{
 const f=mixedDates();f.ask('draft charts for gold 15m and silver');
 assert.match(f.ask('match pending charts to 2026-12-12').text,/Gold • 1h[\s\S]*Silver • 4h/);
 assert.match(f.ask('undo pending chart edit').text,/Gold • 15m[\s\S]*Silver • needs interval/);
 assert.match(f.ask('match pending charts to 2026-12-14').text,/unchanged/);
 const g=ambiguous();assert.match(g.ask('match pending charts to 2026-12-12').text,/multiple intervals/);
});
test('reorder pending markets before resolving intervals without losing their attached choices',async()=>{
 const f=history();f.ask('draft charts for gold 15m, silver and EURUSD 4h');
 assert.match(f.ask('order pending charts silver, gold and silver').text,/exactly once/);
 f.ask('order pending charts EURUSD, silver and gold');f.ask('fill missing intervals with 1h');
 assert.deepEqual((await f.open('open pending charts')).list.map(r=>[r.k,r.tf]),[['eurusd','4h'],['xag','1h'],['xau','15m']]);
});
test('suggest another market using only complete shared dates, preserving ties and exclusions',()=>{
 const f=learner();for(let i=0;i<3;i++){f.record('compare gold 1h and silver 4h and EURUSD 15m and GBPUSD 1h');f.next();}
 const draft='draft charts for gold 1h and silver 4h',q='suggest an extra pending chart';f.ask(draft);
 assert.equal(f.ask(q).text.match(/Add pending chart/g).length,2);
 f.ask('exclude EURUSD from chart learning');f.ask(draft);const r=f.ask(q);assert.match(r.text,/3 of 3/);assert.equal(r.text.match(/Add pending chart/g).length,1);
 assert.equal(f.ask('open pending charts').steps[0].list.length,2);
});
test('rank the effect of removing one chart by the dates it alone missed',()=>{
 const f=history();f.ask('draft charts for gold 15m, silver 15m and EURUSD 15m');
 const r=f.ask('diagnose pending chart gaps');assert.match(r.text,/Silver 15m • \+2/);assert.doesNotMatch(r.text,/Gold/);
 assert.equal(f.ask('open pending charts').steps[0].list.length,3);
});
test('identify repeated mistake entries on complete draft dates without revealing labels',()=>{
 const f=history();f.ask('draft charts for gold 15m and silver 15m');
 const r=f.ask('show recurring mistakes for pending charts');assert.ok(r.private);assert.match(r.text,/Mistake 1 • 2 of 2/);assert.doesNotMatch(r.text,/private test label|2026-12-17/);
});
test('open just the pending intervals without records today, in draft order',async()=>{
 const f=history();f.ask('draft charts for silver 1h, gold 15m and EURUSD 15m');
 const r=await f.open('open missing pending charts today');assert.deepEqual(r.list,[{k:'xag',tf:'1h'},{k:'eurusd',tf:'15m'}]);
 f.ask('draft charts for silver 15m and gold 15m');assert.equal(f.ask('open missing pending charts today').steps,undefined);assert.equal(f.calls.length,1);
});
test('compare the current draft against original markets, positions and unresolved choices',()=>{
 const f=ambiguous();f.ask('fill missing intervals with 1h');f.ask('replace pending market silver with USDJPY 5m');f.ask('order pending charts EURUSD, USDJPY and gold');
 const r=f.ask('compare pending chart edits');assert.ok(r.private);assert.match(r.text,/Gold • unresolved → 1h/);
 assert.match(r.text,/Removed Silver/);assert.match(r.text,/panel 1 → 3/);assert.match(r.text,/Added .*5m at panel 2/);
});
test('restore original draft after more than ten edits and undo the reset without resetting the deadline',()=>{
 const f=history();f.ask('draft charts for gold and silver 1h');for(let i=0;i<12;i++)f.ask('set pending interval for gold to '+(i%2?'1h':'15m'));
 f.advance(105000);assert.match(f.ask('reset pending charts').text,/needs interval/);assert.match(f.ask('compare pending chart edits').text,/No changes/);
 assert.match(f.ask('undo pending chart edit').text,/Gold • 1h/);f.advance(15000);assert.equal(f.ask('open pending charts').steps,undefined);
});
test('turn an unresolved draft into a multi-interval grid and enforce panel limits',async()=>{
 const f=history();f.ask('draft charts for silver and gold');
 assert.equal(f.ask('preview pending charts each on 15m, 1h and 4h').steps,undefined);
 await f.run(f.ask('preview pending charts each on 1h and 15m').steps);assert.deepEqual(f.calls,[]);
 await f.run(T.plan('apply chart setup'));assert.deepEqual(f.calls[0].list.map(p=>[p.k,p.tf]),[['xag','1h'],['xag','15m'],['xau','1h'],['xau','15m']]);
});
test('queue a complete two-date comparison in date then panel order and stage each replay',async()=>{
 const f=history();f.ask('draft charts for silver 15m and gold 15m');
 assert.equal(f.ask('preview pending replays across last 3 shared dates').steps,undefined);
 const p=f.ask('preview pending replays across last 2 shared dates');assert.ok((await f.run(p.steps)).ok);
 assert.equal((await f.run(T.plan('apply chart setup'))).ok,false);
 for(let i=0;i<4;i++)assert.ok((await f.run(T.plan('apply next replay'))).ok);
 assert.deepEqual(f.calls.filter(r=>r.do==='replay'&&!r.off).map(r=>[r.market,r.days]),[['xag',0],['xau',0],['xag',12],['xau',12]]);
});

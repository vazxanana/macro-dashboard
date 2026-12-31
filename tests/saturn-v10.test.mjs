import {test} from 'node:test';
import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
const T=createRequire(import.meta.url)('../assets/pet-tasks.js');
function desk(){
 const f={calls:[],state:[],zoomFail:0};
 function act(s){
  f.calls.push(s);
  if(f.fail&&f.fail(s))throw Error('unavailable');
  if(s.k==='zoom'&&f.zoomFail&&!--f.zoomFail)throw Error('zoom failed');
  f.state.push(s);return 'OK';
 }
 const env={canGo:r=>f.allowed?.includes(r),hide:()=>{f.hidden=true},now:Date.now,load:()=>({}),alerts:()=>[],onDesk:()=>true,snap:()=>JSON.stringify(f.state),
 undesk:s=>{f.state=JSON.parse(s)},desk:act,chart:(market,frame)=>act({do:'chart',market,frame})};
 f.run=q=>T.run(T.plan(q),env);return f;
}
test('zoom a specified instrument by an exact number of increments and undo together',async()=>{
 const f=desk();await f.run('zoom in 3 steps on gold 15m');
 assert.deepEqual(f.calls[0],{do:'chart',market:'xau',frame:'15m'});
 assert.deepEqual(f.calls.slice(1).map(s=>[s.k,s.on]),Array(3).fill(['zoom',true]));
 await f.run('undo');assert.deepEqual(f.state,[]);
});
test('fit the requested instrument before continuing the setup',async()=>{
 const f=desk();await f.run('fit chart on EURUSD 1h then add RSI');
 assert.deepEqual(f.calls.map(x=>x.k||x.do),['chart','fit','ind']);assert.equal(f.calls[0].market,'eurusd');
});
test('target structure controls at the specified interval',async()=>{
 const f=desk();await f.run('hide structure on silver 4h');
 assert.deepEqual(f.calls[0],{do:'chart',market:'xag',frame:'4h'});assert.deepEqual(f.calls[1],{do:'sight',k:'markup',on:false});
});
test('preview, stage and cancel individual view adjustments',async()=>{
 const f=desk();const r=await f.run('preview chart setup: open gold 15m and zoom out twice then show structure');
 assert.match(r.text,/2\. Zoom out\n3\. Zoom out\n4\. Show structure/);assert.deepEqual(f.calls,[]);
 await f.run('apply chart setup through step 2');await f.run('cancel chart setup');assert.equal(f.calls.length,2);assert.equal(f.calls[1].on,false);
});
test('unknown chart targets and unreasonable counts block all dependent edits',async()=>{
 for(const q of ['zoom out 0','zoom in 9 times','fit chart on unknown','show structure on gold 2h']){
  const f=desk();const r=await f.run('add RSI then '+q);assert.equal(r.ok,false,q);assert.deepEqual(f.calls,[]);
 }
});
test('a failed zoom stops the remaining increments and prevents a partial save',async()=>{
 const f=desk();f.zoomFail=2;const r=await f.run('zoom in 4 times then save layout as NY');
 assert.equal(r.ok,false);assert.equal(f.calls.length,2);assert.equal(f.state.length,1);assert.match(r.text,/1 of 5 done/);
});
test('a timeframe-only view adjustment cannot default to gold from another page',async()=>{
 let called=false;const env={now:Date.now,load:()=>({}),alerts:()=>[],onDesk:()=>false,chart:()=>{called=true},carry:()=>{called=true}};
 const r=await T.run(T.plan('zoom in twice on 1h'),env);assert.equal(r.ok,false);assert.equal(r.go,null);assert.equal(called,false);
});
test('Explore controls select the exact interval once before invoking the tool',async()=>{
 for(const [q,k] of [['turn on trap spotter on gold on 15m','traps'],['find a chart twin for gold 15m','twin'],['take a screenshot of gold 15m','picture']]){
  const f=desk();await f.run(q);assert.deepEqual(f.calls,[{do:'chart',market:'xau',frame:'15m'},{do:'tool',k,on:true,market:null}],q);
 }
});
test('reject invalid tool targets before starting a setup',async()=>{
 for(const q of ['turn on ghost on unknown','find a chart twin for gold 2h','take a screenshot of silver and gold']){
  const f=desk();const r=await f.run('add RSI then '+q);assert.equal(r.ok,false,q);assert.deepEqual(f.calls,[]);
 }
});
test('tool names stay literal in saved layouts',async()=>{
 const f=desk();await f.run('save layout as Ghost then load layout Ghost');assert.deepEqual(f.calls.map(s=>[s.do,s.name]),[['layout','Ghost'],['layout','Ghost']]);
});
test('review Explore switch changes before applying, excluding panel and capture actions',async()=>{
 const f=desk();const r=await f.run('preview chart setup: turn on trap spotter on gold 15m then turn off ghost');
 assert.match(r.text,/Enable Trap Spotter\n3\. Disable Ghost/);assert.deepEqual(f.calls,[]);
 await f.run('apply chart setup');assert.deepEqual(f.calls.slice(1).map(s=>[s.k,s.on]),[['traps',true],['ghost',false]]);
 for(const q of ['take a screenshot','find a chart twin'])assert.equal((await f.run('preview chart setup: '+q)).ok,false);
});
test('skip capture after a failed chart adjustment',async()=>{
 const f=desk();f.zoomFail=1;const r=await f.run('zoom in then take a screenshot');assert.match(r.text,/Skipped screenshot/);assert.equal(f.calls.length,1);
});
test('keep chat visible after intermediate capture for remaining work',async()=>{
 const f=desk();const r=await f.run('take a screenshot then add RSI');r.after?.();assert.equal(f.hidden,undefined);assert.equal(f.calls.length,2);
 const end=await f.run('take a screenshot');end.after?.();assert.equal(f.hidden,true);
});
async function gridEdit(cmd,body='compare gold and silver each on 15m and 1h'){
 const f=desk();assert.equal((await f.run('preview chart setup: '+body+' then add RSI')).ok,true);
 const edit=await f.run('edit chart setup: '+cmd);assert.deepEqual(f.calls,[]);
 const apply=await f.run('apply chart setup');assert.equal(apply.ok,edit.ok,cmd);
 if(!edit.ok){assert.deepEqual(f.calls,[]);return null;}
 assert.equal(f.calls[1].do,'ind');return f.calls[0].list?.map(p=>p.k+'/'+p.tf)||f.calls[0];
}
test('replace a market across all intervals without touching other panels',async()=>{
 assert.deepEqual(await gridEdit('replace market gold with eurusd'),['eurusd/15m','eurusd/1h','xag/15m','xag/1h']);
});
test('move just the hourly column to four hours',async()=>{
 assert.deepEqual(await gridEdit('replace interval 1h with 4h'),['xau/15m','xau/4h','xag/15m','xag/4h']);
});
test('isolate a comparison subset or collapse to one exact chart',async()=>{
 assert.deepEqual(await gridEdit('keep only silver'),['xag/15m','xag/1h']);
 assert.deepEqual(await gridEdit('keep only 15m'),['xau/15m','xag/15m']);
 assert.deepEqual(await gridEdit('keep only silver 1h'),{do:'chart',market:'xag',frame:'1h'});
});
test('clone a panel with an inherited market or interval',async()=>{
 const q='compare gold 15m and silver 1h';
 assert.deepEqual(await gridEdit('copy panel 2 to 4h',q),['xau/15m','xag/1h','xag/4h']);
 assert.deepEqual(await gridEdit('copy panel 1 to eurusd',q),['xau/15m','xag/1h','eurusd/15m']);
});
test('regroup by interval preserving first appearance and ties',async()=>{
 assert.deepEqual(await gridEdit('group panels by interval'),['xau/15m','xag/15m','xau/1h','xag/1h']);
});
test('reject collisions, missing filters and fifth panels before application',async()=>{
 for(const cmd of ['replace market silver with gold','replace interval 1h with 15m','keep only 4h','copy panel 2 to 4h','replace market unknown with gold'])assert.equal(await gridEdit(cmd),null,cmd);
});
async function studies(cmd,body='add EMA 20/50 and RSI 14 to silver 1h'){
 const f=desk();assert.equal((await f.run('preview chart setup: '+body)).ok,true);
 const edit=await f.run('edit chart setup: '+cmd);assert.deepEqual(f.calls,[]);
 const applied=await f.run('apply chart setup');assert.equal(applied.ok,edit.ok,cmd);
 if(!edit.ok){assert.deepEqual(f.calls,[]);return null;}
 assert.deepEqual(f.calls[0].list,[{k:'xag',tf:'1h'}]);
 return [f.calls[1].do,...f.calls[1].list.map(v=>v.t+v.n)];
}
test('replace all periods for one study while keeping unrelated studies and exact target',async()=>{
 assert.deepEqual(await studies('set periods for ema to 9/21/55'),['ind','ema9','ema21','ema55','rsi14']);
});
test('shift an entire study family by a signed offset',async()=>{
 assert.deepEqual(await studies('shift periods for ema by -5'),['ind','ema15','ema45','rsi14']);
});
test('mirror explicit periods into a second moving average family',async()=>{
 assert.deepEqual(await studies('copy periods from ema to sma'),['ind','ema20','ema50','rsi14','sma20','sma50']);
});
test('filter pending indicator sets by family or specific period',async()=>{
 assert.deepEqual(await studies('keep studies ema'),['ind','ema20','ema50']);
 assert.deepEqual(await studies('drop all studies ema 50 and rsi'),['ind','ema20']);
});
test('edit a numbered removal without turning it into an addition',async()=>{
 assert.deepEqual(await studies('step 1: change study EMA 20 to 10','remove EMA 20/50 and RSI 14 from silver 1h'),['unind','ema10','ema50','rsi14']);
 const f=desk();await f.run('preview chart setup: remove EMA 20/50');await f.run('edit chart setup: step 1: split studies');await f.run('apply chart setup');
 assert.deepEqual(f.calls.map(x=>x.do),['unind','unind']);
});
test('invalid changes never schedule partial study groups',async()=>{
 for(const cmd of ['set periods for ema to 5/5','shift periods for ema by -20','shift periods for ema by 990','copy periods from ema to ema','keep studies ema and atr','drop all studies ema and RSI'])assert.equal(await studies(cmd),null,cmd);
});
async function priceEdit(cmd,values='100, 110 and 120'){
 const f=desk();assert.equal((await f.run('preview chart setup: draw levels at '+values+' on gold 1h then save layout as NY')).ok,true);
 const edit=await f.run('edit chart setup: '+cmd);assert.deepEqual(f.calls,[]);
 const apply=await f.run('apply chart setup');assert.equal(apply.ok,edit.ok,cmd);
 if(!edit.ok){assert.deepEqual(f.calls,[]);return null;}
 assert.deepEqual(f.calls[0].list,[{k:'xau',tf:'1h'}]);assert.equal(f.calls.at(-1).do,'layout');
 return f.calls.slice(1,-1).map(s=>s.price);
}
test('subdivide gaps individually while retaining original price anchors',async()=>{
 assert.deepEqual(await priceEdit('subdivide levels into 2 intervals','100, 110 and 140'),[100,105,110,125,140]);
});
test('extend evenly spaced grids in either direction preserving descending order',async()=>{
 assert.deepEqual(await priceEdit('extend levels above by 2','120, 110 and 100'),[140,130,120,110,100]);
 assert.deepEqual(await priceEdit('extend levels both ways by 1'),[90,100,110,120,130]);
});
test('reflect exact levels around an explicit pivot',async()=>{
 assert.deepEqual(await priceEdit('mirror levels around 115.5'),[131,121,111]);
});
test('round half ticks upward without floating-point drift',async()=>{
 assert.deepEqual(await priceEdit('snap levels to 0.05','1.025 and 1.124'),[1.05,1.1]);
});
test('retain closest prices with stable ties',async()=>{
 assert.deepEqual(await priceEdit('keep nearest 2 levels to 110'),[110,100]);
});
test('revise eight-decimal prices even when represented in scientific notation',async()=>{
 assert.deepEqual(await priceEdit('shift levels up by 0.00000001','0.00000001 and 0.00000005'),[2e-8,6e-8]);
});
test('reject imprecise gaps, excessive expansion, collisions and negative levels',async()=>{
 for(const q of ['subdivide levels into 3 intervals','extend levels above by 13','snap levels to 100','mirror levels around 50'])assert.equal(await priceEdit(q),null,q);
 assert.equal(await priceEdit('extend levels below by 1','100, 110 and 130'),null);
});
test('apply one complete ladder without crossing a second chart target',async()=>{
 const f=desk();await f.run('preview chart setup: draw levels at 100 and 110 on gold then draw levels at 30 and 31 on silver then save layout as NY');
 const r=await f.run('apply next chart group');assert.match(r.text,/Remaining chart steps/);
 assert.deepEqual(f.calls.map(s=>s.price||s.do),['charts',100,110]);
 await f.run('apply next chart group');assert.deepEqual(f.calls.slice(3).map(s=>s.price||s.do),['charts',30,31]);
 await f.run('undo');assert.deepEqual(f.state.map(s=>s.price||s.do),['charts',100,110]);
});
test('pause before first removal and preserve pending steps when already there',async()=>{
 const f=desk();await f.run('preview chart setup: open gold 1h then add RSI then clear indicators then save layout as NY');
 await f.run('apply chart setup before removals');assert.deepEqual(f.calls.map(s=>s.do),['chart','ind']);
 assert.equal((await f.run('apply chart setup before removals')).ok,false);
 await f.run('apply next chart step');assert.equal(f.calls.at(-1).do,'unind');
});
test('stop before a new chart including inline study targets',async()=>{
 const f=desk();await f.run('preview chart setup: open gold 1h then add RSI then add EMA 20 to silver 15m');
 await f.run('apply chart setup before switching charts');assert.deepEqual(f.calls.map(s=>s.do),['chart','ind']);
 await f.run('apply chart setup');assert.deepEqual(f.calls[2].list,[{k:'xag',tf:'15m'}]);
});
test('check pending removals and repeated layout names without applying',async()=>{
 const f=desk();await f.run('preview chart setup: save layout as NY then clear indicators then save layout as NY');
 const r=await f.run('check chart setup');assert.match(r.text,/Step 2 removes chart content/);assert.match(r.text,/Step 3 saves the same layout as step 1/);
 assert.deepEqual(f.calls,[]);await f.run('apply chart setup');assert.equal(f.calls.length,3);
});
test('flag reversed switches only within the same chart context',async()=>{
 const f=desk();await f.run('preview chart setup: turn on ghost then turn off ghost then open silver then turn on ghost');
 const r=await f.run('check chart setup');assert.match(r.text,/Step 2 reverses step 1/);assert.doesNotMatch(r.text,/Step 4/);assert.deepEqual(f.calls,[]);
});
test('reuse explicitly targeted studies without selecting the original instrument',async()=>{
 const f=desk();await f.run('add EMA 20 to gold 15m');f.calls.length=0;
 await f.run('same setup on silver');assert.deepEqual(f.calls,[]);await f.run('apply chart setup');
 assert.deepEqual(f.calls[0],{do:'chart',market:'xag',frame:'15m'});assert.deepEqual(f.calls[1],{do:'ind',list:[{t:'ema',n:20}]});
});
test('reuse chart controls with the selected market while excluding capture',async()=>{
 const f=desk();await f.run('open gold 1h then turn on ghost then zoom in twice');f.calls.length=0;
 await f.run('same setup on silver');await f.run('apply chart setup');
 assert.deepEqual(f.calls.map(s=>s.k||s.do),['chart','ghost','zoom','zoom']);
 await f.run('open gold 1h then take a screenshot');assert.equal((await f.run('same setup on silver')).ok,false);
});
test('copy only studies without marks or view changes',async()=>{
 const f=desk();await f.run('open gold 1h then add RSI then mark yesterday then zoom in');f.calls.length=0;
 await f.run('same studies on silver');await f.run('apply chart setup');assert.deepEqual(f.calls.map(s=>s.do),['chart','ind']);
 await f.run('open gold 1h');assert.equal((await f.run('same studies on silver')).ok,false);
});
test('transfer to explicit new comparison with different intervals',async()=>{
 const f=desk();await f.run('open gold 1h then add RSI');f.calls.length=0;
 await f.run('same setup on silver 15m and EURUSD 4h');assert.deepEqual(f.calls,[]);await f.run('apply chart setup');
 assert.deepEqual(f.calls[0].list,[{k:'xag',tf:'15m'},{k:'eurusd',tf:'4h'}]);assert.equal(f.calls[1].do,'ind');
});
test('completed staged setup remembers earlier steps and latest approved edits',async()=>{
 const f=desk();await f.run('preview chart setup: open gold 15m then add RSI 14 then mark yesterday');
 await f.run('apply next chart step');await f.run('edit chart setup: change study RSI to 9');await f.run('apply next chart step');await f.run('apply chart setup');
 f.calls.length=0;await f.run('same setup on silver');await f.run('apply chart setup');
 assert.deepEqual(f.calls.map(s=>s.do),['chart','ind','mark']);assert.equal(f.calls[1].list[0].n,9);
});
test('rename a checkpoint without replacing another saved chart',async()=>{
 const f=desk();await f.run('save chart checkpoint A');await f.run('add RSI');await f.run('save chart checkpoint B');
 assert.equal((await f.run('rename chart checkpoint A to b')).ok,false);
 assert.equal((await f.run('rename chart checkpoint A to Before NY')).ok,true);
 assert.equal((await f.run('restore chart checkpoint A')).ok,false);await f.run('restore chart checkpoint Before NY');assert.deepEqual(f.state,[]);
});
test('compare saved states without exposing raw data or changing the page',async()=>{
 const f=desk();f.state.push('private-value');await f.run('save chart checkpoint A');await f.run('save chart checkpoint B');
 assert.match((await f.run('compare chart checkpoints A with B')).text,/match/);
 f.state.push('manual');await f.run('replace chart checkpoint B');const r=await f.run('compare chart checkpoints A with B');
 assert.match(r.text,/differ/);assert.doesNotMatch(r.text,/private/);assert.equal(f.state.length,2);
});
test('locate all matching checkpoints after manual chart edits',async()=>{
 const f=desk();for(const name of ['A','B'])await f.run('save chart checkpoint '+name);
 f.state.push('manual');await f.run('save chart checkpoint C');f.state.pop();
 assert.equal((await f.run('find matching chart checkpoints')).text,'Matching checkpoints — A, B');
});
test('bookmark undo and redo states without moving the cursor',async()=>{
 const f=desk();await f.run('add RSI');await f.run('add EMA 20');await f.run('undo chart change');
 for(const [dir,label] of [['ago','Start'],['ahead','End']])assert.equal((await f.run('bookmark chart state 1 change '+dir+' as '+label)).ok,true);
 assert.equal(f.state.length,1);await f.run('redo chart change');assert.match((await f.run('check chart checkpoint End')).text,/matches/);
 await f.run('restore chart checkpoint Start');assert.deepEqual(f.state,[]);
});
test('jump to either end of available chart history and reject stale bookmarks',async()=>{
 const f=desk();await f.run('add RSI');await f.run('add EMA 20');await f.run('undo all chart changes');assert.deepEqual(f.state,[]);
 await f.run('redo all chart changes');assert.equal(f.state.length,2);
 f.state.push('manual');assert.equal((await f.run('bookmark chart state 1 change ago as Old')).ok,false);
 assert.equal((await f.run('undo all chart changes')).ok,false);assert.equal(f.state.length,3);
});
test('again cannot silently reapply an undone chart command',async()=>{
 const f=desk();await f.run('add RSI');await f.run('undo chart change');await f.run('again');assert.deepEqual(f.state,[]);assert.equal(f.calls.length,1);
});
async function brief(){
 const f={time:Date.now(),calls:[],answer:a=>a.market==='xag'?null:'private answer'};
 const env={now:()=>f.time,load:()=>({}),alerts:()=>[],onDesk:()=>true,snap:()=>'same',desk:()=>'OK',ask:a=>{f.calls.push(a);return f.answer(a)}};
 f.run=q=>T.run(T.plan(q),env);await f.run("prep gold and silver and EURUSD with tomorrow's news");f.calls=[];return f;
}
test('inspect scope, calendar period and last success without repeating answers',async()=>{
 const f=await brief();const r=await f.run('inspect chart briefing news');assert.match(r.text,/Gold • news \(tomorrow\) — last read succeeded/);
 assert.match(r.text,/Silver • news \(tomorrow\) — missing/);assert.doesNotMatch(r.text,/private answer/);assert.deepEqual(f.calls,[]);
});
test('forget only one market without erasing other shortcuts',async()=>{
 const f=await brief();await f.run('forget chart briefing for silver');assert.equal((await f.run('refresh chart briefing for silver')).ok,false);
 assert.ok((await f.run('refresh chart briefing news for gold')).ok);assert.deepEqual(f.calls.map(a=>a.market),['xau']);
});
test('filter retries by reading type',async()=>{
 const f=await brief();f.answer=()=>null;await f.run('prep gold and silver');f.calls=[];f.answer=()=> 'OK';
 await f.run('retry missing briefing trend');assert.deepEqual(f.calls.map(a=>a.intent),['trend','trend']);assert.match((await f.run('show briefing gaps')).text,/news/);
});
test('refresh two markets and reject partial matches before reading',async()=>{
 const f=await brief();assert.equal((await f.run('refresh chart briefing news for gold and bitcoin')).ok,false);assert.deepEqual(f.calls,[]);
 await f.run('refresh chart briefing news for gold and EURUSD');assert.deepEqual(f.calls.map(a=>a.market),['xau','eurusd']);
});
test('a superseded refresh cannot overwrite a newer successful result',async()=>{
 const f=await brief();let finish;f.answer=()=>new Promise(resolve=>{finish=resolve});
 const older=f.run('refresh chart briefing news for silver');f.answer=()=> 'fresh';await f.run('refresh chart briefing for silver');
 finish(null);assert.equal((await older).ok,false);assert.match((await f.run('show briefing gaps')).text,/No missing/);
});
test('expiry during refresh discards results and skips subsequent requests',async()=>{
 const f=await brief();f.answer=()=>{f.time+=600000;return 'stale answer'};const r=await f.run('refresh chart briefing');
 assert.match(r.text,/expired/);assert.doesNotMatch(r.text,/stale answer/);assert.equal(f.calls.length,2);
});
async function prepRun(q){
 const events=[];const act=s=>{events.push(s);return 'OK'};
 const env={now:Date.now,load:()=>({}),alerts:()=>[],onDesk:()=>true,snap:()=>JSON.stringify(events.filter(e=>e.do)),desk:act,ask:act,chart:(market,frame)=>act({do:'chart',market,frame})};
 const result=await T.run(T.plan(q),env);return {events,result};
}
test('combine study, mark and news preferences in one preparation',async()=>{
 const {events}=await prepRun('prep gold 1h with RSI without marks without news');
 assert.deepEqual(events.map(e=>e.do||e.intent),['chart','ind','trend']);
});
test('specify only selected readings in requested order with custom news period',async()=>{
 const {events}=await prepRun("prep gold reading news, price and levels with tomorrow's news");
 assert.deepEqual(events.map(e=>e.do||e.intent),['chart','mark','news','price','levels']);assert.equal(events[2].period,'tomorrow');
});
test('select previous day or week marks during chart-only preparation',async()=>{
 for(const [when,what] of [['daily','day'],['weekly','week']]){
  const {events}=await prepRun('prep silver 4h with '+when+' marks chart only');
  assert.equal(events.length,2);assert.equal(events[1].what,what);
 }
});
test('focus readings on one instrument without collapsing the comparison',async()=>{
 const {events}=await prepRun('prep gold and silver each on 15m and 1h focus on silver reading levels');
 assert.equal(events[0].list.length,4);assert.deepEqual(events.slice(1),[{intent:'levels',market:'xag'}]);
});
test('reject conflicting options or missing focus before touching page controls',async()=>{
 for(const q of ["prep gold without news with tomorrow's news",'prep silver with daily marks without marks','prep gold and silver focus on EURUSD','prep gold reading trend and trend','prep silver reading price chart only']){
  const {result,events}=await prepRun(q);assert.equal(result.ok,false,q);assert.deepEqual(events,[],q);
 }
});
async function replayAt(when,date=new Date(2026,0,5,12)){
 const calls=[],env={now:()=>date.getTime(),load:()=>({}),alerts:()=>[],onDesk:()=>true,snap:()=>JSON.stringify(calls),desk:s=>{calls.push(s);return 'OK'}};
 const run=q=>T.run(T.plan(q),env);
 const preview=await run('preview chart setup: replay gold 15m from '+when+' then add RSI');
 assert.deepEqual(calls,[]);const applied=await run('apply chart setup');
 if(!preview.ok){assert.equal(applied.ok,false);assert.deepEqual(calls,[]);return null;}
 assert.ok(applied.ok);assert.deepEqual(calls[0].list,[{k:'xau',tf:'15m'}]);assert.equal(calls[2].do,'ind');
 assert.ok(preview.text.includes(calls[1].date));return calls[1].date;
}
test('resolve calendar period boundaries across year changes',async()=>{
 assert.equal(await replayAt('the start of last quarter'),'2025-10-01');
 assert.equal(await replayAt('end of last month'),'2025-12-31');
 assert.equal(await replayAt('start of this year'),'2026-01-01');
});
test('anchor weekly replay to Monday through Sunday',async()=>{
 assert.equal(await replayAt('start of this week',new Date(2026,0,4,12)),'2025-12-29');
 assert.equal(await replayAt('end of last week'),'2026-01-04');
});
test('count weekdays without assuming trading holidays',async()=>{
 assert.equal(await replayAt('1 weekday ago'),'2026-01-02');
 assert.equal(await replayAt('3 weekdays ago'),'2025-12-31');
});
test('apply a calendar offset once across leap day and year boundaries',async()=>{
 assert.equal(await replayAt('1 day before 2024-03-01',new Date(2024,2,2,12)),'2024-02-29');
 assert.equal(await replayAt('2 days after 2025-12-31'),'2026-01-02');
});
test('refuse invalid reference dates, future results and out of range weekdays',async()=>{
 for(const s of ['2 days before 2025-02-29','2 days after 2026-01-05','716 weekdays ago','0 weekdays ago'])assert.equal(await replayAt(s),null,s);
});
async function editReplay(cmd,body='replay gold 15m from 2026-01-05 then add RSI then exit replay'){
 const calls=[],env={now:()=>new Date(2026,0,20,12).getTime(),load:()=>({}),alerts:()=>[],onDesk:()=>true,snap:()=>JSON.stringify(calls),desk:s=>{calls.push(s);return 'OK'}};
 const run=q=>T.run(T.plan(q),env);
 assert.ok((await run('preview chart setup: '+body)).ok);
 const r=await run('edit chart setup: '+cmd);assert.deepEqual(calls,[]);
 assert.equal((await run('apply chart setup')).ok,r.ok,cmd);
 if(!r.ok)assert.deepEqual(calls,[]);
 return calls;
}
test('shift the pending replay from its own date by weekdays or calendar days',async()=>{
 const calls=await editReplay('shift replay back by 1 weekday');
 assert.equal(calls[1].date,'2026-01-02');assert.equal(calls[2].do,'ind');assert.equal(calls[3].off,true);
 assert.equal((await editReplay('shift replay back by 1 day'))[1].date,'2026-01-04');
});
test('align from replay date to a strict prior or following weekday',async()=>{
 assert.equal((await editReplay('align replay to previous monday'))[1].date,'2025-12-29');
 assert.equal((await editReplay('align replay to next friday'))[1].date,'2026-01-09');
});
test('replace target without resetting replay date or unspecified interval',async()=>{
 const calls=await editReplay('retarget replay to silver');assert.deepEqual(calls[0].list,[{k:'xag',tf:'15m'}]);assert.equal(calls[1].date,'2026-01-05');
});
test('change just the numbered replay date in a sequence',async()=>{
 const q='replay gold 1h from yesterday then exit replay then replay silver 4h from yesterday';
 const calls=await editReplay('step 3: start replay from start of this month',q);
 assert.equal(calls[1].days,1);assert.equal(calls[4].date,'2026-01-01');assert.deepEqual(calls[3].list,[{k:'xag',tf:'4h'}]);
 assert.deepEqual(await editReplay('shift replay back by 1 day',q),[]);
});
test('replay revisions reject future days, invalid targets and edits to exit steps',async()=>{
 for(const cmd of ['shift replay forward by 16 days','retarget replay to gold 2h','step 3: shift replay back by 1 day','start replay from 2026-02-30'])assert.deepEqual(await editReplay(cmd),[]);
});
async function alertPick(selection,change){
 const items=[90,105,100,110,120].map(p=>({k:'xau',p,d:p>100?'a':'b'})),calls=[];
 const env={now:Date.now,load:()=>({}),alerts:()=>structuredClone(items),onDesk:()=>true,snap:()=>JSON.stringify(calls),desk:s=>{calls.push(s);if(change)change(s,items);return 'OK'}};
 const run=q=>T.run(T.plan(q),env);const preview=await run('preview alert levels on gold 1h '+selection);
 assert.deepEqual(calls,[]);const result=await run('apply chart setup');
 return {preview,result,prices:calls.filter(s=>s.do==='level').map(s=>s.price)};
}
test('preview an inclusive active alert band',async()=>{
 assert.deepEqual((await alertPick('between 100 and 110')).prices,[100,105,110]);
 assert.equal((await alertPick('between 110 and 100')).result.ok,false);
});
test('prioritize a bounded number of nearest alert levels',async()=>{
 assert.deepEqual((await alertPick('nearest 3 to 107')).prices,[105,110,100]);
});
test('require both sides of an explicit reference when bracketing alerts',async()=>{
 assert.deepEqual((await alertPick('bracketing 105')).prices,[100,110]);
 assert.equal((await alertPick('bracketing 120')).preview.ok,false);
});
test('stage active levels from highest to lowest',async()=>{
 assert.deepEqual((await alertPick('descending')).prices,[120,110,105,100,90]);
});
test('recheck active selections after switching charts and between drawings',async()=>{
 for(const action of ['charts','level']){
  const r=await alertPick('nearest 2 to 107',(s,items)=>{if(s.do===action)items.push({k:'xau',p:107,d:'a'})});
  assert.equal(r.result.ok,false);assert.match(r.result.text,/alert levels changed/);assert.deepEqual(r.prices,action==='charts'?[]:[105]);
 }
});
test('an invalid replacement alert preview cannot apply the old levels',async()=>{
 const f=desk();await f.run('preview chart setup: add RSI');await f.run('preview alert levels on gold nearest 0 to 100');
 assert.equal((await f.run('apply chart setup')).ok,false);assert.deepEqual(f.calls,[]);
});
test('resume only failed and skipped increments before saving',async()=>{
 const f=desk();f.zoomFail=2;await f.run('zoom in 4 times then save layout as NY');
 const r=await f.run('preview unfinished chart steps');assert.match(r.text,/3\. Zoom in\n4\. Save layout NY/);
 await f.run('apply chart setup');assert.deepEqual(f.state.map(s=>s.k||s.do),['zoom','zoom','zoom','zoom','layout']);
});
test('inspect a retry without queuing it or consuming the recovery',async()=>{
 const f=desk();f.zoomFail=1;await f.run('zoom in twice');const r=await f.run('inspect unfinished chart steps');
 assert.match(r.text,/2\. Zoom in/);assert.equal((await f.run('apply chart setup')).ok,false);
 assert.ok((await f.run('preview unfinished chart steps')).ok);assert.deepEqual(f.state,[]);
});
test('recover an unchanged failed switch without redoing independent studies',async()=>{
 const f=desk();f.fail=s=>s.k==='ghost';await f.run('turn on ghost then add RSI then save layout as NY');
 f.fail=null;await f.run('preview unfinished chart steps');await f.run('apply chart setup');
 assert.deepEqual(f.state.map(s=>s.k||s.do),['ind','ghost','layout']);
});
test('avoid stale retry after a later switch or removal overrides the failed action',async()=>{
 for(const q of ['turn on ghost then turn off ghost','add RSI then clear indicators','mark yesterday then remove marks']){
  const f=desk();f.fail=()=>f.calls.length===1;await f.run(q);
  assert.equal((await f.run('preview unfinished chart steps')).ok,false,q);
 }
});
test('failed replay does not place studies on live data and can be retried',async()=>{
 const f=desk();f.fail=s=>s.do==='replay';await f.run('replay yesterday then add RSI then save layout as NY');
 assert.deepEqual(f.state,[]);f.fail=null;await f.run('preview unfinished chart steps');await f.run('apply chart setup');
 assert.deepEqual(f.state.map(x=>x.do),['replay','ind','layout']);
});
test('again cannot replay successful portions of a failed chart setup',async()=>{
 const f=desk();f.zoomFail=2;await f.run('zoom in 3 times');await f.run('again');assert.equal(f.state.length,1);
});
test('review final navigation and replace its route before applying chart edits',async()=>{
 const f=desk();f.allowed=['/#journal','/#council/calendar'];
 const preview=await f.run('preview chart setup: add RSI then open journal');assert.match(preview.text,/Leave X Charts for your journal/);
 await f.run('edit chart setup: replace step 2 with open calendar');assert.deepEqual(f.calls,[]);
 const r=await f.run('apply chart setup');assert.equal(r.go,'/#council/calendar');assert.equal(f.calls.length,1);
});
test('pause before departure and complete navigation without replaying edits',async()=>{
 const f=desk();f.allowed=['/#journal'];await f.run('preview chart setup: open gold 1h then add RSI then open journal');
 const r=await f.run('apply chart setup before leaving');assert.equal(r.go,null);assert.equal(f.calls.length,2);
 assert.equal((await f.run('apply chart setup before leaving')).ok,false);
 const end=await f.run('apply chart setup');assert.equal(end.go,'/#journal');assert.doesNotMatch(end.text,/Paused setup cleared/);assert.equal(f.calls.length,2);
});
test('revalidate destination access before even a partial apply',async()=>{
 const f=desk();f.allowed=['/#journal'];await f.run('preview chart setup: add RSI then open journal');
 f.allowed=[];assert.equal((await f.run('apply next chart step')).ok,false);assert.deepEqual(f.calls,[]);
 for(const body of ['add RSI then open journal','open journal then add RSI','open journal']){
  assert.equal((await f.run('preview chart setup: '+body)).ok,false);f.allowed=['/#journal'];
 }
});
test('suppress navigation when verification fails after edits',async()=>{
 let changed=false;const env={now:Date.now,load:()=>({}),alerts:()=>[],onDesk:()=>true,canGo:()=>true,
 snap:()=>changed?null:'initial',desk:()=>{changed=true;return 'OK'}};
 const r=await T.run(T.plan('add RSI then open journal'),env);assert.equal(r.ok,false);assert.equal(r.go,null);assert.doesNotMatch(r.text,/Opening your journal/);
});
test('permission check failures stay local and never start edits',async()=>{
 const f=desk();f.allowed={includes:()=>{throw Error('permission unavailable')}};
 const r=await f.run('add RSI then open journal');assert.equal(r.ok,false);assert.equal(r.go,null);assert.deepEqual(f.calls,[]);
});
async function compareGrid(q){
 const f=desk();const r=await f.run(q);if(!r.ok){assert.deepEqual(f.calls,[]);return null;}
 return f.calls[0].list.map(p=>p.k+'/'+p.tf);
}
test('build different interval sets per market using compact notation',async()=>{
 assert.deepEqual(await compareGrid('compare gold on 15m/1h and silver on 5m/4h'),['xau/15m','xau/1h','xag/5m','xag/4h']);
});
test('expand supported interval ranges in either direction',async()=>{
 assert.deepEqual(await compareGrid('compare gold across intervals from 5m to 1h'),['xau/5m','xau/15m','xau/30m','xau/1h']);
 assert.deepEqual(await compareGrid('compare gold and silver across intervals from weekly to daily'),['xau/1w','xau/1d','xag/1w','xag/1d']);
});
test('sort panels by actual interval duration while keeping ties stable',async()=>{
 assert.deepEqual(await compareGrid('compare gold 15m and silver 4h and EURUSD 15m longest first'),['xag/4h','xau/15m','eurusd/15m']);
 assert.deepEqual(await compareGrid('compare gold daily and silver 1h shortest first'),['xag/1h','xau/1d']);
});
test('arrange interval groups in requested order at comparison creation',async()=>{
 assert.deepEqual(await compareGrid('compare gold and silver each on 1h and 15m grouped by interval'),['xau/1h','xag/1h','xau/15m','xag/15m']);
});
test('invalid compact groups and oversized interval ranges stop before edits',async()=>{
 for(const q of ['compare gold 15m/15m','compare silver 1h/2h','compare gold across intervals from 1m to weekly','compare gold across intervals from 2h to 4h'])assert.equal(await compareGrid(q+' then add RSI'),null,q);
});
test('expand an exact descending study range on a named chart',async()=>{
 const f=desk();await f.run('add EMA from 80 to 20 every 20 on gold 15m');
 assert.deepEqual(f.calls[0].list,[{k:'xau',tf:'15m'}]);assert.deepEqual(f.calls[1].list.map(s=>s.n),[80,60,40,20]);
});
test('assign one period per indicator in spoken order',async()=>{
 const f=desk();await f.run('add RSI and EMA at 14 and 50 respectively');
 assert.deepEqual(f.calls[0].list,[{t:'rsi',n:14},{t:'ema',n:50}]);
});
test('use the same period set for multiple indicator types inside a preview',async()=>{
 const f=desk();await f.run('preview chart setup: open silver 1h with EMA and SMA at 20/50 each');
 assert.deepEqual(f.calls,[]);await f.run('apply chart setup');assert.deepEqual(f.calls[1].list.map(v=>v.t+v.n),['ema20','ema50','sma20','sma50']);
});
test('reject incomplete series and unsupported targets before earlier changes',async()=>{
 for(const cmd of ['add RSI and EMA at 10 respectively','add EMA from 10 to 25 every 10','add EMA 1 to 9 every 1','add EMA and SMA at 10/10 each','add EMA 20 to 40 every 10 on unknown']){
  const f=desk();const r=await f.run('open gold 15m then '+cmd);assert.equal(r.ok,false,cmd);assert.deepEqual(f.calls,[],cmd);
 }
});
test('timeframe-only indicator changes outside charts require a market',async()=>{
 const env={now:Date.now,load:()=>({}),alerts:()=>[],onDesk:()=>false,carry:()=>assert.fail('unexpected carry')};
 for(const cmd of ['add RSI to 1h','remove EMA 20 from 15m'])assert.equal((await T.run(T.plan(cmd),env)).ok,false);
});
async function sequence(body,cmd){
 const f=desk();assert.ok((await f.run('preview chart setup: '+body)).ok,body);
 const edit=await f.run('edit chart setup: '+cmd);assert.deepEqual(f.calls,[]);
 assert.equal((await f.run('apply chart setup')).ok,edit.ok);return f.calls;
}
test('move chart actions within one selection and reject crossing chart boundaries',async()=>{
 const calls=await sequence('open gold 1h then add RSI then mark yesterday then zoom out','move step 4 before step 2');
 assert.deepEqual(calls.map(s=>s.do),['chart','sight','ind','mark']);
 assert.deepEqual(await sequence('add RSI then open silver then mark yesterday','move step 1 after step 3'),[]);
});
test('remove a range and restore the target of a surviving ladder tail',async()=>{
 const calls=await sequence('draw levels at 10, 20 and 30 on silver 1h then add RSI','remove steps 1 through 2');
 assert.deepEqual(calls[0].list,[{k:'xag',tf:'1h'}]);assert.equal(calls[1].price,30);assert.equal(calls[2].do,'ind');
});
test('merge adjacent study additions without duplicates or crossing targets',async()=>{
 const calls=await sequence('add RSI then add EMA 20 then add RSI then add ATR to silver 1h','merge studies');
 assert.deepEqual(calls[0].list.map(v=>v.t),['rsi','ema']);assert.equal(calls[1].do,'charts');assert.equal(calls[2].list[0].t,'atr');
});
test('remove all pending layout writes but preserve loads and chart actions',async()=>{
 const calls=await sequence('load layout Start then save layout as A then add RSI then save layout as B','remove layout saves');
 assert.deepEqual(calls.map(s=>s.do),['layout','ind']);assert.equal(calls[0].name,'Start');
});
test('simplify consecutive switches without losing intermediate saved state',async()=>{
 const calls=await sequence('turn on ghost then turn off ghost then save layout as A then turn on ghost','simplify switches');
 assert.deepEqual(calls.map(s=>s.on??s.do),[false,'layout',true]);
});
test('a range cut cannot orphan a layout save on the wrong chart',async()=>{
 assert.deepEqual(await sequence('open gold 1h then add RSI then save layout as Gold','remove steps 1 through 2'),[]);
});
test('proactively identify repeated study periods across mixed groups',async()=>{
 const f=desk();const r=await f.run('preview chart setup: add EMA 20/50 then add RSI then add EMA 20');
 assert.match(r.text,/Step 3 adds the same studies again: EMA 20/);assert.deepEqual(f.calls,[]);
 assert.doesNotMatch((await f.run('edit chart setup: remove step 3')).text,/Check before/);
});
test('warn about a repeated line without comparing unrelated charts',async()=>{
 const f=desk();const r=await f.run('preview chart setup: draw levels at 10 and 20 then draw line at 20 then open silver 15m then draw line at 20');
 assert.match(r.text,/Step 3 repeats the price line from step 2/);assert.doesNotMatch(r.text,/Step 5 repeats/);
});
test('flag a study cleared before use and reset its duplicate check',async()=>{
 const f=desk();const r=await f.run('preview chart setup: add RSI then clear indicators then add RSI');
 assert.match(r.text,/Step 2 removes studies added in step 1/);assert.doesNotMatch(r.text,/adds the same studies/);
});
test('warn when fit follows zoom unless the intermediate view was saved',async()=>{
 const f=desk();assert.match((await f.run('preview chart setup: zoom in twice then fit chart')).text,/fits the chart after zooming at step 2/);
 assert.doesNotMatch((await f.run('preview chart setup: zoom in then save layout as Zoomed then fit chart')).text,/fits the chart after/);
});
test('point out a departure without ending replay, leaving the choice to the user',async()=>{
 const f=desk();f.allowed=['/#journal'];
 const r=await f.run('preview chart setup: replay yesterday then open journal');assert.match(r.text,/without an exit replay step/);
 const fixed=await f.run('edit chart setup: insert before step 2: exit replay');assert.doesNotMatch(fixed.text,/without an exit replay step/);assert.deepEqual(f.calls,[]);
});
test('deduplicate manual prices across intervening edits while retaining redraws after removal',async()=>{
 const calls=await sequence('draw levels at 10 and 20 then add RSI then draw line at 20 then remove marks then draw line at 20','deduplicate levels');
 assert.deepEqual(calls.map(s=>s.price||s.do),[10,20,'ind','unmark',20]);
});
test('deduplicate scattered indicator periods without merging or dropping unique studies',async()=>{
 const calls=await sequence('add EMA 20 then mark yesterday then add EMA 20/50 then clear indicators then add EMA 20','deduplicate studies');
 assert.deepEqual(calls.map(s=>s.list?.[0].n||s.do),[20,'mark',50,'unind',20]);
 assert.equal(calls[2].list.length,1);
});
test('drop zooms superseded by fit while preserving the saved view and subsequent zooms',async()=>{
 const calls=await sequence('zoom in then save layout as A then zoom in twice then fit chart then zoom out','drop superseded zooms');
 assert.deepEqual(calls.map(s=>s.k||s.do),['zoom','layout','fit','zoom']);assert.equal(calls.at(-1).on,false);
});
test('skip indicator and mark removals without losing their target chart',async()=>{
 const calls=await sequence('remove RSI from silver 1h then remove marks then add EMA 50','skip removals');
 assert.deepEqual(calls.map(s=>s.do),['chart','ind']);assert.equal(calls[0].market,'xag');assert.equal(calls[0].frame,'1h');
});
test('retain last layout writes while protecting any save read by a later load',async()=>{
 const calls=await sequence('save layout as A then add RSI then save layout as A then load layout A then zoom in then save layout as A','keep final layout saves');
 assert.deepEqual(calls.map(s=>s.do==='layout'?s.save?'save':'load':s.do),['ind','save','load','sight','save']);
});

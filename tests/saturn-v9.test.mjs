import {test} from 'node:test';
import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
const T=createRequire(import.meta.url)('../assets/pet-tasks.js');
function page(failure){
 const f={state:[],calls:[],time:new Date(2026,11,26,12).getTime(),mem:{},failure};
 const act=s=>{
  f.calls.push(s.do);
  if(s.do===f.failure){if(f.partial)f.state.push('partial');throw Error('unavailable');}
  f.state.push(s.do);return 'OK';
 };
 const env={now:()=>f.time,load:()=>structuredClone(f.mem),save:m=>{f.mem=m},alerts:()=>[],onDesk:()=>true,
 snap:()=>JSON.stringify(f.state),undesk:s=>{f.state=JSON.parse(s)},desk:act,chart:()=>act({do:'chart'})};
 f.run=q=>T.run(T.plan(q),env);return f;
}
test('offer the unfinished actions and skip already successful steps in the retry',async()=>{
 const f=page('ind');const r=await f.run('add RSI then mark yesterday then save layout as London');
 assert.match(r.text,/2 unfinished chart actions/);assert.deepEqual(f.state,['mark']);
 const preview=await f.run('preview unfinished chart steps');
 assert.match(preview.text,/1\. Add RSI\n2\. Save layout London/);assert.doesNotMatch(preview.text,/Mark/);
 assert.deepEqual(f.calls,['ind','mark']);f.failure=null;await f.run('apply chart setup');
 assert.deepEqual(f.state,['mark','ind','layout']);await f.run('undo');assert.deepEqual(f.state,['mark']);
});
test('recovery reopens the failed selection before trying skipped edits',async()=>{
 const f=page('chart');await f.run('open gold 15m then add EMA 50 then mark yesterday');
 const r=await f.run('preview unfinished chart steps');assert.match(r.text,/1\. Open Gold 15m/);
 f.failure=null;await f.run('apply chart setup');assert.deepEqual(f.state,['chart','ind','mark']);
});
test('a mixed task never replays a successful reminder during chart recovery',async()=>{
 const f=page('mark');await f.run('mark yesterday then remind me in 10 minutes to check silver');
 assert.equal(f.mem.reminders.length,1);f.failure=null;await f.run('preview unfinished chart steps');
 await f.run('apply chart setup');assert.equal(f.mem.reminders.length,1);assert.deepEqual(f.state,['mark']);
});
test('partial chart mutations and later target switches suppress unsafe retries',async()=>{
 for(const partial of [true,false]){
  const f=page('ind');f.partial=partial;
  const r=await f.run(partial?'add RSI then mark yesterday':'add RSI then open gold 15m');
  assert.doesNotMatch(r.text,/preview unfinished/);assert.equal((await f.run('preview unfinished chart steps')).ok,false);
 }
});
test('recovery is page-local, time-limited and bound to the resulting chart',async()=>{
 for(const mode of ['time','manual','cancel','undo']){
  const f=page('ind');await f.run('add RSI then mark yesterday');
  assert.equal((await page().run('preview unfinished chart steps')).ok,false);
  if(mode==='time')f.time+=120000;
  if(mode==='manual')f.state.push('manual');
  if(mode==='cancel')await f.run('cancel chart setup');
  if(mode==='undo')await f.run('undo');
  assert.equal((await f.run('preview unfinished chart steps')).ok,false);
 }
});
test('asking for a retry twice preserves the pending preview',async()=>{
 const f=page('ind');await f.run('add RSI then mark yesterday');
 const r=await f.run('preview unfinished chart steps');assert.ok(r.ok);
 assert.equal((await f.run('preview unfinished chart steps')).ok,false);
 assert.equal((await f.run('review chart setup')).text,r.text);
});
function gridPage(){
 const calls=[];
 const env={now:Date.now,load:()=>({}),alerts:()=>[],onDesk:()=>true,snap:()=>JSON.stringify(calls),
 desk:s=>{calls.push(s);return 'OK'},chart:(k,tf)=>{calls.push({do:'chart',k,tf});return 'OK'}};
 const run=q=>T.run(T.plan(q),env);
 return {calls,run,preview:(q='compare gold 15m and silver 1h then add RSI')=>run('preview chart setup: '+q),
 edit:q=>run('edit chart setup: '+q),apply:()=>run('apply chart setup')};
}
test('grow a single chart into a comparison without dropping later indicators',async()=>{
 const f=gridPage();await f.preview('open gold 15m then add RSI');await f.edit('add panel silver 1h');
 assert.deepEqual(f.calls,[]);await f.apply();assert.deepEqual(f.calls.map(s=>s.do),['charts','ind']);
 assert.deepEqual(f.calls[0].list,[{k:'xau',tf:'15m'},{k:'xag',tf:'1h'}]);
});
test('removing a panel collapses the comparison into the remaining chart',async()=>{
 const f=gridPage();await f.preview();await f.edit('remove panel 1');await f.apply();
 assert.deepEqual(f.calls[0],{do:'chart',k:'xag',tf:'1h'});assert.equal(f.calls[1].do,'ind');
});
test('swap entire panel assignments without mixing their timeframes',async()=>{
 const f=gridPage();await f.preview();await f.edit('swap panels 1 and 2');await f.apply();
 assert.deepEqual(f.calls[0].list,[{k:'xag',tf:'1h'},{k:'xau',tf:'15m'}]);
});
test('change just the interval or market while retaining the other setting',async()=>{
 const f=gridPage();await f.preview();await f.edit('change panel 1 to 4h');await f.edit('change panel 2 to EURUSD');await f.apply();
 assert.deepEqual(f.calls[0].list,[{k:'xau',tf:'4h'},{k:'eurusd',tf:'1h'}]);
});
test('align intervals across a comparison and undo the pending alignment',async()=>{
 const f=gridPage();await f.preview();const r=await f.edit('set all panels to 30m');
 assert.match(r.text,/Gold 30m.*Silver 30m/);await f.edit('undo');await f.apply();
 assert.deepEqual(f.calls[0].list.map(x=>x.tf),['15m','1h']);
});
test('select one of several chart steps explicitly and refuse ambiguous changes',async()=>{
 const f=gridPage(),q='open gold 1h then compare gold 15m and silver 1h';
 await f.preview(q);assert.equal((await f.edit('remove panel 1')).ok,false);assert.deepEqual(f.calls,[]);
 await f.preview(q);await f.edit('step 2: change panel 2 to EURUSD 4h');await f.apply();
 assert.equal(f.calls.length,2);assert.deepEqual(f.calls[1].list[1],{k:'eurusd',tf:'4h'});
});
test('panel edits cannot introduce duplicates, overflow or invalid targets',async()=>{
 for(const cmd of ['change panel 1 to gold 1h','add panel EURUSD 4h','swap panels 1 and 9','change panel 1 to missing','set all panels to 15m']){
  const f=gridPage();await f.preview('compare gold and silver each on 15m and 1h');
  assert.equal((await f.edit(cmd)).ok,false,cmd);assert.equal((await f.apply()).ok,false);assert.deepEqual(f.calls,[]);
 }
});
test('a single chart instruction includes its studies before the layout save',async()=>{
 const f=gridPage();await f.run('open gold 15m with RSI 14 and EMA 50 then save layout as NY');
 assert.deepEqual(f.calls.map(x=>x.do),['chart','ind','layout']);
 assert.deepEqual(f.calls[1].list.map(x=>x.t+x.n).sort(),['ema50','rsi14']);
});
test('daily and weekly marks can be requested alongside studies',async()=>{
 for(const [period,expected] of [["yesterday's high and low",'day'],['weekly levels','week']]){
  const f=gridPage();await f.run('show silver 1h with EMA 20/50 and '+period);
  assert.deepEqual(f.calls.map(x=>x.do),['chart','ind','mark']);assert.equal(f.calls[2].what,expected);
 }
});
test('a preview combines a chart, studies, prior range and manual levels',async()=>{
 const f=gridPage();const r=await f.preview('open gold 15m with RSI 14 and last week and levels at 3500 and 3550');
 assert.ok(r.ok);assert.match(r.text,/5\. Draw level 3550/);assert.deepEqual(f.calls,[]);await f.apply();
 assert.deepEqual(f.calls.map(s=>s.do),['chart','ind','mark','level','level']);
});
test('unrecognized modifiers never silently open a partial chart or save it',async()=>{
 for(const tail of ['RSI and mystery','mystery','EMA 0','levels at 100 and bad']){
  const f=gridPage();const r=await f.run('open gold 15m with '+tail+' then save layout as NY');
  assert.equal(r.ok,false,tail);assert.deepEqual(f.calls,[]);
 }
});
test('a second instrument following with still opens a comparison',async()=>{
 const f=gridPage();await f.run('open gold 15m with silver 1h');
 assert.deepEqual(f.calls[0].list,[{k:'xau',tf:'15m'},{k:'xag',tf:'1h'}]);
});
test('multi-panel comparison and same-market timeframe lists keep their original meaning',()=>{
 for(const q of ['open gold 15m with silver 1h and EURUSD 1h','open gold 15m with 1h'])
  assert.equal(T.plan(q)[0].do,'charts');
});
test('transfer a successful setup to another instrument through a preview',async()=>{
 const f=gridPage();await f.run('open gold 15m with RSI 14 and weekly levels');
 const r=await f.run('same setup on silver');assert.match(r.text,/Silver 15m/);assert.match(r.text,/RSI 14/);
 assert.equal(f.calls.length,3);await f.apply();assert.deepEqual(f.calls.slice(3).map(s=>s.do),['chart','ind','mark']);
 assert.equal(f.calls[3].k,'xag');assert.equal(f.calls[5].what,'week');
});
test('keep the instrument when only a replacement interval is named',async()=>{
 const f=gridPage();await f.run('open gold 15m then add EMA 50');
 await f.run('same setup on 4h');await f.apply();assert.deepEqual(f.calls[2],{do:'chart',k:'xau',tf:'4h'});
});
test('transfer a multi-interval grid to a different market',async()=>{
 const f=gridPage();await f.run('open gold on 5m, 15m and 1h');
 await f.run('same setup on silver');await f.apply();
 assert.deepEqual(f.calls[1].list.map(p=>p.k+p.tf),['xag5m','xag15m','xag1h']);
});
test('retime a comparison and prevent collapse to duplicate panels',async()=>{
 const f=gridPage();await f.run('compare gold 15m and silver 1h');
 assert.equal((await f.run('same setup on EURUSD')).ok,false);
 await f.run('same setup on 4h');await f.apply();assert.deepEqual(f.calls[1].list.map(p=>p.k+p.tf),['xau4h','xag4h']);
 await f.run('open gold on 5m and 15m');assert.equal((await f.run('same setup on 1h')).ok,false);
});
test('market-specific prices and layout saves are omitted when reusing a setup',async()=>{
 const f=gridPage();await f.run('open gold 15m then draw levels at 3500 and 3550 then save layout as London');
 const r=await f.run('same setup on EURUSD 1h');assert.match(r.text,/left out/);assert.doesNotMatch(r.text,/3500|London/);
 await f.apply();assert.deepEqual(f.calls.slice(4),[{do:'chart',k:'eurusd',tf:'1h'}]);
});
test('reuse is local to this page, expires and cannot resurrect failed or undone work',async()=>{
 for(const mode of ['expire','failed','undo','other']){
  const f=page();await f.run('open gold 15m then add RSI');
  if(mode==='expire')f.time+=600000;
  if(mode==='failed'){f.failure='ind';await f.run('add RSI');}
  if(mode==='undo')await f.run('undo');
  assert.equal((await (mode==='other'?page():f).run('same setup on silver')).ok,false);
 }
});
test('a target switch inside an annotation does not create a misleading reusable template',async()=>{
 const f=gridPage();await f.run('open gold 15m then draw a line at 30 on silver 1h then add RSI');
 assert.equal((await f.run('same setup on EURUSD')).ok,false);
});
function historyPage(){
 let t=new Date(2026,11,26,12).getTime();
 const data=new Map(),storage=()=>({getItem:k=>data.get(k),setItem:(k,v)=>data.set(k,v),removeItem:k=>data.delete(k)});
 const b=T.brain('account',storage,storage,()=>t);
 const ask=q=>b.respond(q),record=(market,frame)=>b.observe([{do:'chart',market,frame}]);
 ask('learn my habits');
 for(let i=0;i<3;i++){
  if(i<2)record('xag','15m');
  record('xau','15m');record('xau','15m');
  if(i>0)record('xau','1h');
  t+=86400000;
 }
 record('eurusd','4h');
 const calls=[],env={now:()=>t,load:()=>({}),alerts:()=>[],onDesk:()=>true,snap:()=>JSON.stringify(calls),desk:s=>{calls.push(s);return 'OK'},chart:(k,tf)=>{calls.push({k,tf});return 'OK'}};
 return {ask,record,calls,advance:n=>t+=86400000*n,run:q=>T.run(ask(q).steps,env)};
}
test('frequent chart selection ranks distinct days and uses recency for ties',async()=>{
 const f=historyPage();const r=f.ask('show my frequent charts');assert.ok(r.private);assert.match(r.text,/Gold 15m • 3 days/);assert.doesNotMatch(r.text,/EUR/);
 await f.run('open my frequent charts');assert.deepEqual(f.calls[0].list.map(x=>x.k+x.tf),['xau15m','xau1h','xag15m']);
});
test('recent chart selection includes one-off markets in recent-day order',async()=>{
 const f=historyPage();await f.run('open my recent charts');assert.deepEqual(f.calls[0].list[0],{k:'eurusd',tf:'4h'});
});
test('open recurring intervals for one instrument without unrelated panels',async()=>{
 const f=historyPage();await f.run('open my frequent timeframes for gold');assert.deepEqual(f.calls[0].list.map(x=>x.tf),['15m','1h']);
 assert.equal(f.ask('open my frequent timeframes for unknown').steps,undefined);
});
test('select frequently used instruments at one specified interval',async()=>{
 const f=historyPage();await f.run('open my frequent markets on 15m');assert.deepEqual(f.calls[0].list.map(x=>x.k),['xau','xag']);
 assert.equal(f.ask('open my frequent markets on 2h').steps,undefined);
});
test('excluded, erased and expired history cannot populate learned chart groups',async()=>{
 const f=historyPage();f.ask('exclude gold from chart learning');await f.run('open my frequent charts');
 assert.deepEqual(f.calls,[{k:'xag',tf:'15m'}]);f.ask('forget habits');assert.equal(f.ask('open my recent charts').steps,undefined);
 const g=historyPage();g.advance(31);assert.equal(g.ask('open my frequent charts').steps,undefined);
});
test('a tie across the last recent slot asks for a narrower group',()=>{
 const f=historyPage();for(const tf of ['1m','5m','15m','30m','1h'])f.record('xau',tf);
 assert.match(f.ask('open my recent charts').text,/tie/);
});
test('restore only the previous recorded day across a calendar gap',async()=>{
 const f=historyPage();await f.run('open my previous chart day');
 assert.deepEqual(f.calls[0].list.map(p=>p.k+p.tf),['xau15m','xau1h']);
 f.advance(4);await f.run('open my previous chart day');assert.deepEqual(f.calls[1],{k:'eurusd',tf:'4h'});
});
test('recurring charts without a record today exclude the exact market and interval already seen',async()=>{
 const f=historyPage();f.record('xau','15m');await f.run('open my unvisited frequent charts');
 assert.deepEqual(f.calls[0].list.map(p=>p.k+p.tf),['xau1h','xag15m']);
});
test('weekday habits require two previous matching weekdays and cannot count today',async()=>{
 const f=historyPage();f.advance(4);f.record('xau','15m');f.record('xau','15m');
 assert.equal(f.ask('open my usual charts for this weekday').steps,undefined);
 f.advance(7);f.record('xag','15m');await f.run('open my usual charts for this weekday');
 assert.deepEqual(f.calls,[{k:'xau',tf:'15m'}]);
});
test('same-day comparison requires repeated co-occurrence, places the anchor first and respects exclusions',async()=>{
 const f=historyPage();const r=f.ask('show my charts paired with gold 15m');assert.ok(r.private);
 assert.match(r.text,/Same recorded days/);assert.doesNotMatch(r.text,/EUR/);
 await f.run('open my charts paired with gold 15m');
 assert.deepEqual(f.calls[0].list.map(p=>p.k+p.tf),['xau15m','xau1h','xag15m']);
 f.ask('exclude gold from chart learning');
 assert.equal(f.ask('open my charts paired with gold 15m').steps,undefined);
 assert.equal(f.ask('open my charts paired with silver').steps,undefined);
});
test('numbered picks preserve requested order and are consumed once',async()=>{
 const f=historyPage();f.ask('show my frequent charts');await f.run('open chart picks 3 and 1');
 assert.deepEqual(f.calls[0].list,[{k:'xag',tf:'15m'},{k:'xau',tf:'15m'}]);
 assert.equal(f.ask('open chart pick 1').steps,undefined);
});
test('resolve a tie by choosing from the offered list without another search',async()=>{
 const f=historyPage();for(const tf of ['1m','5m','15m','30m','1h'])f.record('xau',tf);
 const r=f.ask('open my recent charts');assert.match(r.text,/tie/);assert.match(r.text,/5\. Gold 5m/);
 await f.run('open chart pick 5');assert.deepEqual(f.calls,[{k:'xau',tf:'5m'}]);
});
test('combine visible chart choices across numbered pages, rejecting unseen numbers',async()=>{
 const f=historyPage();for(const tf of ['1m','5m','15m','30m','1h','4h','1d','1w'])f.record('xau',tf);
 const first=f.ask('show my recent charts');assert.match(first.text,/Page 1 of 2/);assert.match(first.text,/1\. Gold 15m/);
 assert.equal(f.ask('open chart pick 9').steps,undefined);assert.match(f.ask('chart picks page 2').text,/9\. Gold/);
 await f.run('open chart picks 9 and 1');assert.deepEqual(f.calls[0].list,[{k:'xau',tf:'1w'},{k:'xau',tf:'15m'}]);
});
test('align selected charts on a shared interval without introducing duplicates',async()=>{
 const f=historyPage();f.ask('show my frequent charts');
 assert.equal(f.ask('open chart picks 1 and 2 on 4h').steps,undefined);
 await f.run('open chart picks 1 and 3 on 4h');assert.deepEqual(f.calls[0].list,[{k:'xau',tf:'4h'},{k:'xag',tf:'4h'}]);
});
test('pair selections include the original reference chart exactly once',async()=>{
 const f=historyPage();f.ask('show my charts paired with gold 15m');await f.run('open chart pick 2');
 assert.deepEqual(f.calls[0].list,[{k:'xau',tf:'15m'},{k:'xag',tf:'15m'}]);
});
test('changed data, timeout, exclusions and cancellation invalidate chart numbers',()=>{
 for(const change of ['cancel','exclude','time','record','forget']){
  const f=historyPage();f.ask('show my frequent charts');
  if(change==='cancel')f.ask('cancel chart picks');
  if(change==='exclude')f.ask('exclude gold from chart learning');
  if(change==='time')f.advance(2/1440);
  if(change==='record')f.record('xau','1m');
  if(change==='forget')f.ask('forget habits');
  assert.equal(f.ask('open chart pick 1').steps,undefined,change);
 }
});
test('apply just the next previewed action and inspect the remainder',async()=>{
 const f=page();await f.run('preview chart setup: open gold 1h then add RSI then mark yesterday');
 const r=await f.run('apply next chart step');assert.deepEqual(f.state,['chart']);assert.match(r.text,/1\. Add RSI\n2\. Mark/);
 assert.doesNotMatch((await f.run('review chart setup')).text,/Open Gold/);
 await f.run('apply next chart step');await f.run('cancel chart setup');assert.deepEqual(f.state,['chart','ind']);
 assert.equal((await f.run('apply chart setup')).ok,false);
});
test('apply a numbered prefix as one undoable stage and prevent stale continuation after undo',async()=>{
 const f=page();await f.run('preview chart setup: add RSI then mark yesterday then save layout as NY');
 await f.run('apply chart setup through step 2');assert.deepEqual(f.state,['ind','mark']);
 await f.run('undo');assert.deepEqual(f.state,[]);assert.equal((await f.run('apply chart setup')).ok,false);
});
test('pause at the first layout write and allow a new save name after inspection',async()=>{
 const f=gridPage();await f.preview('add RSI then mark yesterday then save layout as NY');
 const r=await f.run('apply chart setup before saving');assert.match(r.text,/1\. Save layout NY/);
 assert.deepEqual(f.calls.map(s=>s.do),['ind','mark']);
 await f.edit('replace step 1 with save layout as London');await f.apply();assert.equal(f.calls[2].name,'London');
});
test('guided setup halts on the first failed step even if subsequent actions are independent',async()=>{
 const f=page('ind');await f.run('preview chart setup: add RSI then mark yesterday then save layout as NY');
 const r=await f.run('apply chart setup through step 2');assert.equal(r.ok,false);assert.deepEqual(f.calls,['ind']);
 assert.equal((await f.run('apply chart setup')).ok,false);await f.run('again');assert.deepEqual(f.calls,['ind']);
});
test('an invalid stage boundary preserves the preview and never extends its deadline',async()=>{
 const f=page();await f.run('preview chart setup: add RSI then mark yesterday');
 for(const cmd of ['apply chart setup through step 0','apply chart setup through step 3','apply chart setup before saving'])
  assert.equal((await f.run(cmd)).ok,false);
 assert.deepEqual(f.calls,[]);f.time+=119999;await f.run('apply next chart step');f.time++;
 assert.equal((await f.run('apply next chart step')).ok,false);assert.deepEqual(f.calls,['ind']);
});
test('manual changes between stages invalidate the remaining setup',async()=>{
 const f=page();await f.run('preview chart setup: add RSI then mark yesterday');
 await f.run('apply next chart step');f.state.push('manual');
 assert.equal((await f.run('apply next chart step')).ok,false);assert.deepEqual(f.calls,['ind']);
});
test('undo multiple chart requests without touching later reminders',async()=>{
 const f=page();await f.run('add RSI then mark yesterday');await f.run('add EMA');
 await f.run('remind me in 5 minutes to look');assert.ok((await f.run('undo 2 chart changes')).ok);
 assert.deepEqual(f.state,[]);assert.equal(f.mem.reminders.length,1);
 await f.run('undo');assert.deepEqual(f.mem.reminders||[],[]);
});
test('chart redo restores snapshots without running original actions again',async()=>{
 const f=page();await f.run('add RSI');await f.run('mark yesterday');await f.run('undo 2 chart changes');
 await f.run('redo chart change');assert.deepEqual(f.state,['ind']);
 await f.run('redo chart change');assert.deepEqual(f.state,['ind','mark']);assert.deepEqual(f.calls,['ind','mark']);
});
test('generic undo can be redone and a new edit discards the abandoned future',async()=>{
 const f=page();await f.run('add RSI');await f.run('mark yesterday');await f.run('undo');
 assert.ok((await f.run('redo chart change')).ok);await f.run('undo chart change');await f.run('add EMA');
 assert.equal((await f.run('redo chart change')).ok,false);assert.deepEqual(f.state,['ind','ind']);
});
test('inspect bounded chart history and avoid partial rollback when too many requested',async()=>{
 const f=page();for(let i=0;i<7;i++)await f.run('add RSI');
 assert.match((await f.run('show chart undo history')).text,/5 available to undo/);
 assert.equal((await f.run('undo 6 chart changes')).ok,false);assert.equal(f.state.length,7);
 await f.run('undo 5 chart changes');assert.equal(f.state.length,2);
});
test('clear chart undo history without discarding the reminder portion of mixed undo',async()=>{
 const f=page();await f.run('add RSI then remind me in 5 minutes to look');
 await f.run('clear chart undo history');assert.equal((await f.run('undo chart change')).ok,false);
 await f.run('undo');assert.deepEqual(f.state,['ind']);assert.deepEqual(f.mem.reminders||[],[]);
});
test('manual changes, unrelated pages and expired history prevent chart restoration',async()=>{
 const f=page();await f.run('add RSI');f.state.push('manual');assert.equal((await f.run('undo chart change')).ok,false);
 await f.run('mark yesterday');await f.run('undo chart change');assert.deepEqual(f.state,['ind','manual']);
 assert.equal((await f.run('undo chart change')).ok,false);assert.equal((await page().run('redo chart change')).ok,false);
 f.time+=600000;assert.equal((await f.run('redo chart change')).ok,false);
});
test('temporary chart checkpoints capture manual changes across undo history turnover',async()=>{
 const f=page();f.state.push('manual');assert.ok((await f.run('save chart checkpoint Before NY')).ok);
 for(let i=0;i<6;i++)await f.run('add EMA');
 const before=f.state.slice();await f.run('restore chart checkpoint before ny');
 assert.deepEqual(f.state,['manual']);assert.deepEqual(f.mem,{});
 await f.run('undo chart change');assert.deepEqual(f.state,before);
 await f.run('redo chart change');assert.deepEqual(f.state,['manual']);
});
test('checking a checkpoint is read-only and does not expose raw chart data',async()=>{
 const f=page();f.state.push('private-value');await f.run('save chart checkpoint Range');
 assert.match((await f.run('check chart checkpoint Range')).text,/matches/);
 f.state.push('manual');const r=await f.run('check chart checkpoint Range');
 assert.match(r.text,/differs/);assert.doesNotMatch(r.text,/private-value/);assert.equal(f.state.length,2);
});
test('checkpoint names are protected until explicitly replaced',async()=>{
 const f=page();await f.run('save chart checkpoint Start');f.state.push('manual');
 assert.equal((await f.run('save chart checkpoint START')).ok,false);
 await f.run('replace chart checkpoint Start');await f.run('mark yesterday');await f.run('restore chart checkpoint Start');
 assert.deepEqual(f.state,['manual']);
});
test('checkpoint list shows time remaining without renewing the lifetime or leaking across pages',async()=>{
 const f=page();await f.run('save chart checkpoint Range');f.time+=29*60000;
 assert.match((await f.run('show chart checkpoints')).text,/Range .*1 min left/);
 assert.equal((await page().run('restore chart checkpoint Range')).ok,false);
 f.time+=60000;assert.equal((await f.run('restore chart checkpoint Range')).ok,false);
});
test('forget and clear checkpoints independently of the chart and its undo history',async()=>{
 const f=page();for(let i=1;i<=4;i++)await f.run('save chart checkpoint Set '+i);
 assert.equal((await f.run('save chart checkpoint Overflow')).ok,false);
 await f.run('forget chart checkpoint Set 1');assert.ok((await f.run('save chart checkpoint Fifth')).ok);
 await f.run('add RSI');await f.run('clear chart checkpoints');assert.deepEqual(f.state,['ind']);
 assert.equal((await f.run('restore chart checkpoint Fifth')).ok,false);
 await f.run('undo');assert.deepEqual(f.state,[]);
});
test('checkpoint commands cannot smuggle additional actions into a saved routine or a label',async()=>{
 const f=page();assert.equal((await f.run('save routine unsafe: restore chart checkpoint A')).ok,false);
 assert.equal((await f.run('save chart checkpoint A then add RSI')).ok,false);assert.deepEqual(f.calls,[]);
});
test('checkpoint instructions inside multi-action requests cannot accidentally save a persistent layout',async()=>{
 const f=page();assert.equal((await f.run('add RSI then save chart checkpoint A')).ok,false);
 assert.deepEqual(f.calls,[]);assert.ok((await f.run('please save chart checkpoint A')).ok);
 assert.deepEqual(f.calls,[]);
});
test('retune one period within a ladder and keep its chart destination',async()=>{
 const f=gridPage();await f.preview('add EMA 20/50/200 to gold 15m');await f.edit('change study EMA 50 to 55');
 await f.apply();assert.deepEqual(f.calls[0].list,[{k:'xau',tf:'15m'}]);assert.deepEqual(f.calls[1].list.map(v=>v.n),[20,55,200]);
});
test('drop one period from pending additions without removing active chart studies',async()=>{
 const f=gridPage();await f.preview('add EMA 20/50/200');await f.edit('drop study EMA 50');
 await f.apply();assert.deepEqual(f.calls.map(x=>x.do),['ind']);assert.deepEqual(f.calls[0].list.map(v=>v.n),[20,200]);
});
test('merge an additional study into a chosen step with no extra chart switch',async()=>{
 const f=gridPage();await f.preview('add RSI to gold 1h then add ATR to silver 15m');
 await f.edit('step 2: add study EMA 200');await f.apply();assert.equal(f.calls.length,4);
 assert.deepEqual(f.calls[3].list.map(v=>v.t),['atr','ema']);
});
test('convert a family of averages without affecting other studies',async()=>{
 const f=gridPage();await f.preview('add EMA 20/50 and RSI 14');await f.edit('convert all EMA to SMA');
 await f.apply();assert.deepEqual(f.calls[0].list.map(v=>v.t+v.n),['sma20','sma50','rsi14']);
});
test('split studies for separate inspection and staged application',async()=>{
 const f=gridPage();await f.preview('add EMA 20/50 then save layout as NY');await f.edit('split studies');
 await f.run('apply next chart step');assert.deepEqual(f.calls[0].list,[{t:'ema',n:20}]);assert.equal(f.calls.length,1);
 await f.apply();assert.deepEqual(f.calls[1].list,[{t:'ema',n:50}]);assert.equal(f.calls[2].do,'layout');
});
test('ambiguous edits, duplicates and zero periods cannot reach the page',async()=>{
 for(const edit of ['change study EMA to 55','change study EMA 20 to 50','change study EMA 20 to 0','add study EMA 50','drop study RSI']){
  const f=gridPage();await f.preview('add EMA 20/50');assert.equal((await f.edit(edit)).ok,false,edit);assert.equal((await f.apply()).ok,false);assert.deepEqual(f.calls,[]);
 }
});
test('generate a decimal level range with exact endpoints on a named chart',async()=>{
 const f=gridPage();await f.run('draw levels from 1.101 to 1.102 every 0.00025 on EURUSD 15m');
 assert.deepEqual(f.calls[0].list,[{k:'eurusd',tf:'15m'}]);assert.deepEqual(f.calls.slice(1).map(s=>s.price),[1.101,1.10125,1.1015,1.10175,1.102]);
});
test('subdivide a descending price range into equal intervals in a preview',async()=>{
 const f=gridPage();await f.preview('draw levels from 3600 to 3500 in 4 equal intervals then add RSI');
 assert.deepEqual(f.calls,[]);await f.apply();assert.deepEqual(f.calls.slice(0,5).map(s=>s.price),[3600,3575,3550,3525,3500]);assert.equal(f.calls[5].do,'ind');
});
test('invalid level spacing prevents partial execution or rounded endpoints',async()=>{
 for(const range of ['100 to 110 every 3','1 to 2 in 3 equal intervals','100 to 110 every 0','1 to 99 every 1']){
  const f=gridPage();const r=await f.run('add RSI then draw levels from '+range);assert.equal(r.ok,false);assert.deepEqual(f.calls,[]);
 }
});
test('mirror percentage distances around a stated price without looking up a quote',async()=>{
 const f=gridPage();await f.preview('draw levels 1% and 2% around 3500 on gold 1h');
 assert.deepEqual(f.calls,[]);await f.apply();assert.deepEqual(f.calls[0].list,[{k:'xau',tf:'1h'}]);
 assert.deepEqual(f.calls.slice(1).map(s=>s.price),[3430,3465,3535,3570]);
});
test('one-sided absolute price offsets are calculated precisely',async()=>{
 for(const [side,expected] of [['above',[1.102,1.104]],['below',[1.098,1.096]]]){
  const f=gridPage();await f.run('draw levels 0.002 and 0.004 '+side+' 1.1');
  assert.deepEqual(f.calls.map(s=>s.price),expected);
 }
});
test('custom percentages follow the direction of a defined price range',async()=>{
 const f=gridPage();await f.run('draw levels at 0%, 25%, 61.8% and 100% of 3600 to 3500');
 assert.deepEqual(f.calls.map(s=>s.price),[3600,3575,3538.2,3500]);
});
test('reject mixed units, invalid interpolation and unrepresentable levels before any chart edits',async()=>{
 for(const body of ['1% and 20 around 3500','101% of 100 to 200','0.5% above 1.00000001','200 below 100','from 70000000.00000001 to 70000000.00000005 every 0.00000002']){
  const f=gridPage();const r=await f.run('add RSI then draw levels '+body);
  assert.equal(r.ok,false,body);assert.deepEqual(f.calls,[]);
 }
});
test('an unspaced thousands separator cannot create two unintended offsets',async()=>{
 const f=gridPage();const r=await f.run('draw levels 1,250 above 3500');
 assert.equal(r.ok,false);assert.deepEqual(f.calls,[]);
});
function alertsPage(){
 const f={reads:0,writes:0,items:[]};
 const env={now:Date.now,load:()=>({}),price:async()=>{f.reads++;f.onPrice?.();return 3600;},
 alerts:()=>structuredClone(f.items),saveAlerts:a=>{f.items=a;f.writes++},canGo:()=>true};
 f.run=q=>T.run(T.plan(q),env);return f;
}
test('two-sided alerts use one price observation and one save',async()=>{
 const f=alertsPage();await f.run('alert me if gold moves 1%');
 assert.equal(f.reads,1);assert.equal(f.writes,1);assert.deepEqual(f.items.map(x=>x.p),[3636,3564]);
});
test('a failed second boundary never leaves a partial pair or navigates away',async()=>{
 const f=alertsPage();const r=await f.run('alert me when gold is above 3700 and below 3650 then open journal');
 assert.equal(r.ok,false);assert.equal(r.go,null);assert.equal(f.writes,0);
});
test('capacity is checked for the full pair',async()=>{
 const f=alertsPage();f.items=Array.from({length:19},(_,id)=>({id,k:'xag',p:30+id,d:'a'}));
 assert.equal((await f.run('alert me if gold moves 1%')).ok,false);assert.equal(f.items.length,19);assert.equal(f.writes,0);
});
test('repeat skips existing alert thresholds and fills only the missing side',async()=>{
 const f=alertsPage();await f.run('alert me when gold rises above 3700');await f.run('again');assert.equal(f.writes,1);
 await f.run('alert me when gold is above 3700 and below 3500');assert.deepEqual(f.items.map(x=>x.p),[3700,3500]);
});
test('paired prices preserve thousands suffixes',async()=>{
 const f=alertsPage();await f.run('alert me when gold is above 3.7k and below 3.5k');assert.deepEqual(f.items.map(x=>x.p),[3700,3500]);
});
test('alerts added elsewhere during a quote lookup survive the write and undo',async()=>{
 const f=alertsPage();const other={k:'xag',d:'a',p:38,id:'other'};f.onPrice=()=>f.items.push(other);
 await f.run('alert me if gold moves 1%');assert.equal(f.items.length,3);await f.run('undo');assert.deepEqual(f.items,[other]);
});
function alertDesk(){
 const f={calls:[],items:[{k:'xau',p:3700,d:'a'},{k:'xau',p:3500,d:'b'},{k:'xag',p:36,d:'a'}]};
 const env={now:Date.now,load:()=>({}),alerts:()=>structuredClone(f.items),saveAlerts:a=>{f.items=a},
 onDesk:()=>true,snap:()=>JSON.stringify(f.calls),desk:s=>{f.calls.push(s);return 'OK'}};
 f.run=q=>T.run(T.plan(q),env);return f;
}
test('filter active alerts by market and direction',async()=>{
 const f=alertDesk();const r=await f.run('show my upper alerts for gold');
 assert.match(r.text,/3,700/);assert.doesNotMatch(r.text,/Silver|3,500/);assert.equal(f.items.length,3);
});
test('cancel only a precise threshold and undo without disturbing other markets',async()=>{
 const f=alertDesk();await f.run('cancel upper alert for gold at 3.7k');assert.deepEqual(f.items.map(x=>x.p),[3500,36]);
 await f.run('undo');assert.equal(f.items.length,3);
});
test('singular cancellation asks for a choice instead of clearing multiple alerts',async()=>{
 const f=alertDesk();for(const q of ['cancel my alert','cancel alert for gold','cancel alert for unknown']){
  assert.equal((await f.run(q)).ok,false);assert.equal(f.items.length,3);
 }
});
test('draw sorted alert prices for one instrument from a preview without mutating alerts',async()=>{
 const f=alertDesk();await f.run('preview my alert levels on gold 15m');assert.deepEqual(f.calls,[]);
 await f.run('apply chart setup');assert.deepEqual(f.calls[0].list,[{k:'xau',tf:'15m'}]);
 assert.deepEqual(f.calls.slice(1).map(x=>x.price),[3500,3700]);assert.equal(f.items.length,3);
});
test('a triggered alert invalidates even a revised or partly applied preview',async()=>{
 for(const cmd of ['edit chart setup: append add RSI','apply next chart step']){
  const f=alertDesk();await f.run('preview alert levels on gold');await f.run(cmd);f.items.shift();
  const count=f.calls.length;const r=await f.run('apply chart setup');assert.equal(r.ok,false);assert.equal(f.calls.length,count);
 }
});
test('again cannot delete new alerts or replay old alert prices',async()=>{
 const f=alertDesk();await f.run('cancel alerts for gold');f.items.push({k:'xau',p:4000,d:'a'});
 await f.run('again');assert.equal(f.items.length,2);
 await f.run('preview upper alert levels on gold');await f.run('apply chart setup');
 const count=f.calls.length;assert.equal(count,2);f.items.pop();await f.run('again');assert.equal(f.calls.length,count);
});
test('leading intervals attach to each market and can mix with trailing intervals',async()=>{
 const f=gridPage();await f.run('compare 15m gold, silver 1h and 4h EURUSD');
 assert.deepEqual(f.calls[0].list.map(x=>x.k+x.tf),['xau15m','xag1h','eurusd4h']);
});
test('leading interval lists build the requested market grid in full',async()=>{
 const f=gridPage();await f.run('open 15m and 1h charts for gold and silver');
 assert.deepEqual(f.calls[0].list.map(x=>x.k+x.tf),['xau15m','xau1h','xag15m','xag1h']);
});
test('unknown instruments cannot be silently mapped onto the one recognized market',async()=>{
 for(const q of ['open unknown 15m and gold 1h','open gold 15m and mystery 1h','open gold 15m and 2h']){
  const f=gridPage();const r=await f.run(q+' then add RSI');assert.equal(r.ok,false,q);assert.deepEqual(f.calls,[]);
 }
});
test('reject an unknown edit before opening or changing a single chart',async()=>{
 const f=gridPage();const r=await f.run('open gold 15m then add unknown then mark yesterday');
 assert.equal(r.ok,false);assert.match(r.text,/add unknown/);assert.deepEqual(f.calls,[]);
});
test('interval-only grids preserve the active market and reject equivalent duplicate intervals',async()=>{
 const f=gridPage();await f.run('open 15m and 1h');assert.deepEqual(f.calls[0].list.map(x=>x.tf),['15m','1h']);
 const r=await f.run('open 15m and m15');assert.equal(r.ok,false);assert.equal(f.calls.length,1);
});
test('multi-interval follow-ups retain a known market without guessing an absent one',()=>{
 const q='open it on 15m and 1h';
 assert.deepEqual(T.plan(q,{market:'xag'})[0].list.map(x=>x.k+x.tf),['xag15m','xag1h']);
 assert.equal(T.plan(q)[0].do,'gridIssue');assert.equal(T.plan('open gold 15m chart and 1h')[0].do,'charts');
});
function prepDesk(fail=false){
 const calls=[],env={now:Date.now,load:()=>({}),alerts:()=>[],onDesk:()=>true,snap:()=>JSON.stringify(calls),
 desk:s=>{calls.push(s);return 'OK'},chart:(market,frame)=>{if(fail)throw Error();calls.push({do:'chart',market,frame});return 'OK'},
 ask:s=>{calls.push(s);return 'answer'}};
 return {calls,run:(q,last)=>T.run(T.plan(q,last),env)};
}
test('preparation combines studies and levels without selecting the chart twice',async()=>{
 const f=prepDesk();await f.run('get me ready for gold 1h with RSI and EMA 50');
 assert.deepEqual(f.calls.map(x=>x.do||x.intent),['chart','ind','mark','trend','news']);
 assert.equal(f.calls[0].frame,'1h');assert.equal(f.calls[1].list.length,2);
});
test('explicit follow-up steps survive preparation and orders are still declined',async()=>{
 const f=prepDesk();await f.run('prep gold 15m then add RSI then save layout as NY');
 assert.deepEqual(f.calls.map(x=>x.do||x.intent),['chart','mark','trend','news','ind','layout']);
 assert.match((await f.run('prep gold then buy gold')).text,/never place/);
});
test('multi-market preparation opens a comparison and briefs each market once',async()=>{
 const f=prepDesk();await f.run('prep gold and silver each on 15m and 1h');
 assert.equal(f.calls[0].list.length,4);
 assert.deepEqual(f.calls.slice(1).map(x=>x.market+x.intent),['xautrend','xaunews','xagtrend','xagnews']);
 const g=prepDesk();await g.run('prep gold and silver');assert.deepEqual(g.calls[0].list.map(x=>x.k+x.tf),['xau15m','xag15m']);
});
test('preparation rejects unsupported intervals and unknown markets before changes',async()=>{
 for(const q of ['prep gold 2h','prep gold and unknown','prepare gold with mystery']){
  const f=prepDesk();assert.equal((await f.run(q)).ok,false,q);assert.deepEqual(f.calls,[]);
 }
});
test('failed preparation suppresses dependent chart briefings',async()=>{
 const f=prepDesk(true);const r=await f.run('prep gold');assert.equal(r.ok,false);assert.deepEqual(f.calls,[]);assert.match(r.text,/Skipped the briefing/);
});
test('preparation applies a new interval to a known conversational market',async()=>{
 const f=prepDesk();await f.run('get me ready for this chart on 4h',{market:'xag'});
 assert.deepEqual(f.calls[0],{do:'chart',market:'xag',frame:'4h'});
});
test('missing briefing answers count as incomplete and prevent automatic departure',async()=>{
 const env={now:Date.now,load:()=>({}),alerts:()=>[],onDesk:()=>true,snap:()=> 'chart',desk:()=> 'OK',chart:()=> 'OK',canGo:()=>true,ask:s=>s.intent==='news'?null:'answer'};
 const r=await T.run(T.plan('prep gold then open journal'),env);
 assert.equal(r.ok,false);assert.equal(r.go,null);assert.match(r.text,/3 of 5 done/);
});
test('chart-only preparation is reviewable and skips market data lookups',async()=>{
 const f=gridPage();const r=await f.preview('prep gold 1h with EMA 50 chart only');assert.ok(r.ok);
 await f.apply();assert.deepEqual(f.calls.map(s=>s.do),['chart','ind','mark']);
});
test('prepare without changing manual markings',async()=>{
 const f=prepDesk();await f.run('prep gold 1h without marks');
 assert.deepEqual(f.calls.map(x=>x.do||x.intent),['chart','trend','news']);
});
test('skip a briefing source the user does not need',async()=>{
 for(const skip of ['news','trend']){
  const f=prepDesk();await f.run('prep gold without '+skip);
  assert.deepEqual(f.calls.map(x=>x.do||x.intent),['chart','mark',skip==='news'?'trend':'news']);
 }
});
test('briefing can request a different calendar window for each market',async()=>{
 for(const [period,expected] of [["tomorrow's",'tomorrow'],["this week's",'week']]){
  const f=prepDesk();await f.run('prep gold and silver with '+period+' news');
  assert.deepEqual(f.calls.filter(x=>x.intent==='news').map(x=>x.period),[expected,expected]);
 }
});
test('price and levels briefing uses the named instrument with trend and calendar',async()=>{
 const f=prepDesk();await f.run('prep silver 1h with price and levels');
 assert.deepEqual(f.calls.slice(2).map(x=>x.intent),['price','levels','trend','news']);assert.ok(f.calls.slice(2).every(a=>a.market==='xag'));
});
test('briefings overlap two reads, keep output ordered, and finish reads before later edits',async()=>{
 let active=0,peak=0;const events=[];
 const env={load:()=>({}),alerts:()=>[],now:Date.now,onDesk:()=>true,snap:()=>JSON.stringify(events),
 desk:s=>{events.push(s.do);return 'OK'},ask:async s=>{peak=Math.max(peak,++active);if(s.intent==='trend')await new Promise(resolve=>setImmediate(resolve));active--;events.push(s.intent);return s.intent+' result'}};
 const r=await T.run(T.plan('prep gold and silver then add RSI'),env);assert.equal(peak,2);
 assert.equal(events.at(-1),'ind');assert.match(r.text,/Gold • trend .*trend result\nGold • news .*news result\nSilver • trend/);
});
test('actual missing-source messages stop departure but preserve independent results',async()=>{
 const env={load:()=>({}),alerts:()=>[],now:Date.now,onDesk:()=>true,snap:()=> 'same',canGo:()=>true,
 chart:()=> 'OK',desk:()=> 'OK',ask:a=>a.intent==='news'?'I can’t read the calendar just now (it may not be shared with this account). Nothing is guessed.':'trend available'};
 const r=await T.run(T.plan('prep gold then open journal'),env);
 assert.equal(r.ok,false);assert.equal(r.go,null);assert.match(r.text,/trend available/);assert.match(r.text,/news .*Unavailable/);
});
function briefingPage(){
 const f={now:new Date(2026,11,26,12).getTime(),calls:[],failed:true,actions:[],snap:'same'};
 const env={now:()=>f.now,load:()=>({}),alerts:()=>[],onDesk:()=>true,snap:()=>f.snap,desk:s=>{f.actions.push(s.do);return 'OK'},ask:a=>{
  f.calls.push(a);return a.market==='xag'&&a.intent==='news'&&f.failed?null:'fresh answer';
 }};
 f.run=q=>T.run(T.plan(q),env);return f;
}
test('retry only missing readings with the original calendar period and no chart mutations',async()=>{
 const f=briefingPage();const r=await f.run("prep gold and silver with tomorrow's news");assert.match(r.text,/retry missing briefing/);
 f.failed=false;f.calls=[];assert.ok((await f.run('retry missing briefing')).ok);
 assert.deepEqual(f.calls,[{market:'xag',intent:'news',key:null,period:'tomorrow'}]);assert.deepEqual(f.actions,['charts']);
 assert.match((await f.run('show briefing gaps')).text,/No missing/);
});
test('inspect briefing gaps without refetching or retaining old answers',async()=>{
 const f=briefingPage();await f.run('prep gold and silver');f.calls=[];
 const r=await f.run('show briefing gaps');assert.equal(r.text,'Silver • news');assert.deepEqual(f.calls,[]);
});
test('refresh only the requested reading type across a comparison',async()=>{
 const f=briefingPage();await f.run('prep gold and silver with price and levels');f.calls=[];
 await f.run('refresh chart briefing price');assert.deepEqual(f.calls.map(x=>x.market+x.intent),['xauprice','xagprice']);
});
test('refresh a single instrument without requesting the other panels',async()=>{
 const f=briefingPage();await f.run('prep gold and silver');f.calls=[];
 await f.run('refresh chart briefing for gold');assert.deepEqual(f.calls.map(x=>x.market+x.intent),['xautrend','xaunews']);
 assert.equal((await f.run('refresh chart briefing for unknown')).ok,false);assert.equal(f.calls.length,2);
});
test('manual chart changes, explicit forgetting and expiry invalidate briefing shortcuts',async()=>{
 for(const change of ['manual','forget','time']){
  const f=briefingPage();await f.run('prep gold and silver');f.calls=[];
  if(change==='manual')f.snap='other';
  if(change==='forget')await f.run('forget chart briefing');
  if(change==='time')f.now+=600000;
  assert.equal((await f.run('retry missing briefing')).ok,false);assert.deepEqual(f.calls,[]);
 }
});
test('forgetting a briefing also prevents again from replaying the preparation',async()=>{
 const f=briefingPage();await f.run('prep gold and silver');await f.run('forget chart briefing');f.calls=[];
 await f.run('again');assert.deepEqual(f.calls,[]);assert.deepEqual(f.actions,['charts']);
});
test('shift an entire ladder by an exact amount without moving its chart target',async()=>{
 const f=gridPage();await f.preview('draw levels at 1.1 and 1.2 on EURUSD 1h then add RSI');
 await f.edit('shift levels down by 0.001');assert.deepEqual(f.calls,[]);await f.apply();
 assert.deepEqual(f.calls[0].list,[{k:'eurusd',tf:'1h'}]);assert.deepEqual(f.calls.slice(1,3).map(x=>x.price),[1.099,1.199]);
 assert.equal(f.calls[3].do,'ind');
});
test('percentage adjustment preserves proportional rather than fixed spacing',async()=>{
 const f=gridPage();await f.preview('draw levels at 100 and 200');await f.edit('shift levels up by 2.5%');await f.apply();
 assert.deepEqual(f.calls.map(x=>x.price),[102.5,205]);
});
test('replace one numeric level by price and undo that edit',async()=>{
 const f=gridPage();await f.preview('draw levels at 100 and 200');
 const r=await f.edit('change level 200 to 225');assert.match(r.text,/Draw level 225/);
 await f.edit('undo');await f.apply();assert.deepEqual(f.calls.map(x=>x.price),[100,200]);
});
test('trim a range inclusively and keep the selector when its original first price disappears',async()=>{
 const f=gridPage();await f.preview('draw levels from 3500 to 3600 every 25 on gold 15m then save layout as NY');
 await f.edit('keep levels between 3525 and 3575');await f.apply();
 assert.deepEqual(f.calls[0].list,[{k:'xau',tf:'15m'}]);assert.deepEqual(f.calls.slice(1,4).map(x=>x.price),[3525,3550,3575]);assert.equal(f.calls[4].do,'layout');
});
test('sort a pending ladder for staged inspection without duplicate selections',async()=>{
 const f=gridPage();await f.preview('draw levels at 100, 300 and 200 on gold 1h');
 await f.edit('sort levels descending');await f.run('apply next chart step');assert.equal(f.calls[1].price,300);
 await f.apply();assert.deepEqual(f.calls.slice(1).map(x=>x.price),[300,200,100]);
});
test('price revisions reject duplicates, empty ranges, invalid results, separate targets and active alerts',async()=>{
 for(const cmd of ['shift levels down by 100','change level 200 to 100','keep levels between 1 and 2']){
  const f=gridPage();await f.preview('draw levels at 100 and 200');assert.equal((await f.edit(cmd)).ok,false);assert.deepEqual(f.calls,[]);
 }
 const g=gridPage();await g.preview('draw a line at 3500 on gold then draw a line at 30 on silver');
 assert.equal((await g.edit('shift levels up by 1')).ok,false);
 const h=alertDesk();await h.run('preview alert levels on gold');assert.equal((await h.run('edit chart setup: shift levels up by 1')).ok,false);
});
test('undo several preview edits without touching the active chart',async()=>{
 const f=gridPage();await f.preview('add RSI');await f.edit('append mark yesterday');await f.edit('append save layout as NY');
 const r=await f.edit('undo 2 edits');assert.ok(r.ok);assert.deepEqual(f.calls,[]);
 await f.apply();assert.deepEqual(f.calls.map(x=>x.do),['ind']);
});
test('redo pending changes in order, abandoning the redo path after a new edit',async()=>{
 const f=gridPage();await f.preview('add RSI');await f.edit('append mark yesterday');await f.edit('append save layout as NY');
 await f.edit('undo 2 edits');const r=await f.edit('redo');assert.match(r.text,/Mark/);assert.doesNotMatch(r.text,/NY/);
 await f.edit('append add EMA 20');assert.equal((await f.edit('redo')).ok,false);
 await f.apply();assert.deepEqual(f.calls.map(x=>x.do),['ind','mark','ind']);
});
test('reset restores the original pending plan even after the ten-edit window',async()=>{
 const f=gridPage();await f.preview('draw levels at 100 and 200');
 for(let i=0;i<12;i++)await f.edit('shift levels up by 1');
 assert.equal((await f.edit('undo 11 edits')).ok,false);await f.edit('reset');
 await f.apply();assert.deepEqual(f.calls.map(x=>x.price),[100,200]);
});
test('compare shows only the changed section and preserves the revision history',async()=>{
 const f=gridPage();await f.preview('open gold 1h then add EMA 20 then save layout as NY');await f.edit('change study EMA 20 to 50');
 const r=await f.edit('compare');assert.match(r.text,/2\. Add EMA 20[\s\S]*2\. Add EMA 50/);assert.doesNotMatch(r.text,/NY|Open Gold/);
 assert.deepEqual(f.calls,[]);await f.edit('undo');assert.match((await f.edit('compare')).text,/match the original/);
});
test('reset after staged execution cannot replay completed actions and keeps the original expiry',async()=>{
 const f=page();await f.run('preview chart setup: open gold 1h then add RSI');
 await f.run('edit chart setup: append mark yesterday');await f.run('apply next chart step');
 await f.run('edit chart setup: remove step 1');f.time+=119999;
 const r=await f.run('edit chart setup: reset');assert.match(r.text,/Add RSI/);assert.doesNotMatch(r.text,/Open Gold/);
 f.time++;assert.equal((await f.run('apply chart setup')).ok,false);assert.deepEqual(f.calls,['chart']);
});

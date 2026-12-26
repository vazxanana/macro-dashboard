import {test} from 'node:test';
import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
const T=createRequire(import.meta.url)('../assets/pet-tasks.js');
function page(){
 const f={allowed:['/#journal','/#profile'],time:new Date(2026,11,26,12).getTime()};
 const env={now:()=>f.time,load:()=>({}),alerts:()=>[],onDesk:()=>true,snap:()=> 'private-state',
 canGo:path=>{if(f.fail)throw Error();return f.allowed.includes(path)}};
 f.run=q=>T.run(T.plan(q),env);return f;
}
test('check named destinations without leaving or repeating aliases',async()=>{
 const f=page(),r=await f.run('check access to users, settings and profile');
 assert.equal(r.go,null);assert.equal(r.text,'users • unavailable\nsettings • available');
 assert.equal((await f.run('check access to journal and unknown')).ok,false);
});
test('numbered page picks bind to displayed destinations, recheck access and expire',async()=>{
 const f=page(),q='number available pages';assert.match((await f.run(q)).text,/2. profile/);
 f.allowed.unshift('/#obsidian');assert.equal((await f.run('open page pick 2')).go,'/#profile');
 assert.equal((await f.run('open page pick 2')).ok,false);
 await f.run(q);f.allowed=[];assert.equal((await f.run('open page pick 1')).go,null);
 f.allowed=['/#journal'];await f.run(q);f.time+=120000;assert.equal((await f.run('open page pick 1')).ok,false);
});
test('guard applies to both fallback destinations',async()=>{
 const f=page(),q='open users or fall back to journal if no chart work is pending';
 await f.run('preview prep gold 1h');assert.equal((await f.run(q)).go,null);
 f.time+=120001;assert.equal((await f.run(q)).go,'/#journal');
 f.fail=true;assert.equal((await f.run(q)).go,null);
});
test('deadlines ordered by expiry without private labels or extending drafts',async()=>{
 const f=page(),q='show chart work deadlines';await f.run('save chart checkpoint Secret');await f.run('preview prep silver 1h');
 f.time+=30000;const r=await f.run(q);
 assert.match(r.text,/preparation • 90 seconds left\ntemporary checkpoint • 1770 seconds left/);assert.doesNotMatch(r.text,/secret|silver/i);
 f.time+=90000;assert.doesNotMatch((await f.run(q)).text,/preparation/);
});
import {readFileSync} from 'node:fs';
import {runInNewContext} from 'node:vm';
function depart(){
 const source=readFileSync(new URL('../assets/global-companion.js',import.meta.url),'utf8');
 const code=source.slice(source.indexOf(' let pendingDeparture='),source.indexOf(' async function doSteps('));
 const f={time:100,buttons:[],timers:[],visits:[],raw:'mine',allowed:true};
 const ctx={disposed:false,identityReady:true,busy:false,carryKey:'account',status:{},input:{value:''},document:{hidden:false},
 Date:{now:()=>f.time},location:{href:'current',assign:t=>f.visits.push(t)},setTimeout:fn=>f.timers.push(fn),
 element:(tag,c,textContent)=>({textContent,remove(){this.removed=true}}),feedback:{append:b=>f.buttons.push(b)},
 sessionStorage:{getItem:()=>f.raw,removeItem:()=>{f.raw=null}},linkAllows:()=>f.allowed,petWorld:{canGo:()=>f.allowed}};
 f.ctx=ctx;f.queue=runInNewContext(code+'\nqueueDeparture',ctx);f.queue('/pro','current','mine');return f;
}
test('pause delayed departure and resume only with unchanged authorization',()=>{
 for(const allowed of [true,false]){
  const f=depart();f.buttons[0].onclick();f.timers[0]();assert.deepEqual(f.visits,[]);
  f.allowed=allowed;f.buttons[0].onclick();f.timers[1]();
  assert.deepEqual(f.visits,allowed?['/pro']:[]);assert.ok(f.buttons.every(b=>b.removed));assert.equal(f.raw,allowed?'mine':null);
 }
});
test('unfinished input prevents departure without erasing the draft',()=>{
 const f=depart();f.ctx.input.value='new question';f.timers[0]();assert.deepEqual(f.visits,[]);
 assert.equal(f.ctx.input.value,'new question');assert.match(f.ctx.status.textContent,/unfinished/);assert.equal(f.raw,null);
});
test('background page cannot execute delayed navigation',()=>{
 const f=depart();f.ctx.document.hidden=true;f.timers[0]();assert.deepEqual(f.visits,[]);assert.match(f.ctx.status.textContent,/background/);
});
test('late timers and expired pauses cannot redirect or clear newer handoffs',()=>{
 for(const pause of [false,true]){
  const f=depart();if(pause)f.buttons[0].onclick();f.raw='other';f.time+=pause?30000:5000;
  f.timers.at(-1)();f.buttons[0].onclick();assert.deepEqual(f.visits,[]);assert.equal(f.raw,'other');assert.match(f.ctx.status.textContent,/expired/);
 }
});
function site15(){
 const src=readFileSync(new URL('../assets/global-companion.js',import.meta.url),'utf8');
 const code=src.slice(src.indexOf('const pages='),src.indexOf('function displayContext('))+src.slice(src.indexOf(' let pendingDeparture='),src.indexOf(' async function doSteps('));
 const f={buttons:[],visits:[],timers:[],links:[],status:{},input:{value:'open markets'}};
 f.link=(pathname,blocked='')=>f.links.push({origin:'local',pathname,closest:q=>blocked&&q.includes(blocked)?{}:null,getClientRects:()=>[{}]});
 f.link('/markets');f.link('/toolbox');
 const ctx={disposed:false,identityReady:true,busy:false,document:{querySelectorAll:()=>f.links,hidden:false},getComputedStyle:()=>({visibility:'visible'}),
 location:{origin:'local',href:'local/pro',pathname:'/pro',assign:t=>f.visits.push(t)},setTimeout:fn=>f.timers.push(fn),
 element:(tag,c,textContent)=>({textContent,remove(){}}),feedback:{append:b=>f.buttons.push(b)},clearRecovery:()=>{},input:f.input,status:f.status,petWorld:{canGo:()=>true}};
 f.open=runInNewContext(code+'\nopenSiteLink',ctx);return f;
}
test('direct site commands get cancellable navigation with live link recheck',()=>{
 for(const mode of ['cancel','removed','ok']){
  const f=site15();f.open('/markets');assert.deepEqual(f.visits,[]);
  if(mode==='cancel')f.buttons[1].onclick();
  if(mode==='removed')f.links.shift();
  f.timers[0]();assert.deepEqual(f.visits,mode==='ok'?['/markets']:[]);
 }
});
test('direct page requests do not reload an already open chart',()=>{
 const f=site15();f.open('/pro');assert.match(f.status.textContent,/Already on/);assert.deepEqual(f.timers,[]);
});
test('unavailable page offers only verified alternative routes once',()=>{
 const f=site15();f.open('/backtest');assert.equal(f.status.textContent,'Page unavailable here. Available links • markets, toolbox');assert.deepEqual(f.timers,[]);
});
test('disabled or inert header links cannot trigger navigation',()=>{
 for(const blocked of ['aria-disabled','inert','[disabled]']){
  const f=site15();f.link('/backtest',blocked);f.open('/backtest');assert.deepEqual(f.timers,[]);assert.match(f.status.textContent,/unavailable/);
 }
});
test('count actions and undoable draft edits without revealing labels',async()=>{
 const f=page();await f.run('preview prep gold 1h reading price');await f.run('set prep panel 1 to 15m');
 const r=await f.run('count pending chart actions');assert.match(r.text,/preparation • \d+ steps • 1 edit available/);assert.doesNotMatch(r.text,/Gold|15m/);
});
test('urgent review shows pending steps without consuming preparation or extending it',async()=>{
 const f=page();await f.run('preview prep gold 1h reading price');f.time+=80000;
 const r=await f.run('review most urgent chart draft');assert.match(r.text,/40 seconds left/);assert.match(r.text,/Gold/);
 assert.ok((await f.run('review prep')).ok);f.time+=40000;assert.equal((await f.run('review most urgent chart draft')).ok,false);
});
test('guarded navigation checks again if work starts during a pause',async()=>{
 for(const q of ['open journal if no chart work is pending','open users or fall back to journal if no chart work is pending']){
  const p=page(),r=await p.run(q),f=depart();assert.ok(r.departureReady());
  f.queue(r.go,'current',null,false,r.departureReady);f.buttons[2].onclick();
  await p.run('preview prep gold 1h');f.buttons[2].onclick();
  assert.deepEqual(f.visits,[]);assert.match(f.ctx.status.textContent,/Chart work/);
 }
});
async function recovery15(){
 const f={state:[],time:new Date(2026,11,26,12).getTime(),fail:2};
 const env={now:()=>f.time,load:()=>({}),alerts:()=>[],onDesk:()=>true,snap:()=>JSON.stringify(f.state),
 undesk:s=>{f.state=JSON.parse(s)},desk:s=>{if(s.k==='zoom'&&!--f.fail)throw Error('failed');f.state.push(s);return 'OK'}};
 f.run=q=>T.run(T.plan(q),env);await f.run('zoom in 4 times then save layout as Secret');assert.equal(f.state.length,1);return f;
}
test('recovery readiness distinguishes manual change and expiry without naming the layout',async()=>{
 const f=await recovery15(),q='check chart recovery',r=await f.run(q);
 assert.match(r.text,/4 unfinished actions • 1 layout save/);assert.doesNotMatch(r.text,/Secret/);
 f.state.push({manual:true});assert.match((await f.run(q)).text,/chart changed/);
 f.time+=120000;assert.match((await f.run(q)).text,/expired/);
});
test('discard only unfinished work, leaving completed zoom intact',async()=>{
 const f=await recovery15();assert.ok((await f.run('discard unfinished chart steps')).ok);
 assert.equal((await f.run('inspect unfinished chart steps')).ok,false);assert.equal(f.state.length,1);
});
test('preview recovery without layout saves and run remaining increments only',async()=>{
 const f=await recovery15(),r=await f.run('preview unfinished chart steps without saves');
 assert.ok(r.ok,r.text);assert.doesNotMatch(r.text,/Secret/);assert.equal(f.state.length,1);
 await f.run('apply chart setup');assert.deepEqual(f.state.map(s=>s.k),Array(4).fill('zoom'));
});
test('recover only a prefix and preserve retry after an invalid number',async()=>{
 const f=await recovery15(),q='preview unfinished chart steps through step ';
 assert.equal((await f.run(q+'5')).ok,false);assert.ok((await f.run(q+'2')).ok);
 await f.run('apply chart setup');assert.deepEqual(f.state.map(s=>s.k),Array(3).fill('zoom'));
});
async function points15(){
 const f={time:Date.now(),snap:'private snapshot'};
 const env={now:()=>f.time,load:()=>({}),alerts:()=>[],onDesk:()=>true,snap:()=>f.snap};
 f.run=q=>T.run(T.plan(q),env);
 await f.run('save chart checkpoint First');f.time+=60000;f.snap='other snapshot';await f.run('save chart checkpoint Other');
 f.time+=60000;f.snap='private snapshot';await f.run('save chart checkpoint Latest');return f;
}
test('preview checkpoint consolidation without removing any copies',async()=>{
 const f=await points15(),r=await f.run('preview checkpoint cleanup');assert.match(r.text,/Remove First • keep Latest\nFree slots after cleanup • 2/);
 assert.doesNotMatch(r.text,/private/);assert.match((await f.run('show chart checkpoints')).text,/First/);
});
test('consolidate only duplicates, preserving newest snapshot and original deadline',async()=>{
 const f=await points15();f.time+=60000;assert.ok((await f.run('consolidate duplicate chart checkpoints')).ok);
 const r=await f.run('show chart checkpoints');assert.doesNotMatch(r.text,/First/);assert.match(r.text,/Latest • 29 min/);assert.match(r.text,/Other/);
 assert.equal(f.snap,'private snapshot');
});
test('forecast distinct states lost when older duplicate expires first',async()=>{
 const f=await points15(),r=await f.run('check checkpoint coverage in 29 minutes');
 assert.match(r.text,/Free slots • 3 • Distinct snapshots left • 1\nLast copies expiring • Other/);assert.doesNotMatch(r.text,/First|private/);
});
test('swap occupied names without extending the lifetime of either snapshot',async()=>{
 const f=await points15();assert.ok((await f.run('swap chart checkpoint names First with Other')).ok);
 const r=await f.run('find matching chart checkpoints');assert.match(r.text,/Other/);assert.doesNotMatch(r.text,/First/);
 f.time+=28*60000;const names=await f.run('show chart checkpoints');assert.doesNotMatch(names.text,/Other/);assert.match(names.text,/First/);
});
async function history15(){
 const f={time:Date.now(),state:[],restores:0};
 const env={now:()=>f.time,load:()=>({}),alerts:()=>[],onDesk:()=>true,snap:()=>JSON.stringify(f.state),
 desk:s=>{f.state.push(s);return 'OK'},undesk:s=>{f.restores++;if(!f.fail)f.state=JSON.parse(s)}};
 f.run=q=>T.run(T.plan(q),env);
 await f.run('save chart checkpoint Base');await f.run('add RSI');await f.run('save chart checkpoint Secret');
 await f.run('add EMA 20');await f.run('mark yesterday');return f;
}
test('undo preview shows affected drafts and resulting counts without checkpoint names',async()=>{
 const f=await history15();await f.run('preview prep gold 1h');
 const r=await f.run('preview undo 2 chart changes');assert.match(r.text,/1 available to undo, 2 to redo/);
 assert.match(r.text,/Target checkpoint • yes\nWould clear • preparation/);assert.doesNotMatch(r.text,/Secret|Gold/);
 assert.equal(f.restores,0);assert.ok((await f.run('review prep')).ok);
});
test('guarded history move protects drafts but allows checkpoint-only state',async()=>{
 const f=await history15(),q='undo chart change if no drafts are pending';await f.run('preview prep gold 1h');
 assert.equal((await f.run(q)).ok,false);assert.equal(f.restores,0);
 await f.run('cancel prep');assert.ok((await f.run(q)).ok);assert.equal(f.restores,1);
});
test('back up before undo and never replace a conflicting name',async()=>{
 const f=await history15();assert.equal((await f.run('undo chart change saving current as secret')).ok,false);assert.equal(f.restores,0);
 assert.ok((await f.run('undo 2 chart changes saving current as Safety')).ok);assert.equal(f.state.length,1);
 assert.ok((await f.run('restore chart checkpoint Safety')).ok);assert.equal(f.state.length,3);
});
test('nearest checkpoint follows history distance and rejects expired points',async()=>{
 const f=await history15();assert.ok((await f.run('undo to nearest chart checkpoint')).ok);assert.equal(f.state.length,1);
 await f.run('undo to nearest chart checkpoint');assert.equal(f.state.length,0);
 await f.run('redo to nearest chart checkpoint');assert.equal(f.state.length,1);
 f.time+=1800000;assert.equal((await f.run('undo to nearest chart checkpoint')).ok,false);
});
test('failed undo keeps the pre-restore checkpoint and reports it',async()=>{
 const f=await history15();f.fail=true;
 const r=await f.run('undo chart change saving current as Safety');assert.equal(r.ok,false);assert.match(r.text,/backup kept/);
 assert.match((await f.run('find matching chart checkpoints')).text,/Safety/);
});
test('change timeline keeps category and position without private details after branching',async()=>{
 const f=await history15(),q='show chart change timeline';await f.run('undo chart change');
 const r=await f.run(q);assert.match(r.text,/Undo 1 • indicators\nRedo 1 • drawings/);
 assert.doesNotMatch(r.text,/Secret|RSI|EMA/);
 await f.run('zoom in');const branch=await f.run(q);assert.doesNotMatch(branch.text,/Redo|drawings/);assert.match(branch.text,/Undo 1 • views/);
});
test('preview contiguous changes without moving the cursor and stop at a mixed request',async()=>{
 const f=await history15();await f.run('add EMA 50 then mark yesterday');await f.run('add RSI 14');await f.run('add EMA 20');
 const r=await f.run('preview undo consecutive indicators');assert.match(r.text,/2 chart requests/);assert.equal(f.restores,0);
 assert.match((await f.run('show chart change timeline')).text,/Undo 3 • indicators \+ drawings/);
});
test('consecutive undo and redo restore the entire matching run in one operation each',async()=>{
 const f=await history15();await f.run('undo chart change');
 assert.ok((await f.run('undo consecutive indicators')).ok);assert.deepEqual(f.state,[]);
 assert.ok((await f.run('redo consecutive indicators')).ok);assert.equal(f.state.length,2);assert.equal(f.restores,3);
 assert.equal((await f.run('redo consecutive indicators')).ok,false);
});
test('rollback incomplete change only if it is the latest applied chart request',async()=>{
 const f=await recovery15();assert.match((await f.run('show chart change timeline')).text,/incomplete request/);
 assert.ok((await f.run('undo last incomplete chart change')).ok);assert.deepEqual(f.state,[]);
 await f.run('add RSI');assert.equal((await f.run('undo last incomplete chart change')).ok,false);assert.equal(f.state.length,1);
});
test('forecast rollover and discarded redo with active checkpoint coverage',async()=>{
 const f=await history15();await f.run('undo chart change');
 const r=await f.run('forecast chart history after 5 changes');
 assert.match(r.text,/leaving history • 2\nRedo steps cleared • 1\nDistinct snapshots without another copy • 1/);assert.equal(f.restores,1);
});
test('protect impending losses atomically and do not duplicate live checkpoints',async()=>{
 const f=await history15();await f.run('clear chart checkpoints');await f.run('undo chart change');
 await f.run('save chart checkpoint Backup 2');
 const q='protect chart history for 5 changes as Backup';
 assert.equal((await f.run(q)).ok,false);assert.doesNotMatch((await f.run('show chart checkpoints')).text,/Backup 1/);
 await f.run('forget chart checkpoint Backup 2');assert.ok((await f.run(q)).ok);
 assert.match((await f.run('forecast chart history after 5 changes')).text,/without another copy • 0/);
 await f.run('add EMA 30');await f.run('restore chart checkpoint Backup 3');assert.equal(f.state.at(-1).do,'mark');
});
test('clear redo branch alone leaves timeline and undo available',async()=>{
 const f=await history15();await f.run('undo chart change');assert.ok((await f.run('clear chart redo only')).ok);
 assert.equal((await f.run('redo chart change')).ok,false);assert.doesNotMatch((await f.run('show chart change timeline')).text,/drawings/);
 assert.ok((await f.run('undo chart change')).ok);assert.equal(f.state.length,1);
});
test('warn before an uncovered snapshot rolls off only when opted in',async()=>{
 const f=await history15();await f.run('clear chart checkpoints');await f.run('enable chart history warnings');
 assert.doesNotMatch((await f.run('zoom in')).text,/oldest snapshot/);
 assert.match((await f.run('zoom in')).text,/oldest snapshot/);
 await f.run('protect chart history for 2 changes as Safe');assert.doesNotMatch((await f.run('zoom in')).text,/oldest snapshot/);
 await f.run('disable chart history warnings');assert.doesNotMatch((await f.run('zoom in')).text,/oldest snapshot/);
});
async function refresh15(){
 const f={time:new Date(2026,11,26,12).getTime(),calls:[]};
 const env={now:()=>f.time,load:()=>({}),alerts:()=>[],onDesk:()=>true,snap:()=> 'stable',desk:()=> 'OK',
 ask:a=>{f.calls.push(a.market+a.intent);f.time+=f.delay||0;return (f.missing??(a.market+a.intent==='xagnews'))?null:'private answer'}};
 f.run=q=>T.run(T.plan(q),env);await f.run("prep gold and silver with tomorrow's news");
 f.calls=[];assert.ok((await f.run('preview briefing refresh')).ok);return f;
}
test('restore refresh order via redo and invalidate redo after another edit',async()=>{
 const f=await refresh15();await f.run('keep refresh items 4 and 1');await f.run('undo refresh plan edit');
 assert.match((await f.run('redo refresh plan edit')).text,/1\. Silver • news/);
 await f.run('undo refresh plan edit');await f.run('keep refresh item 2');assert.equal((await f.run('redo refresh plan edit')).ok,false);
 assert.deepEqual(f.calls,[]);
});
test('reset the remaining plan without restoring completed batches or extending expiry',async()=>{
 const f=await refresh15();await f.run('apply next refresh batch');f.time+=100000;await f.run('keep refresh item 2');
 const r=await f.run('reset refresh plan');assert.match(r.text,/20 seconds/);assert.doesNotMatch(r.text,/Gold/);
 await f.run('apply refresh plan');assert.deepEqual(f.calls,['xautrend','xaunews','xagtrend','xagnews']);
});
test('inspect omitted readings without including results or making requests',async()=>{
 const f=await refresh15();await f.run('keep refresh items 1 and 3');const r=await f.run('show omitted refresh items');
 assert.match(r.text,/Silver • news \(tomorrow\) • missing/);assert.doesNotMatch(r.text,/trend|private/);assert.deepEqual(f.calls,[]);
});
test('append only unavailable omitted readings preserving current priority',async()=>{
 const f=await refresh15();await f.run('keep refresh item 3');await f.run('restore omitted missing readings');
 await f.run('apply refresh plan');assert.deepEqual(f.calls,['xagtrend','xagnews']);
});
test('interleave market queues without changing per-market priorities',async()=>{
 const f=await refresh15();await f.run('keep refresh items 2, 1, 3 and 4');await f.run('interleave refresh markets');
 await f.run('apply refresh plan');assert.deepEqual(f.calls,['xaunews','xagtrend','xautrend','xagnews']);
});
test('batch preview pairs consecutive requests with windows and a final single item',async()=>{
 const f=await refresh15();await f.run('keep refresh items 2, 4 and 1');
 const r=await f.run('show refresh batches');
 assert.match(r.text,/Batch 1 • Gold news \(tomorrow\) \+ Silver news \(tomorrow\)\nBatch 2 • Gold trend/);
 assert.doesNotMatch(r.text,/private/);assert.deepEqual(f.calls,[]);
});
test('exact request budget preserves the unattempted suffix and rejects invalid sizes',async()=>{
 const f=await refresh15();for(const n of [0,5])assert.equal((await f.run('apply next '+n+' refresh items')).ok,false);
 assert.deepEqual(f.calls,[]);assert.ok((await f.run('apply next 3 refresh items')).ok);
 assert.deepEqual(f.calls,['xautrend','xaunews','xagtrend']);const r=await f.run('review refresh plan');
 assert.match(r.text,/1\. Silver • news/);assert.doesNotMatch(r.text,/Gold|trend/);
});
test('oldest success prioritizes items never successfully retrieved',async()=>{
 const f=await refresh15();await f.run('prioritize oldest successful readings');await f.run('apply next 1 refresh item');
 assert.deepEqual(f.calls,['xagnews']);
});
test('filter recent successes only, leaving unavailable items even when just attempted',async()=>{
 const f=await refresh15();f.time+=5000;
 await f.run('skip successful refreshes under 5 seconds');assert.match((await f.run('review refresh plan')).text,/2 batches/);
 await f.run('skip successful refreshes under 6 seconds');await f.run('apply refresh plan');assert.deepEqual(f.calls,['xagnews']);
});
test('narrow a partially selected plan to readings present for every selected market',async()=>{
 const f=await refresh15();await f.run('keep refresh items 2, 1 and 3');await f.run('keep comparable refreshes');
 await f.run('apply refresh plan');assert.deepEqual(f.calls,['xautrend','xagtrend']);
});
test('serial refresh stops at the first failure without launching another request',async()=>{
 const f=await refresh15();await f.run('prioritize missing refreshes');
 const r=await f.run('apply refresh plan one at a time until failure');assert.match(r.text,/3 refresh items remain/);
 assert.deepEqual(f.calls,['xagnews']);
});
test('pause on a recovered reading even when both answers succeed',async()=>{
 const f=await refresh15();f.missing=false;await f.run('prioritize missing refreshes');
 const r=await f.run('apply refresh plan until availability changes');assert.match(r.text,/availability changed/);
 assert.deepEqual(f.calls,['xagnews','xautrend']);assert.match((await f.run('review refresh plan')).text,/1\. Gold • news/);
});
test('elapsed budget stops between pairs and preserves remaining requests',async()=>{
 const f=await refresh15();f.delay=600;assert.equal((await f.run('apply refresh plan for 0 seconds')).ok,false);
 assert.match((await f.run('apply refresh plan for 1 second')).text,/Time budget reached/);assert.equal(f.calls.length,2);
 await f.run('apply refresh plan');assert.equal(f.calls.length,4);
});
test('explicit requeue only appends failed attempts once to a partial plan',async()=>{
 const f=await refresh15();await f.run('prioritize missing refreshes');await f.run('apply next refresh batch');
 assert.ok((await f.run('requeue failed refresh items')).ok);assert.equal((await f.run('requeue failed refresh items')).ok,false);
 await f.run('apply refresh plan');assert.deepEqual(f.calls,['xagnews','xautrend','xaunews','xagtrend','xagnews']);
});
test('repeated failure delay skips recent repeat outages and honors the cutoff',async()=>{
 const f=await refresh15();await f.run('apply refresh plan');await f.run('preview briefing refresh');f.calls=[];
 const q='skip repeated failures under 10 seconds';await f.run(q);assert.doesNotMatch((await f.run('review refresh plan')).text,/missing/);
 await f.run('reset refresh plan');f.time+=10000;await f.run(q);assert.match((await f.run('review refresh plan')).text,/missing/);assert.deepEqual(f.calls,[]);
});
function mistake15(){
 const mem=new Map(),store=()=>({getItem:k=>mem.get(k),setItem:(k,v)=>mem.set(k,v),removeItem:k=>mem.delete(k)});
 const f={time:new Date(2026,11,5,12).getTime(),calls:[]},b=T.brain('member',store,store,()=>f.time);
 const env={now:()=>f.time,load:()=>({}),alerts:()=>[],onDesk:()=>true,snap:()=>JSON.stringify(f.calls),desk:s=>{f.calls.push(s);return 'OK'}};
 f.ask=q=>b.respond(q);f.run=q=>T.run(f.ask(q)?.steps||T.plan(q),env);
 const record=(market='xau')=>b.observe([{do:'chart',market,frame:'1h'}]);
 f.ask('learn my habits');record();f.time+=7*86400000;record();f.ask('log mistake private lapse');
 f.time+=6*86400000;record();record('xag');f.time+=86400000;record();f.ask('log mistake private lapse');
 f.time+=86400000;record();record('eurusd');return f;
}
test('chart changes around a date exclude hidden instruments and private labels',()=>{
 const f=mistake15(),q='review chart changes around mistake 2',r=f.ask(q);
 assert.match(r.text,/Absent from selected day • Silver 1h/);assert.doesNotMatch(r.text,/private/);
 f.ask('exclude silver from chart learning');assert.doesNotMatch(f.ask(q).text,/Silver/);
});
test('adjacent label evidence distinguishes unknown dates from recorded dates',()=>{
 const f=mistake15(),r=f.ask('review adjacent days for mistake 2 on gold 1h');
 assert.match(r.text,/Before • 1 match • 0 other charts only • 1 unknown/);assert.match(r.text,/Same day • 2 matches/);
});
test('three-day replay requires exact calendar neighbors and applies individually',async()=>{
 const f=mistake15(),q=i=>'preview surrounding replays for mistake '+i+' on gold 1h';
 assert.equal(f.ask(q(1)).steps,undefined);assert.ok((await f.run(q(2))).ok);assert.deepEqual(f.calls,[]);
 for(let i=0;i<3;i++)await f.run('apply next replay');
 assert.deepEqual(f.calls.filter(x=>x.do==='replay'&&!x.off).map(x=>x.days),[2,1,0]);assert.doesNotMatch(JSON.stringify(f.calls),/private/);
});
test('weekday replay skips earlier same-label dates and stops after corrections',async()=>{
 const f=mistake15(),q='preview weekday match for mistake 2 on gold 1h';
 assert.ok((await f.run(q)).ok);await f.run('apply next replay');assert.equal(f.calls.find(x=>x.do==='replay').days,15);
 f.ask('correct mistake 1 different');assert.equal((await f.run('apply next replay')).ok,false);
});
function tip15(enabled=true,baseline=false){
 const mem=new Map(),store=()=>({getItem:k=>mem.get(k),setItem:(k,v)=>mem.set(k,v),removeItem:k=>mem.delete(k)});
 const f={time:new Date(2026,11,5,12).getTime()},b=T.brain('member',store,store,()=>f.time);
 f.ask=q=>b.respond(q);f.open=(frame='1h')=>b.observe([{do:'chart',market:'xau',frame}],{ok:true});
 f.ask('learn my habits');if(enabled)f.ask('enable chart mistake reminders');
 f.ask('when I rush, remind me to check my checklist');
 f.calls=[];
 const env={now:()=>f.time,load:()=>({}),alerts:()=>[],onDesk:()=>true,snap:()=>JSON.stringify(f.calls),desk:s=>{f.calls.push(s);return 'OK'}};
 f.run=q=>T.run(f.ask(q)?.steps||T.plan(q),env);
 if(baseline){f.open();f.time+=86400000;}
 for(let i=0;i<3;i++){f.open();f.ask('log mistake rush');f.time+=86400000;}
 return f;
}
test('opted-in hint uses prior dates only and never discloses the rule automatically',()=>{
 const f=tip15(),hint=f.open();assert.match(hint,/review chart reminder/);assert.doesNotMatch(hint,/rush|checklist|gold/i);
 assert.equal(f.open(),undefined);assert.equal(tip15(false).open(),undefined);assert.equal(tip15().open('4h'),undefined);
 const quiet=tip15();quiet.ask('use planning only recaps');assert.equal(quiet.open(),undefined);
});
test('private response review rechecks rule and learning status',()=>{
 const f=tip15();f.open();const r=f.ask('review chart reminder');assert.ok(r.private);assert.match(r.text,/check my checklist/);
 f.ask('pause response 1');assert.doesNotMatch(f.ask('review chart reminder').text,/checklist/);
});
test('chart reminder evidence expires without exposing the mistake label',()=>{
 const f=tip15();f.open();const r=f.ask('explain chart reminder');assert.match(r.text,/3 of 3 prior chart days/);assert.doesNotMatch(r.text,/rush/);
 f.time+=120000;assert.doesNotMatch(f.ask('explain chart reminder').text,/Gold/);
});
test('suppress chart reminders today only and resume automatically next day',()=>{
 const f=tip15();f.ask('skip chart mistake reminders today');assert.equal(f.open(),undefined);
 f.time+=86400000;assert.match(f.open(),/review chart reminder/);
});
test('chart response votes require review and a second negative day suppresses later reminders',()=>{
 const f=tip15(),vote='this chart reminder did not help';f.open();
 assert.match(f.ask(vote).text,/before rating/);
 for(let i=0;i<2;i++){
  f.ask('review chart reminder');assert.match(f.ask(vote).text,/rating saved/);f.time+=86400000;
  if(!i)assert.match(f.open(),/review chart reminder/);
 }
 assert.equal(f.open(),undefined);assert.equal(f.ask('mistake history').text.split('\n').length,3);
});
test('chart-specific mute suppresses tips without excluding chart learning and can be lifted',()=>{
 const f=tip15();f.open();assert.match(f.ask('mute reminders for this chart').text,/Gold 1h/);f.time+=86400000;
 assert.equal(f.open(),undefined);assert.match(f.ask('restore chart reminders for gold 1h').text,/removed/);
 f.time+=86400000;assert.match(f.open(),/review chart reminder/);
});
test('reminder replay uses three earlier matches without label or action and rechecks paused rules',async()=>{
 const f=tip15();f.open();const q='preview chart reminder replays';
 assert.doesNotMatch(JSON.stringify(f.ask(q).steps),/rush|checklist/);
 assert.ok((await f.run(q)).ok);await f.run('apply next replay');assert.equal(f.calls.find(s=>s.do==='replay'&&!s.off).days,1);
 f.ask('pause response 1');assert.equal((await f.run('apply next replay')).ok,false);
});
test('reminder contrast requires a genuine earlier date without the matching log',async()=>{
 const q='preview chart reminder contrast',a=tip15();a.open();assert.equal(a.ask(q).steps,undefined);
 const f=tip15(true,true);f.open();assert.ok((await f.run(q)).ok);
 await f.run('apply next replay');await f.run('apply next replay');
 assert.deepEqual(f.calls.filter(s=>s.do==='replay'&&!s.off).map(s=>s.days),[4,1]);
});
function question15(){
 const mem=new Map(),store=()=>({getItem:k=>mem.get(k),setItem:(k,v)=>mem.set(k,v),removeItem:k=>mem.delete(k)});
 const f={time:new Date(2026,11,5,12).getTime()},b=T.brain('member',store,store,()=>f.time);
 f.ask=q=>b.respond(q);f.ask('learn my habits');f.ask('add goal confidential objective');f.ask('link chart for goal 1 to silver 15m');
 b.observe([{do:'chart',market:'xau',frame:'1h'}]);return f;
}
test('resolve pending intent from linked goal without passing private metadata',()=>{
 const f=question15();f.ask('positioning?');assert.deepEqual(f.ask('use market from goal 1'),{ask:{market:'xag',intent:'cot'}});
});
test('reject excluded chart record without losing pending question',()=>{
 const f=question15();f.ask('trend?');assert.deepEqual(f.ask('use market from chart record 1').ask,{market:'xau',intent:'trend'});
 f.ask('exclude gold from chart learning');f.ask('price?');assert.equal(f.ask('use market from chart record 1').ask,undefined);
 assert.equal(f.ask('silver').ask.intent,'price');
});
test('change requested reading without extending the original clarification deadline',()=>{
 const f=question15();f.ask('trend?');f.time+=110000;f.ask('change market question to positioning');
 assert.equal(f.ask('gold').ask.intent,'cot');f.ask('trend?');f.time+=110000;f.ask('change market question to price');f.time+=10000;
 assert.match(f.ask('show market question sources').text,/No market question/);
});
test('multi-market clarification rejects aliases and unknowns, then reads in requested order',async()=>{
 const f=question15();f.ask('levels?');
 for(const q of ['gold and xau','silver and unknown','gold and submit order'])assert.equal(f.ask('check these markets '+q).steps,undefined);
 const calls=[];await T.run(f.ask('check these markets silver and gold').steps,{load:()=>({}),alerts:()=>[],now:()=>f.time,onDesk:()=>false,ask:x=>{calls.push(x);return 'ok'}});
 assert.deepEqual(calls.map(x=>x.market+x.intent),['xaglevels','xaulevels']);
});
test('market source list preserves question, omits titles and counts the deadline down',()=>{
 const f=question15();f.ask('price?');f.time+=15000;const r=f.ask('show market question sources');
 assert.ok(r.private);assert.match(r.text,/Goal 1 • Silver\nChart record 1 • Gold\n105 seconds/);assert.doesNotMatch(r.text,/confidential/);
 assert.equal(f.ask('gold').ask.intent,'price');
});
function topics15(){
 const mem=new Map(),store=()=>({getItem:k=>mem.get(k),setItem:(k,v)=>mem.set(k,v),removeItem:k=>mem.delete(k)});
 const f={time:Date.now(),calls:[]},b=T.brain('member',store,store,()=>f.time);
 for(const [market,intent] of [['xag','trend'],['xau','price'],['xau','trend']])b.remember({market,intent});
 const env={now:()=>f.time,load:()=>({}),alerts:()=>[],onDesk:()=>true,snap:()=>JSON.stringify(f.calls),
 desk:s=>{f.calls.push(s);return 'OK'},ask:x=>{f.calls.push(x.market+x.intent);return 'reading'}};
 f.ask=q=>b.respond(q);f.run=q=>T.run(f.ask(q)?.steps||T.plan(q),env);return f;
}
test('preview topic charts in chosen order with independent intervals and source checks',async()=>{
 const f=topics15(),q='preview charts for market topics 3 and 1 on 4h and 15m';
 assert.ok((await f.run(q)).ok);assert.deepEqual(f.calls,[]);await f.run('apply chart setup');
 assert.deepEqual(f.calls[0].list,[{k:'xag',tf:'4h'},{k:'xau',tf:'15m'}]);
 const g=topics15();await g.run(q);g.ask('forget market topic 3');assert.equal((await g.run('apply chart setup')).ok,false);assert.deepEqual(g.calls,[]);
 assert.equal(f.ask('preview charts for market topics 1 and 2 on 1h').steps,undefined);
});
test('revisit several recorded reading types in explicit order',async()=>{
 const f=topics15();await f.run('revisit market topics 3, 2 and 1');
 assert.deepEqual(f.calls,['xagtrend','xauprice','xautrend']);
});
test('compare topic coverage without fetching missing readings',()=>{
 const f=topics15(),r=f.ask('show gaps for market topics 1, 2 and 3');
 assert.match(r.text,/Silver • price/);assert.doesNotMatch(r.text,/Gold|trend/);assert.deepEqual(f.calls,[]);
});
test('fetch just absent combinations of selected topics and reject expired selections',async()=>{
 const f=topics15(),q='check missing readings for market topics 2 and 3';await f.run(q);
 assert.deepEqual(f.calls,['xautrend','xagprice']);f.time+=1800000;assert.equal(f.ask(q).steps,undefined);
});
test('reuse first question once per distinct market',async()=>{
 const f=topics15();await f.run('use first question for market topics 2, 3 and 1');
 assert.deepEqual(f.calls,['xauprice','xagprice']);
});
function library15(){
 const data=new Map(),disk={getItem:k=>data.get(k),setItem:(k,v)=>data.set(k,v),removeItem:k=>data.delete(k)};
 const f={time:new Date(2026,11,5,12).getTime(),calls:[],allowed:true};
 const brain=T.brain('local',()=>disk,()=>disk,()=>f.time);
 f.say=q=>brain.respond(q);f.record=(market,frame)=>brain.observe([{do:'chart',market,frame}]);
 f.say('learn my habits');f.say('add goal confidential objective');f.say('link chart for goal 1 to silver 15m');
 const reader=T.sourceReader({clock:()=>f.time,storage:()=>disk,allowed:()=>f.allowed,resolve:q=>brain.referenceSubject(q),paint:view=>f.view=view,
 lookup:async req=>{f.calls.push(req.prompt);if(f.lookup)return f.lookup(req);return {references:[{file:'Synthetic',excerpt:req.prompt+' example.',offset:0}]};}});
 f.reader=reader;f.ask=async q=>{assert.ok(reader.handle('check my notes for '+q));await new Promise(r=>setImmediate(r));return f.view};
 return f;
}
test('private lookup uses only the explicit linked goal chart and analysis, never the goal text',async()=>{
 const f=library15();await f.ask('levels on goal chart 1');f.say('unlink chart for goal 1');await f.ask('goal chart 1');
 assert.deepEqual(f.calls,['silver 15m levels']);
});
test('record search omits date and stops on exclusion or missing record',async()=>{
 const f=library15();f.record('xau','1h');await f.ask('chart record 1');f.say('exclude gold from chart learning');
 await f.ask('chart record 1');await f.ask('chart record 9');assert.deepEqual(f.calls,['gold 1h']);
});
test('most requested chart needs a unique winner on separate days and active learning',async()=>{
 const f=library15(),q='trend on my most requested chart';
 f.record('xau','1h');f.record('xag','4h');await f.ask(q);f.time+=86400000;
 f.record('xau','1h');f.record('xag','4h');await f.ask(q);assert.deepEqual(f.calls,[]);
 f.time+=86400000;f.record('xag','4h');await f.ask(q);f.say('pause learning');await f.ask(q);
 assert.deepEqual(f.calls,['silver 4h trend']);
});
test('progress-day lookup uses shared chart days and honors library permission',async()=>{
 const f=library15();for(let i=0;i<3;i++){f.record('xau','1h');f.time+=86400000;}
 for(let i=0;i<2;i++){f.record('xag','4h');f.say('worked on goal 1');f.time+=86400000;}
 await f.ask('progress chart for goal 1');f.allowed=false;await f.ask('news on progress chart for goal 1');
 assert.deepEqual(f.calls,['silver 4h']);
});
test('answer an incomplete notes request with a linked chart reference',async()=>{
 const f=library15();assert.ok(f.reader.handle('according to my notes'));assert.ok(f.reader.handle('trend on goal chart 1'));
 await new Promise(r=>setImmediate(r));assert.deepEqual(f.calls,['silver 15m trend']);
});
test('discard pending Library response if the linked chart changes',async()=>{
 const f=library15();let finish;f.lookup=()=>new Promise(resolve=>finish=resolve);
 await f.ask('goal chart 1');f.say('unlink chart for goal 1');
 finish({references:[{file:'Synthetic',excerpt:'silver 15m confidential passage',offset:0}]});
 await new Promise(r=>setImmediate(r));assert.match(f.view.status,/Chart reference changed/);assert.deepEqual(f.view.rows,[]);
});
test('retry button rechecks eligibility without another lookup',async()=>{
 const f=library15();f.record('xau','1h');f.lookup=()=>{throw Error('offline')};await f.ask('chart record 1');
 f.say('exclude gold from chart learning');await f.view.options[0].run();assert.deepEqual(f.calls,['gold 1h']);assert.match(f.view.status,/Chart reference changed/);
});
test('repeated and refined searches stop when learned source no longer resolves',async()=>{
 for(const q of ['search my notes again','what about 4h']){
  const f=library15();f.record('xau','1h');await f.ask('chart record 1');f.say('pause learning');
  assert.ok(f.reader.handle(q));await new Promise(r=>setImmediate(r));assert.match(f.view.status,/Chart reference changed/);assert.equal(f.calls.length,1);
 }
});
test('inspect recognized search filters without returning passage text or looking up again',async()=>{
 const f=library15();await f.ask('gold London 15m levels');assert.ok(f.reader.handle('show my notes search filters'));
 assert.match(f.view.status,/market • gold\nsession • london\ninterval • 15m\nanalysis • levels/);assert.equal(f.calls.length,1);assert.deepEqual(f.view.rows,[]);
});
test('remove one search constraint while preserving session and reading',async()=>{
 const f=library15();await f.ask('gold New York 15m levels');f.reader.handle('remove interval from my notes search');
 assert.equal(f.calls.at(-1),'gold new york levels');await f.ask('silver gold trend');f.reader.handle('remove market from my notes search');
 assert.equal(f.calls.length,3);
});
test('transfer existing notes search to goal interval and stop if the source changes',async()=>{
 const f=library15();await f.ask('gold London 1h trend');f.reader.handle('use goal chart 1 in my notes search');
 assert.equal(f.calls.at(-1),'silver london 15m trend');await new Promise(r=>setImmediate(r));
 f.say('unlink chart for goal 1');f.reader.handle('search my notes again');assert.equal(f.calls.length,2);
});
test('ambiguity choices on an in-flight refinement retain the original reference check',async()=>{
 const f=library15();let finish;f.lookup=()=>new Promise(resolve=>finish=resolve);
 await f.ask('goal chart 1');f.reader.handle('narrow my notes to gold');await new Promise(r=>setImmediate(r));
 f.reader.handle('what about EURUSD');assert.ok(f.view.options?.length);f.say('unlink chart for goal 1');
 f.view.options[0].run();assert.equal(f.calls.length,2);assert.match(f.view.status,/Chart reference changed/);finish({references:[]});
});
async function evidence15(q,wrong,right){
 const f=library15();f.lookup=()=>({references:[{file:'Wrong',excerpt:wrong,offset:0},{file:'Right',excerpt:right,offset:0}]});
 const view=await f.ask(q);assert.equal(view.rows.length,1,JSON.stringify(view.rows));assert.match(JSON.stringify(view.rows),/Right/);
}
test('distinguish indicator periods even when every number appears',async()=>{
 await evidence15('EMA 20 and RSI 14','EMA 14 and RSI 20.','EMA 20 and RSI 14.');
});
test('preserve session to clock bindings across paired openings',async()=>{
 await evidence15('London 08:00 and Tokyo 09:00','London 09:00 and Tokyo 08:00.','London 08:00 and Tokyo 09:00.');
});
test('respect directional chart relationships with identical words',async()=>{
 await evidence15('price above EMA 20','EMA 20 above price.','Price above EMA 20.');
});
test('match the right reading to each named market',async()=>{
 await evidence15('gold trend and silver levels','Gold levels and silver trend.','Gold trend and silver levels.');
});
test('same-family moving average order preserves each period',async()=>{
 await evidence15('EMA 20 above EMA 50','EMA 50 above EMA 20.','EMA 20 above EMA 50.');
});
test('keep the crossing line separate from the crossed line',async()=>{
 await evidence15('EMA 9 crosses above EMA 21','EMA 21 crosses above EMA 9.','EMA 9 crosses above EMA 21.');
});
test('reject limits attributed to the wrong study',async()=>{
 await evidence15('RSI above 60 and ATR below 5','ATR above 60 and RSI below 5.','RSI > 60 and ATR < 5.');
});
test('preserve the direction of a move between two levels',async()=>{
 await evidence15('gold from 2350 to 2400','Gold from 2400 to 2350.','Gold from 2350 to 2400.');
});
test('bind support and resistance values to their roles',async()=>{
 await evidence15('support at 90 and resistance at 110','Support at 110 and resistance at 90.','Resistance at 110 and support at 90.');
});
test('number a personal shortlist in requested order without duplicate destinations',async()=>{
 const f=page(),r=await f.run('number available pages from settings, users, profile and journal');
 assert.match(r.text,/^1. settings\n2. journal\nSay/);
 assert.equal((await f.run('open page pick 2')).go,'/#journal');
 assert.equal((await f.run('number available pages from journal and nonsense')).ok,false);
});
test('recheck retains original page numbers and original expiry',async()=>{
 const f=page();await f.run('number available pages');f.time+=119000;f.allowed=['/#profile'];
 assert.match((await f.run('recheck page picks')).text,/1. journal • unavailable\n2. profile • available/);
 f.time+=1000;assert.equal((await f.run('open page pick 2')).go,null);
});
test('guarded page pick survives pending work and checks again before departure',async()=>{
 const f=page(),q='open page pick 2 if no chart work is pending';
 await f.run('preview prep gold 1h');f.time+=10000;await f.run('number available pages');
 assert.equal((await f.run(q)).go,null);f.time+=110001;
 const r=await f.run(q);assert.equal(r.go,'/#profile');assert.equal(r.departureReady(),true);
 await f.run('preview prep silver 1h');assert.equal(r.departureReady(),false);
 assert.equal((await f.run('recheck page picks')).ok,false);
});
test('ordered page choices validate all numbers before skipping unavailable pages',async()=>{
 const f=page();await f.run('number available pages');
 for(const ids of ['1, 2 and 9','2 and 2','0 and 1'])assert.equal((await f.run('open first available page pick '+ids)).go,null);
 f.allowed=['/#journal'];assert.equal((await f.run('open first available page pick 2 and 1')).go,'/#journal');
 assert.equal((await f.run('open page pick 1')).go,null);
});
test('discarding a page selection leaves chart drafts intact',async()=>{
 const f=page();await f.run('preview prep silver 1h');await f.run('number available pages');
 assert.equal((await f.run('discard page picks')).ok,true);assert.equal((await f.run('open page pick 1')).go,null);
 assert.match((await f.run('show chart work deadlines')).text,/preparation/);
});
test('access changes compare only shortlisted destinations without changing numbers',async()=>{
 const f=page();f.allowed=['/#journal'];await f.run('number available pages from journal, settings and profile');
 f.allowed=['/#profile','/#obsidian'];assert.equal((await f.run('show page access changes')).text,'journal • no longer available\nsettings • now available');
 assert.equal((await f.run('open page pick 1')).go,null);
 f.time+=120000;assert.equal((await f.run('show page access changes')).ok,false);
});
test('preview ordered picks without consuming or committing to stale access',async()=>{
 const f=page();await f.run('number available pages');
 const r=await f.run('preview first available page pick 2 and 1');assert.equal(r.go,null);assert.match(r.text,/2. profile/);
 f.allowed=['/#journal'];assert.equal((await f.run('open first available page pick 2 and 1')).go,'/#journal');
});
test('ordered navigation guards fallback choices through delayed departure',async()=>{
 const f=page();await f.run('number available pages');f.allowed=['/#journal'];
 const r=await f.run('open first available page pick 2 and 1 if no chart work is pending');
 assert.equal(r.go,'/#journal');assert.equal(r.departureReady(),true);
 await f.run('save chart checkpoint Private');assert.equal(r.departureReady(),false);
});

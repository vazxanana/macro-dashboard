import {test} from 'node:test';
import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
const T=createRequire(import.meta.url)('../assets/pet-tasks.js');
function desk23(){
 const f={time:Date.now(),calls:[],state:[],zoomFail:0};
 function act(s){
  f.calls.push(s);
  if(f.fail&&f.fail(s))throw Error('unavailable');
  if(s.k==='zoom'&&f.zoomFail&&!--f.zoomFail)throw Error('zoom failed');
  f.state.push(s);return 'OK';
 }
 const env={canGo:r=>f.allowed?.includes(r),hide:()=>{f.hidden=true},now:()=>f.time,load:()=>({}),alerts:()=>[],onDesk:()=>true,snap:()=>JSON.stringify(f.state),
 undesk:s=>{f.state=JSON.parse(s)},desk:act,chart:(market,frame)=>act({do:'chart',market,frame})};
 f.run=q=>T.run(T.plan(q),env);return f;
}
async function point23(){
 const f=desk23();assert.ok((await f.run('save chart checkpoint Start')).ok);
 assert.ok((await f.run('add RSI')).ok);return f;
}
test('Distinct save preserves slots for new snapshots',async()=>{
 const f=await point23();assert.ok((await f.run('save distinct chart checkpoint RSI')).ok);
 assert.equal((await f.run('save distinct chart checkpoint Copy')).ok,false);assert.doesNotMatch((await f.run('show chart checkpoints')).text,/Copy/);
});
test('Guard restoration against pending setup and leave it usable',async()=>{
 const f=await point23();await f.run('preview chart setup: add EMA 20');
 const q='restore chart checkpoint Start if no drafts are pending';
 assert.equal((await f.run(q)).ok,false);assert.ok((await f.run('apply chart setup')).ok);
 assert.ok((await f.run(q)).ok);assert.deepEqual(f.state,[]);
});
test('Require any saved copy of the current chart',async()=>{
 const f=await point23(),q='restore chart checkpoint Start if current is saved';
 assert.equal((await f.run(q)).ok,false);assert.ok(f.state.length);await f.run('save chart checkpoint Backup');
 assert.ok((await f.run(q)).ok);assert.deepEqual(f.state,[]);assert.ok((await f.run('undo chart change')).ok);assert.ok(f.state.length);
});
test('Verify the complete redo branch before restoring',async()=>{
 const f=await point23(),q='restore chart checkpoint Start if redo is protected';
 await f.run('add EMA 20');await f.run('undo chart change');assert.equal((await f.run(q)).ok,false);
 assert.ok((await f.run('protect chart redo as Future')).ok);assert.ok((await f.run(q)).ok);assert.deepEqual(f.state,[]);
});
test('Require a specific matching source checkpoint',async()=>{
 const f=await point23(),q='restore chart checkpoint Start if current matches Middle';
 await f.run('save chart checkpoint Middle');await f.run('add EMA 20');assert.equal((await f.run(q)).ok,false);
 await f.run('undo chart change');assert.ok((await f.run(q)).ok);assert.deepEqual(f.state,[]);
});
test('Respect exclusive age limit while preserving ordinary lifetime',async()=>{
 const f=await point23();f.time+=60000;assert.equal((await f.run('restore chart checkpoint Start if under 1 minute old')).ok,false);
 assert.ok(f.state.length);assert.ok((await f.run('restore chart checkpoint Start if under 2 minutes old')).ok);assert.deepEqual(f.state,[]);
});
async function path23(){
 const f=await point23();await f.run('add EMA 20');await f.run('save chart checkpoint End');return f;
}
test('Audit just the undo branch with checkpoint coverage',async()=>{
 const f=await path23(),r=await f.run('audit chart undo protection');
 assert.match(r.text,/Undo 1 • unprotected\nUndo 2 • Start\nNew slots needed: 1/);assert.equal(f.state.length,2);
});
test('Save missing undo states without spending slots on redo',async()=>{
 const f=await path23();await f.run('add ATR 14');await f.run('undo chart change');
 const r=await f.run('protect chart undo as Reserve');assert.ok(r.ok,r.text);assert.match(r.text,/New checkpoints: 1/);
 assert.match((await f.run('audit chart redo protection')).text,/Redo 1 • unprotected/);
 assert.ok((await f.run('restore chart checkpoint Reserve 1')).ok);assert.equal(f.state.length,1);
});
test('Trace named return route without revealing private snapshot values',async()=>{
 const f=await path23();const r=await f.run('trace route to chart checkpoint Start');
 assert.match(r.text,/From current chart • undo 2\n1\..+\n2\./);assert.doesNotMatch(r.text,/ema|rsi|20/i);assert.equal(f.state.length,2);
});
test('Compare two named endpoints independently of the current position',async()=>{
 const f=await path23();await f.run('undo chart change');
 assert.match((await f.run('trace changes between chart checkpoints Start and End')).text,/Between checkpoints • redo 2/);
 assert.match((await f.run('trace changes between chart checkpoints End and Start')).text,/Between checkpoints • undo 2/);
 assert.equal(f.state.length,1);
});
test('Return by history in either direction and block draft loss',async()=>{
 const f=await path23(),q='return via history to chart checkpoint Start';
 const r=await f.run(q);assert.ok(r.ok,r.text);assert.equal(f.state.length,0);
 assert.ok((await f.run('return via history to chart checkpoint End')).ok);assert.equal(f.state.length,2);
 await f.run('preview chart setup: add ATR 10');assert.equal((await f.run(q)).ok,false);assert.equal(f.state.length,2);
 assert.ok((await f.run('apply chart setup')).ok);
});
test('Reject equal-distance routes and manual changes',async()=>{
 const f=await path23();await f.run('restore chart checkpoint Start');await f.run('undo chart change');
 const q='return via history to chart checkpoint Start';
 await f.run('undo chart change');
 f.state.push('changed');assert.equal((await f.run(q)).ok,false);assert.equal(f.state.at(-1),'changed');
 const g=await point23();await g.run('restore chart checkpoint Start');await g.run('undo chart change');assert.match((await g.run(q)).text,/equally short/);
});
async function mixed23(){
 const f=await point23();await f.run('draw line at 120');await f.run('add EMA 20');assert.equal(f.state.length,3);return f;
}
test('History breakdown counts categories on each side of the cursor',async()=>{
 const f=await mixed23();await f.run('undo chart change');
 assert.match((await f.run('show chart history breakdown')).text,/Undo • indicators 1, drawings 1\nRedo • indicators 1/);assert.equal(f.state.length,2);
});
test('Select a specific occurrence across intervening requests',async()=>{
 const f=await mixed23();const q='undo through indicators occurrence 2';
 assert.ok((await f.run('preview '+q)).ok);assert.equal(f.state.length,3);
 assert.ok((await f.run(q)).ok);assert.equal(f.state.length,0);
 assert.equal((await f.run('redo through indicators occurrence 3')).ok,false);assert.equal(f.state.length,0);
 assert.ok((await f.run('redo through indicators occurrence 2')).ok);assert.equal(f.state.length,3);
});
test('Category barrier prevents crossing intervening edits',async()=>{
 const f=await mixed23();await f.run('undo chart change');
 assert.equal((await f.run('undo through indicators without crossing drawings')).ok,false);assert.equal(f.state.length,2);
 assert.ok((await f.run('undo through indicators without crossing tools')).ok);assert.equal(f.state.length,0);
});
test('Exact count requires pure category throughout',async()=>{
 const f=await mixed23();assert.equal((await f.run('undo 2 chart changes if only indicators')).ok,false);assert.equal(f.state.length,3);
 await f.run('add ATR 14');assert.ok((await f.run('undo 2 chart changes if only indicators')).ok);assert.equal(f.state.length,2);
});
test('Require a live destination snapshot for chart history travel',async()=>{
 const f=await path23();assert.equal((await f.run('undo 1 chart change if target is saved')).ok,false);assert.equal(f.state.length,2);
 assert.ok((await f.run('undo 2 chart changes if target is saved')).ok);assert.equal(f.state.length,0);
});
test('Intermediate checkpoint prevents skipping but allows landing and protects redo too',async()=>{
 const f=await path23();await f.run('add ATR 14');
 assert.equal((await f.run('undo 3 chart changes without crossing checkpoints')).ok,false);assert.equal(f.state.length,3);
 assert.ok((await f.run('undo 1 chart change without crossing checkpoints')).ok);await f.run('undo 2 chart changes');
 assert.equal((await f.run('redo 3 chart changes without crossing checkpoints')).ok,false);assert.equal(f.state.length,0);
});
async function zoom23(time){
 const f=desk23();if(time)f.time=time;f.zoomFail=2;await f.run('zoom in 4 times then save layout as NY');return f;
}
test('Recovery identifies failed attempts separately from skipped steps',async()=>{
 const f=await zoom23(),r=await f.run('explain unfinished chart steps');
 assert.match(r.text,/Zoom in • failed\n2. Zoom in • skipped after zoom failure/);assert.match(r.text,/Save layout NY • save skipped/);
 assert.equal((await f.run('apply chart setup')).ok,false);assert.equal(f.state.length,1);
});
test('Preview just the failed zoom without skipped increments or layout writes',async()=>{
 const f=await zoom23();const r=await f.run('preview failed chart actions only');assert.match(r.text,/Excluded from recovery • 3/);
 assert.ok((await f.run('apply chart setup')).ok);assert.deepEqual(f.state.map(s=>s.k),['zoom','zoom']);
});
test('Select unfinished indicator work without replaying completed drawings or saving',async()=>{
 const f=desk23();f.fail=s=>s.do==='ind'||s.do==='tool';await f.run('add RSI then turn on ghost then mark yesterday then save layout as NY');f.fail=null;
 assert.ok((await f.run('preview unfinished indicators only')).ok);assert.ok((await f.run('apply chart setup')).ok);assert.deepEqual(f.state.map(s=>s.do),['mark','ind']);
});
test('Check recovery warnings without consuming or applying recovery',async()=>{
 const f=await zoom23();assert.match((await f.run('audit chart recovery warnings')).text,/Recovery kept/);
 assert.equal((await f.run('apply chart setup')).ok,false);assert.ok((await f.run('preview unfinished chart steps')).ok);
});
test('Summary and inspection agree on earlier local midnight expiry',async()=>{
 const f=await zoom23(new Date(2026,11,10,23,59,52).getTime());
 for(const q of ['summarize unfinished chart steps','inspect unfinished chart steps'])assert.match((await f.run(q)).text,/8 seconds left/);
 f.time+=8000;assert.equal((await f.run('preview failed chart actions only')).ok,false);
});
for(const [kind,action] of [['drawings','mark'],['tools','tool']])test('Recover only '+kind,async()=>{
 const f=desk23();f.fail=()=>true;await f.run('turn on ghost then mark yesterday then save layout as NY');f.fail=null;
 assert.ok((await f.run('preview unfinished '+kind+' only')).ok);assert.ok((await f.run('apply chart setup')).ok);assert.deepEqual(f.state.map(s=>s.do),[action]);
});
test('Recover view changes while leaving out the skipped layout save',async()=>{
 const f=await zoom23();assert.ok((await f.run('preview unfinished views only')).ok);assert.ok((await f.run('apply chart setup')).ok);assert.deepEqual(f.state.map(s=>s.k),Array(4).fill('zoom'));
});
test('List excluded actions with original recovery numbers and reasons',async()=>{
 const f=await zoom23();await f.run('preview failed chart actions only');const r=await f.run('show recovery exclusions');
 assert.match(r.text,/^2\. Zoom in • skipped after zoom failure[\s\S]*4\. Save layout NY • save skipped/);assert.equal(f.state.length,1);
});
test('Return from a filtered preview to the original recovery deadline',async()=>{
 const f=await zoom23();f.time+=90000;await f.run('preview failed chart actions only');
 assert.match((await f.run('return to unfinished chart steps')).text,/30 seconds/);assert.equal((await f.run('apply chart setup')).ok,false);
 assert.ok((await f.run('preview unfinished views only')).ok);
});
test('Restore full recovery before approving a complete setup',async()=>{
 const f=await zoom23();await f.run('preview failed chart actions only');assert.equal((await f.run('apply recovery if nothing excluded')).ok,false);
 assert.ok((await f.run('restore full recovery preview')).ok);assert.equal(f.state.length,1);
 assert.ok((await f.run('apply recovery if nothing excluded')).ok);assert.deepEqual(f.state.map(s=>s.k||s.do),['zoom','zoom','zoom','zoom','layout']);
});
test('Complete recovery guard rejects ordinary and edited previews',async()=>{
 const f=desk23();await f.run('preview chart setup: add RSI');assert.equal((await f.run('apply recovery if nothing excluded')).ok,false);
 const g=await zoom23();await g.run('preview unfinished chart steps');await g.run('edit chart setup: remove step 1');
 assert.equal((await g.run('apply recovery if nothing excluded')).ok,false);assert.equal(g.state.length,1);
});
test('Choose original recovery positions while rejecting reordered or dependent actions',async()=>{
 const f=desk23();f.fail=()=>true;await f.run('add RSI then turn on ghost then mark yesterday then save layout as NY');f.fail=null;
 for(const ids of ['3 and 1','1 and 1','1 and 4'])assert.equal((await f.run('preview unfinished chart steps numbered '+ids)).ok,false);
 assert.ok((await f.run('preview unfinished chart steps numbered 1 and 3')).ok);await f.run('apply chart setup');assert.deepEqual(f.state.map(s=>s.do),['ind','mark']);
});
test('Recovery cannot be reopened on a changed chart or beyond the original window',async()=>{
 for(const mode of ['changed','expired']){
  const f=await zoom23();f.time+=60000;await f.run('preview failed chart actions only');if(mode==='changed')f.state.push('manual');else f.time+=60000;
  assert.equal((await f.run('restore full recovery preview')).ok,false);assert.equal((await f.run('apply chart setup')).ok,false);
 }
});
async function refresh23(){
 const f={time:new Date(2026,11,26,12).getTime(),calls:[]};
 const env={now:()=>f.time,load:()=>({}),alerts:()=>[],onDesk:()=>true,snap:()=> 'stable',desk:()=> 'OK',
 ask:a=>{f.calls.push(a.market+a.intent);f.time+=f.delay||0;return (f.missing??(a.market+a.intent==='xagnews'))?null:'private answer'}};
 f.run=q=>T.run(T.plan(q),env);await f.run("prep gold and silver with tomorrow's news");
 f.calls=[];assert.ok((await f.run('preview briefing refresh')).ok);return f;
}
test('Inspect refresh coverage including omitted markets without fetching or showing answers',async()=>{
 const f=await refresh23();await f.run('keep refresh item 4');const r=await f.run('show refresh market coverage');
 assert.match(r.text,/Silver • 1 selected • 1 missing • 1 omitted\nGold • omitted entirely/);assert.doesNotMatch(r.text,/private/);assert.deepEqual(f.calls,[]);
});
for(const [edit,initial,expected] of [
 ['keep refresh markets with gaps',null,['xagtrend','xagnews']],
 ['keep refresh peers of missing readings',null,['xaunews','xagnews']],
 ['restore refresh market coverage','keep refresh item 4',['xagnews','xagtrend']],
 ['restore refresh reading coverage','keep refresh item 4',['xagnews','xaunews']]
])test(edit,async()=>{
 const f=await refresh23();if(initial)await f.run(initial);const r=await f.run(edit);assert.ok(r.ok,r.text);assert.deepEqual(f.calls,[]);
 assert.ok((await f.run('undo refresh plan edit')).ok);assert.ok((await f.run('redo refresh plan edit')).ok);
 await f.run('apply refresh plan');assert.deepEqual(f.calls,expected);
});
test('Guard refresh by equal reading and period coverage across markets',async()=>{
 const f=await refresh23(),q='apply refresh plan if markets match';await f.run('keep refresh items 1 and 4');
 assert.equal((await f.run(q)).ok,false);assert.deepEqual(f.calls,[]);
 await f.run('restore refresh reading coverage');f.missing=false;assert.ok((await f.run(q)).ok);assert.deepEqual(f.calls,['xautrend','xagnews','xaunews','xagtrend']);
});
test('Restoring scope cannot reinsert completed requests',async()=>{
 const f=await refresh23();await f.run('apply next refresh batch');f.calls=[];await f.run('keep refresh item 1');
 assert.equal((await f.run('restore refresh reading coverage')).ok,false);assert.deepEqual(f.calls,[]);
});
test('Recovery-only stop retains unattempted requests after a missing reading returns',async()=>{
 const f=await refresh23();await f.run('prioritize missing refreshes');f.missing=false;
 const r=await f.run('apply refresh plan until a reading recovers');assert.match(r.text,/unavailable reading recovered/);assert.equal(f.calls.length,2);
 await f.run('apply refresh plan');assert.equal(new Set(f.calls).size,4);
});
test('Loss-only stop ignores recovery but catches newly missing answers',async()=>{
 const q='apply refresh plan until a reading becomes unavailable';
 const f=await refresh23();await f.run('prioritize missing refreshes');f.missing=false;await f.run(q);assert.equal(f.calls.length,4);
 const g=await refresh23();g.missing=true;assert.match((await g.run(q)).text,/previously available/);assert.equal(g.calls.length,2);
});
test('Stop only on fully failed groups',async()=>{
 const q='apply refresh plan until a whole batch fails';
 const f=await refresh23();await f.run('prioritize missing refreshes');await f.run(q);assert.equal(f.calls.length,4);
 const g=await refresh23();g.missing=true;assert.match((await g.run(q)).text,/every reading/);assert.equal(g.calls.length,2);
});
test('Strict missing limit stops serially with no extra in-flight lookup',async()=>{
 const f=await refresh23();f.missing=true;await f.run('apply refresh plan until 5 readings fail');assert.deepEqual(f.calls,[]);
 const r=await f.run('apply refresh plan until 3 readings fail');assert.match(r.text,/missing reading limit/);assert.equal(f.calls.length,3);
 f.missing=false;await f.run('apply next refresh batch');assert.equal(f.calls.length,4);
});
test('Pause after a slow batch without truncating completed results',async()=>{
 const q='apply refresh plan until a batch takes over 1 second';
 const f=await refresh23();f.delay=510;assert.match((await f.run(q)).text,/exceeded the requested duration/);assert.equal(f.calls.length,2);
 const g=await refresh23();g.delay=500;await g.run(q);assert.equal(g.calls.length,4);
});
function habits23(records){
 const mem=new Map(),store=()=>({getItem:k=>mem.get(k),setItem:(k,v)=>mem.set(k,v),removeItem:k=>mem.delete(k)});
 const today=new Date(2026,11,24,12).getTime();let time=today;const calls=[];
 const b=T.brain('local',store,store,()=>time),ask=q=>b.respond(q);ask('learn my habits');
 for(const [ago,charts] of records){
  time=today-ago*86400000;
  for(const target of charts){const [market,frame]=target.split(':');b.observe([{do:'chart',market,frame}],{ok:true});}
 }
 time=today;
 const env={now:()=>time,load:()=>({}),alerts:()=>[],onDesk:()=>true,snap:()=>JSON.stringify(calls),chart:(k,tf)=>{calls.push({list:[{k,tf}]});return 'OK'},desk:s=>{calls.push(s);return 'OK'}};
 return {ask,calls,run:q=>T.run(ask(q)?.steps||T.plan(q),env)};
}
const series23=[[14,['xag:1h']],[12,['xag:1h']],[9,['xag:1h']],[7,['xag:1h']],[6,['xau:1h','xau:4h','wtico:1h']],[3,['xau:1h','xau:4h','wtico:1h']],[1,['xau:1h']],[0,['xau:1h']]];
for(const [mode,expected] of [
 ['increasing chart use',['xau1h','xau4h','wtico1h']],
 ['decreasing chart use',['xag1h']],
 ['recurring solo charts',['xag1h','xau1h']],
 ['recurring multi-interval charts',['xau1h','xau4h']],
 ['recurring cross-market charts',['xau1h','wtico1h']],
 ['unvisited weekday charts',['xag1h']]
])test('Private history selection for '+mode,async()=>{
 const f=habits23(series23);const read=f.ask('show my '+mode);assert.ok(read.private,read.text);
 const r=await f.run('preview my '+mode);assert.ok(r.ok,r.text);assert.deepEqual(f.calls,[]);
 assert.ok((await f.run('apply chart setup')).ok);
 assert.deepEqual(f.calls[0].list.map(p=>p.k+p.tf).sort(),expected.slice().sort());
});
test('Excluded charts and paused learning cannot drive pending pattern previews',async()=>{
 const f=habits23(series23);await f.run('preview my recurring cross-market charts');f.ask('pause learning');
 assert.equal((await f.run('apply chart setup')).ok,false);assert.deepEqual(f.calls,[]);
 f.ask('resume learning');f.ask('exclude gold from chart learning');assert.equal(f.ask('preview my recurring cross-market charts').steps,undefined);
});
function paired23(){
 const f=habits23([[15,['xau:1h','xag:4h']],[8,['xau:1h','xag:4h']],[6,['xau:1h']],[5,['xag:4h']],[3,['xau:1h','xag:4h']],[1,['xau:1h']],[0,['xag:4h']]]);
 assert.match(f.ask('show my frequent charts').text,/1\. Silver/);return f;
}
test('Compare chart picks over four complete seven-day windows',()=>{
 const f=paired23(),r=f.ask('compare chart picks 2 and 1 by week');assert.ok(r.private);assert.match(r.text,/2026-12-17 to 2026-12-23 • 3 \/ 2/);assert.deepEqual(f.calls,[]);
});
test('Directional day comparison excludes today',()=>{
 const f=paired23(),r=f.ask('compare chart picks 2 and 1 by next day');assert.ok(r.private);assert.match(r.text,/2 then 1 • 1\n1 then 2 • 0/);
});
for(const [mode,days] of [
 ['shared dates',[3,3,8,8]],
 ['separate dates',[1,5]],
 ['consecutive dates',[6,5]],
 ['first and last shared dates',[15,15,3,3]]
])test('Replay two learned chart picks on '+mode,async()=>{
 const f=paired23(),q='preview chart picks 2 and 1 on '+mode;
 const r=await f.run(q);assert.ok(r.ok,r.text);assert.deepEqual(f.calls,[]);
 for(const day of days)assert.ok((await f.run('apply next replay')).ok);
 assert.deepEqual(f.calls.filter(s=>s.do==='replay'&&!s.off).map(s=>[s.days,s.market,s.frame]),days.map((n,i)=>[n,i%2?'xag':'xau',i%2?'4h':'1h']));
 const g=paired23();await g.run(q);g.ask('pause learning');assert.equal((await g.run('apply next replay')).ok,false);assert.deepEqual(g.calls,[]);
});
test('No inferred replay for unknown, repeated or unsupported chart picks',()=>{
 const f=paired23();for(const q of ['2 and 2 on shared dates','1 and 3 on separate dates','1 and 2 on consecutive dates'])assert.equal(f.ask('preview chart picks '+q).steps,undefined);
});
async function alert23(selection,prices,change){
 const alerts=prices.map(p=>({k:'xau',p,d:p>100?'a':'b'})),calls=[];
 const env={now:Date.now,load:()=>({}),alerts:()=>structuredClone(alerts),onDesk:()=>true,snap:()=>JSON.stringify(calls),desk:s=>{calls.push(s);return 'OK'}};
 const run=q=>T.run(T.plan(q),env);const preview=await run('preview alert levels on gold 1h '+selection);
 assert.deepEqual(calls,[]);change?.(alerts);const before=structuredClone(alerts);const applied=await run('apply chart setup');
 assert.deepEqual(alerts,before);return {preview,applied,prices:calls.filter(s=>s.do==='level').map(s=>s.price)};
}
for(const [selection,prices,expected] of [
 ['tightest group of 3',[2,1,1.1,1.2,1.3,4],[1,1.1,1.2]],
 ['aligned to tick 0.05',[1.05,1.07,1.15,1.17],[1.05,1.15]],
 ['gaps of at least 0.2',[1,1.1,1.3,1.6,1.7],[1.1,1.3,1.6]],
 ['runs spaced by 0.1',[1,1.1,1.2,1.3,1.6,1.7],[1,1.1,1.2,1.3]],
 ['inside edges of 1 and 2',[1,1.1,1.5,1.9,2],[1.1,1.9]],
 ['ladder from 1 every 0.1',[1,1.05,1.1,1.2,1.4],[1,1.1,1.2]]
])test('Draw active alert thresholds for '+selection,async()=>{
 const f=await alert23(selection,prices);assert.ok(f.preview.ok,f.preview.text);assert.deepEqual(f.prices,expected);
 const g=await alert23(selection,prices,alerts=>alerts.splice(alerts.findIndex(a=>a.p===expected[0]),1));assert.equal(g.applied.ok,false);assert.deepEqual(g.prices,[]);
});
test('Do not invent missing alert prices or accept zero increments',async()=>{
 for(const mode of ['tightest group of 4','ladder from 1 every 0','runs spaced by 0.1','inside edges of 1 and 2','aligned to tick 0','ladder from 1.1 every 0.1']){
  const f=await alert23(mode,[1,1.5,2]);assert.deepEqual(f.prices,[],mode);
 }
});
async function queue23(){
 const f={time:1000,calls:[],alerts:[80,90,95,105,110,120].map(p=>({k:'xau',p,d:p<100?'b':'a'}))};
 const env={now:()=>f.time,load:()=>({}),alerts:()=>structuredClone(f.alerts),onDesk:()=>true,snap:()=>JSON.stringify(f.calls),desk:s=>{f.calls.push(s);return 'OK'}};
 f.run=q=>T.run(T.plan(q),env);f.drawn=()=>f.calls.filter(s=>s.do==='level').map(s=>s.price);
 const r=await f.run('preview alert levels on gold 1h 3 on each side of 100');assert.ok(r.ok,r.text);return f;
}
test('Distinguish drawn, queued and omitted alert levels after staged application',async()=>{
 const f=await queue23();await f.run('apply next alert pair');await f.run('skip alert pair 1');
 const r=await f.run('show alert drawing coverage');assert.match(r.text,/Drawn in this setup • 95, 105\nPending • 80, 120\nOmitted • 90, 110/);assert.deepEqual(f.drawn(),[95,105]);
});
test('Restore omitted levels after priority edits without redrawing completed pairs',async()=>{
 const f=await queue23();await f.run('apply next alert pair');await f.run('skip alert pair 1');
 assert.ok((await f.run('restore omitted alert levels')).ok);await f.run('apply chart setup');assert.deepEqual(f.drawn(),[95,105,80,120,90,110]);
});
test('Prioritize by exact absolute distance with stable ties',async()=>{
 const f=await queue23();assert.ok((await f.run('order pending alerts by distance from 110')).ok);assert.deepEqual(f.calls,[]);
 await f.run('apply chart setup');assert.deepEqual(f.drawn(),[110,105,120,95,90,80]);
});
test('Exclude inclusive price band and reject emptying the queue',async()=>{
 const f=await queue23();assert.equal((await f.run('exclude pending alerts between 80 and 120')).ok,false);
 await f.run('exclude pending alerts between 90 and 105');await f.run('apply chart setup');assert.deepEqual(f.drawn(),[110,80,120]);
});
test('Identify split pairs and block repair that would restore omitted prices',async()=>{
 const f=await queue23();await f.run('exclude pending alerts between 90 and 90');assert.match((await f.run('audit pending alert pairs')).text,/90 \/ 110 • one side pending/);
 assert.equal((await f.run('regroup pending alert pairs')).ok,false);assert.deepEqual(f.calls,[]);
});
test('Rebuild intact pairs by first queued member and recheck active prices before approval',async()=>{
 const f=await queue23();await f.run('order pending alerts by distance from 110');assert.match((await f.run('audit pending alert pairs')).text,/out of order/);
 assert.ok((await f.run('regroup pending alert pairs')).ok);await f.run('apply next alert pair');assert.deepEqual(f.drawn(),[90,110]);
 f.alerts.pop();assert.equal((await f.run('apply next alert pair')).ok,false);assert.deepEqual(f.drawn(),[90,110]);
});
async function uneven23(){
 const f=await queue23();f.alerts.find(a=>a.p===105).p=106;
 assert.ok((await f.run('preview alert levels on gold 1h 3 on each side of 100')).ok);return f;
}
test('Inspect actual alert spans and distances without drawing',async()=>{
 const f=await uneven23();assert.match((await f.run('show alert pair spans')).text,/95 \/ 106 • width 11 • below 5 • above 6/);assert.deepEqual(f.calls,[]);
});
test('Order whole alert pairs by smallest difference in distances, preserving ties',async()=>{
 const f=await uneven23();assert.ok((await f.run('order alert pairs by balance')).ok);await f.run('apply chart setup');assert.deepEqual(f.drawn(),[90,110,80,120,95,106]);
});
test('Filter complete pairs by maximum width and preserve original order',async()=>{
 const f=await uneven23();assert.equal((await f.run('keep alert pairs within width 10')).ok,false);
 assert.ok((await f.run('keep alert pairs within width 20')).ok);await f.run('apply chart setup');assert.deepEqual(f.drawn(),[95,106,90,110]);
});
for(const [condition,pass] of [['symmetric','symmetric'],['width at most 10','width at most 20'],['prices are 95 and 105','prices are 90 and 110']])test('Guard the next alert pair by '+condition,async()=>{
 const f=await uneven23(),prefix='apply next alert pair if ';
 assert.equal((await f.run(prefix+condition)).ok,false);assert.deepEqual(f.calls,[]);
 await f.run('prioritize alert pair 2');assert.ok((await f.run(prefix+pass)).ok);assert.deepEqual(f.drawn(),[90,110]);
 f.alerts.pop();assert.equal((await f.run(prefix+'prices are 95 and 106')).ok,false);assert.deepEqual(f.drawn(),[90,110]);
});
test('Guarded drawing refuses split pairs and invalid bounds',async()=>{
 const f=await uneven23();assert.equal((await f.run('apply next alert pair if width at most 0')).ok,false);
 await f.run('skip alert pair 1');await f.run('exclude pending alerts between 80 and 80');
 assert.equal((await f.run('apply next alert pair if symmetric')).ok,false);assert.deepEqual(f.calls,[]);
});
async function calendar23(edit,body,ok=true){
 const calls=[],env={now:()=>new Date(2026,0,5,12).getTime(),load:()=>({}),alerts:()=>[],onDesk:()=>true,snap:()=>JSON.stringify(calls),desk:s=>{calls.push(s);return 'OK'}};
 const run=q=>T.run(T.plan(q),env);
 for(const q of ['preview replay series for '+(body||'gold 15m vs silver 1h on 2025-12-01 and 2025-12-02 by chart'),...(body?[]:['edit chart setup: skip next replay'])]){
  const r=await run(q);assert.ok(r.ok,r.text);
 }
 const r=await run('edit chart setup: '+edit);assert.equal(r.ok,ok,r.text);assert.deepEqual(calls,[]);
 const review=await run('show replay progress');assert.ok(review.ok,review.text);
 const next=await run('apply next replay');assert.ok(next.ok,next.text);
 return {text:review.text,first:calls.find(s=>s.date),calls};
}
test('Isolate incomplete dates after skipping one chart',async()=>{
 const f=await calendar23('keep incomplete replay dates');assert.equal(f.first.date,'2025-12-01');assert.doesNotMatch(f.text,/2025-12-0[23]/);
});
test('Require distinct chart coverage for replay comparisons',async()=>{
 const f=await calendar23('keep replay dates covering at least 2 charts');assert.doesNotMatch(f.text,/2025-12-01/);assert.match(f.text,/2025-12-02/);
 await calendar23('keep replay dates covering at least 3 charts',null,false);
});
test('Exclude charts with insufficient observations',async()=>{
 const f=await calendar23('keep replay charts with at least 2 dates');assert.equal(f.first.date,'2025-12-01');assert.doesNotMatch(f.text,/gold|XAU/i);
});
test('Prioritize coverage while retaining partial days at the end',async()=>{
 const f=await calendar23('rank replay dates by coverage');assert.equal(f.first.date,'2025-12-02');assert.ok(f.text.lastIndexOf('2025-12-01')>f.text.indexOf('2025-12-02'));
});
test('Find widest consecutive break and preserve studies and reject ties',async()=>{
 const b='gold 1h on 2025-12-01 and 2025-12-03 and 2025-12-09 using RSI 14';
 const f=await calendar23('keep widest replay gap per chart',b);assert.equal(f.first.date,'2025-12-03');assert.equal(f.calls.at(-1).list[0].n,14);
 await calendar23('keep widest replay gap per chart',b.replace('09','05'),false);
});
test('Nearest monthly target across year boundary preserves preview on ambiguity',async()=>{
 const b='gold 1h on 2025-12-01 and 2025-12-05 and 2026-01-02';
 const f=await calendar23('keep monthly replay nearest day 4',b);assert.equal(f.first.date,'2025-12-05');assert.match(f.text,/2026-01-02/);
 assert.equal((await calendar23('keep monthly replay nearest day 3',b,false)).first.date,'2025-12-01');
 await calendar23('keep monthly replay nearest day 32',b,false);
});
async function gate23(body='gold 15m vs silver 1h on 2025-12-05 and 2025-12-06 using EMA 20'){
 const calls=[],env={now:()=>new Date(2026,0,5,12).getTime(),load:()=>({}),alerts:()=>[],onDesk:()=>true,snap:()=>JSON.stringify(calls),desk:s=>{calls.push(s);return 'OK'}};
 const run=q=>T.run(T.plan(q),env);
 const p=await run('preview replay series for '+body);assert.ok(p.ok,p.text);
 const check=async(condition,ok=true)=>{
  const n=calls.length,r=await run('apply next replay'+(condition?' if '+condition:''));
  assert.equal(r.ok,ok,r.text);assert.equal(calls.length>n,ok);if(!ok)assert.match(r.text,/Preview unchanged/);
 };
 return {calls,run,check};
}
test('Coverage gate includes completed charts and catches a skipped start',async()=>{
 const f=await gate23(),condition='date covers every chart';
 await f.check(condition);await f.check(condition);
 const g=await gate23();assert.ok((await g.run('edit chart setup: skip next replay')).ok);
 await g.check(condition,false);await g.check('weekday');
});
test('Guard same-date study additions across charts before starting',async()=>{
 const f=await gate23(),condition='same studies across this date';
 await f.check(condition);await f.check(condition);
 const g=await gate23('gold 15m vs silver 1h on 2025-12-05 and 2025-12-06 using EMA 20 for chart 1 plus EMA 21 for chart 2');
 await g.check(condition,false);await g.check('studies are EMA 20');
});
test('Market repetition guard spans intervals on the same date',async()=>{
 const f=await gate23('gold 15m vs gold 1h on 2025-12-05 and 2025-12-06');
 await f.check('market untouched on this date');await f.check('market untouched on this date',false);await f.check('chart is gold 1h');
 await f.check('market untouched on this date');
});
test('Forward spacing gate finds prior same chart across intervening markets',async()=>{
 const f=await gate23();await f.check('at least 1 day after last on this chart',false);await f.check();await f.check();
 await f.check('at least 2 days after last on this chart',false);await f.check('at least 1 day after last on this chart');
});
test('Calendar range gate requires valid inclusive bounds before exiting replay',async()=>{
 const f=await gate23();await f.check();for(const range of ['2025-02-30 and 2025-12-06','2025-12-06 and 2025-12-07','2025-12-06 and 2025-12-01'])await f.check('between '+range,false);
 await f.check('between 2025-12-04 and 2025-12-05');
});
const assigned23='gold 15m vs silver 1h on 2025-12-01 and 2025-12-02 using EMA 20 for chart 1 plus RSI 14 for chart 2';
async function studies23(edit,body=assigned23,ok=true){
 const f=await gate23(body),r=await f.run('edit chart setup: '+edit);
 assert.equal(r.ok,ok,r.text);assert.deepEqual(f.calls,[]);
 return f;
}
test('Group equal study sets without detaching their replay targets',async()=>{
 const f=await studies23('group replays by study set');
 for(const label of ['EMA 20','EMA 20','RSI 14','RSI 14'])await f.check('studies are '+label);
 assert.deepEqual(f.calls.filter(s=>s.date).map(s=>s.frame),['15m','15m','1h','1h']);
});
test('Filter replay groups by exact study period and retain companions',async()=>{
 const f=await studies23('keep replays containing RSI 14',assigned23.replace('RSI 14','RSI 14 and ATR 9'));
 await f.check('studies are RSI 14 and ATR 9');await f.check('studies are RSI 14 and ATR 9');
 await studies23('keep replays containing RSI 15',assigned23,false);
});
test('Fill missing family without overwriting a different period',async()=>{
 const f=await studies23('fill missing replay EMA 50');
 await f.check('studies are EMA 20');await f.check('studies are EMA 50 and RSI 14');
});
test('Replace one exact setting while retaining sibling periods and refusing collisions',async()=>{
 const b=assigned23.replace('EMA 20','EMA 20 and 50');
 const f=await studies23('replace replay EMA 20 with SMA 9',b);await f.check('studies are EMA 50 and SMA 9');await f.check('studies are RSI 14');
 const g=await studies23('replace replay EMA 20 with EMA 50',b,false);await g.check('studies are EMA 20 and EMA 50');
});
test('Normalize replay lookbacks by nominal bar duration or reject entire conversion',async()=>{
 const b=assigned23.replace('RSI 14','EMA 12');
 const f=await studies23('set replay EMA span to 600 minutes',b);await f.check('studies are EMA 40');await f.check('studies are EMA 10');
 const g=await studies23('set replay EMA span to 315 minutes',b,false);await g.check('studies are EMA 20');
});
async function history23(body=assigned23){
 const f=await gate23(body);
 const edit=async(command,ok=true)=>{
  const n=f.calls.length,r=await f.run('edit chart setup: '+command);
  assert.equal(r.ok,ok,r.text);assert.equal(n,f.calls.length);
 };
 await f.check();
 return {...f,edit};
}
test('Carry the last assignment to only the immediate next replay',async()=>{
 const f=await history23();await f.edit('copy last replay studies to next');
 await f.check('studies are EMA 20');await f.check('studies are EMA 20');await f.check('studies are RSI 14');
});
test('Restore per-chart settings from history across interleaved dates',async()=>{
 const f=await history23();await f.check();await f.edit('unify replay studies');await f.edit('restore last replay studies per chart');
 await f.check('studies are EMA 20');await f.check('studies are RSI 14');
});
test('Bring remaining starts on the last date forward across chart blocks',async()=>{
 const f=await history23(assigned23.replace(' using',' by chart using'));
 await f.edit('finish last replay date first');await f.check('same date different market');assert.equal(f.calls.filter(s=>s.date).at(-1).frame,'1h');
});
test('Least sampled chart priority uses completed starts and stable pending order',async()=>{
 const f=await history23();await f.edit('prioritize least sampled replay charts');await f.check('chart is silver 1h');await f.check('chart is silver 1h');
 assert.deepEqual(f.calls.filter(s=>s.date).map(s=>s.date),['2025-12-01','2025-12-01','2025-12-02']);
});
test('Remove previously visited market dates across intervals while preserving next exit',async()=>{
 const f=await history23(assigned23.replace('silver','gold'));await f.edit('skip visited replay markets by date');await f.check('later date');
 assert.deepEqual(f.calls.filter(s=>s.do==='replay').map(s=>s.off||s.date),['2025-12-01',true,'2025-12-02']);await f.check('chart is gold 1h');
});
test('Reinsert a missing chart using its prior studies at the upcoming date',async()=>{
 const f=await history23();await f.edit('add last chart to next replay date',false);await f.check();
 await f.edit('order replays 2 and 1');await f.edit('skip next replay');await f.edit('add last chart to next replay date');
 await f.check('chart is gold 15m');await f.check('studies are RSI 14');assert.equal(f.calls.filter(s=>s.date).at(-1).date,'2025-12-02');
});
async function audit23(command,body=assigned23){
 const f=await history23(body),n=f.calls.length,r=await f.run(command);
 assert.ok(r.ok,r.text);assert.equal(n,f.calls.length);await f.check();
 return r.text;
}
test('Hindsight detects a return to earlier market dates across intervals',async()=>{
 const text=await audit23('audit replay hindsight',assigned23.replace('silver','gold').replace(' using',' by chart using'));
 assert.match(text,/Pending 2 .*1h 2025-12-01 follows Pending 1 15m 2025-12-02/);
 assert.match(await audit23('audit replay hindsight'),/No return/);
});
test('Market overlap joins same date across intervals including started groups',async()=>{
 const text=await audit23('audit replay market overlap',assigned23.replace('silver','gold'));
 assert.match(text,/2025-12-01 .*15m Started 1, 1h Pending 1/);assert.match(text,/2025-12-02/);
 assert.match(await audit23('audit replay market overlap'),/No same-market/);
});
test('Matched replay cohorts require the same nonempty settings on distinct charts',async()=>{
 const text=await audit23('find matched replay dates',assigned23.replace('RSI 14','EMA 20'));
 assert.match(text,/2025-12-01 .*EMA 20 .*Started 1 .*Pending 1/);assert.match(text,/2025-12-02/);
 assert.match(await audit23('find matched replay dates'),/No date/);
});
test('Study workload separates started requests from upcoming additions and ranks by queue',async()=>{
 const text=await audit23('audit replay study workload',assigned23.replace('RSI 14','RSI 14 and ATR 9'));
 assert.match(text,/1h .*additions in started groups 0 .*additions in pending groups 4 .*peak per start 2/);assert.match(text,/15m .*additions in started groups 1 .*additions in pending groups 1/);assert.ok(text.indexOf('1h')<text.indexOf('15m'));
});
test('Study confounds isolate settings consistently tied to particular charts',async()=>{
 const text=await audit23('audit replay study confounds');assert.match(text,/EMA 20 .*always on .*15m .*absent on .*1h/);
 assert.match(await audit23('audit replay study confounds',assigned23.replace('RSI 14','EMA 20')),/No always/);
});
const voice23=createRequire(import.meta.url)('../assets/companion-live.js');
test('Short commands close in 460 ms but preserve a 400 ms breath and longer speech',()=>{
 const ear=voice23.hearer(),feed=(r,n)=>Array.from({length:n},()=>ear.push(r)).filter(Boolean);
 assert.deepEqual(feed(.09,20),['start']);assert.deepEqual(feed(0,20),[]);feed(.09,10);
 assert.deepEqual(feed(0,22),[]);assert.deepEqual(feed(0,1),['end']);
 feed(.09,80);assert.deepEqual(feed(0,29),[]);assert.deepEqual(feed(0,1),['end']);
});
test('Audio sent for transcription retains speech and eight trailing frames',()=>{
 const f=Array.from({length:100},(_,i)=>new Int16Array(320).fill(i));
 const shorter=voice23.speechFrames(f,23);assert.equal(shorter.at(-1)[0],84);
 assert.equal(Buffer.from(voice23.wav(f),'base64').length-Buffer.from(voice23.wav(shorter),'base64').length,9600);
 assert.equal(voice23.speechFrames(f,0),f);
});
function synth23(){
 const spoken=[],voices=[{lang:'en-US',localService:false},{lang:'en-GB',localService:true}];
 const host={SpeechSynthesisUtterance:class{constructor(text){this.text=text}},speechSynthesis:{getVoices:()=>voices,speak:u=>spoken.push(u),cancel(){}}};
 return {host,spoken,voices};
}
test('Live device failure recovers on local English only and stops stale speech',()=>{
 const {host,spoken,voices}=synth23(),v=voice23.deviceOutput(host,()=>true),results=[];
 assert.ok(v.say({aloud(t,end){end(false);return true}},'Ready',1,x=>results.push(x)));
 assert.equal(spoken[0].voice,voices[1]);spoken[0].onend();assert.deepEqual(results,[true]);
 assert.ok(v.say(null,'Again',1,x=>results.push(x)));v.quiet();spoken[1].onend();assert.deepEqual(results,[true]);
 voices.pop();assert.equal(v.say(null,'Local only',1,()=>{}),false);
});
test('Stalled studio yields after 1200 ms only with local voice, late audio is suppressed',async t=>{
 t.mock.timers.enable({apis:['setTimeout']});const {host,voices}=synth23(),results=[];
 let release,decodes=0;
 t.mock.method(globalThis,'fetch',()=>new Promise(resolve=>{release=resolve}));
 for(const [k,v] of Object.entries({...host,window:{AudioContext:class{async resume(){}decodeAudioData(){decodes++}}}})){
  const old=Object.getOwnPropertyDescriptor(globalThis,k);
  Object.defineProperty(globalThis,k,{configurable:true,value:v});t.after(()=>{if(old)Object.defineProperty(globalThis,k,old);else delete globalThis[k]});
 }
 const studio=voice23.studio('test',[]);studio.speak('Ready',1,x=>results.push(x));
 t.mock.timers.tick(1199);assert.deepEqual(results,[]);t.mock.timers.tick(1);assert.deepEqual(results,[null]);
 release({ok:true,json:async()=>({audio:'AAAA'})});await new Promise(r=>setImmediate(r));assert.equal(decodes,0);
 voices.pop();studio.speak('Again',1,x=>results.push(x));t.mock.timers.tick(1201);assert.deepEqual(results,[null]);studio.quiet();
});
import {runInNewContext} from 'node:vm';
import {readFileSync} from 'node:fs';
test('A slow live answer speaks immediately without standing behind a spoken wait message',async()=>{
 const el=()=>({dataset:{},style:{setProperty(){}},append(...a){this.children=a},prepend(){},setAttribute(){},toggleAttribute(){},remove(){}});
 let port,respond;const spoken=[],scheduled=new Map(),track={addEventListener(){},stop(){}};
 const w={document:{createElement:el},navigator:{mediaDevices:{getUserMedia:async()=>({getAudioTracks:()=>[track],getTracks:()=>[track]})}},
  MutationObserver:class{observe(){}},addEventListener(){},removeEventListener(){},clearInterval(){},
  setTimeout(fn,ms){scheduled.set(ms,fn);return ms},clearTimeout(ms){scheduled.delete(ms)},btoa,AbortSignal,
  fetch:async()=>({ok:true,json:async()=>({text:'What is the active chart?'})}),
  AudioContext:class{state='running';audioWorklet={addModule:async()=>{}};async resume(){}async close(){}createGain(){return {gain:{},connect(){}}}createMediaStreamSource(){return {connect(){}}}},
  AudioWorkletNode:class{constructor(){this.port=port={}}connect(n){return n}disconnect(){}}
 };
 w.window=w;runInNewContext(readFileSync(new URL('../assets/companion-live.js',import.meta.url),'utf8'),w);
 const form=el(),v={quiet(){},aloud(t,done){spoken.push(t);done(true);return true}};
 const live=w.AureumCompanionLive.mount({root:el(),panel:el(),chat:el(),hello:el(),form,face:()=>'',voice:()=>v,alive:()=>true,busy:()=>false,status(){},ask:()=>new Promise(resolve=>{respond=()=>{live.reply('Gold is active.');resolve()}})});
 await form.children[0].onclick();await new Promise(r=>setImmediate(r));scheduled.get(260)();spoken.length=0;
 for(let i=0;i<50;i++)port.onmessage({data:{rms:i<25?.09:0,pcm:new Int16Array(320)}});
 await new Promise(r=>setImmediate(r));scheduled.get(2600)();assert.deepEqual(spoken,[]);respond();assert.deepEqual(spoken,['Gold is active.']);live.dispose();
});

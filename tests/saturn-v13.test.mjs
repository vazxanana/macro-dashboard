import {test} from 'node:test';
import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
const T=createRequire(import.meta.url)('../assets/pet-tasks.js');
function preview(){
 const calls=[],f={time:new Date(2026,11,26,12).getTime(),snap:'desk',calls};
 const env={now:()=>f.time,load:()=>({}),alerts:()=>[],onDesk:()=>true,snap:()=>f.snap,desk:s=>{calls.push(s);return 'OK'},chart:(market,frame)=>{calls.push({market,frame});return 'OK'},ask:a=>{calls.push(a);return 'fresh'}};
 f.run=q=>T.run(Array.isArray(q)?q:T.plan(q),env);return f;
}
async function gridTour(){
 const f=preview();await f.run('compare gold 15m and silver 4h and EURUSD 1h');f.calls.length=0;return f;
}
test('align all recent markets at new intervals and return',async()=>{
 const f=await gridTour();assert.ok((await f.run('preview matched markets across weekly, daily and 5m and return')).ok);
 assert.equal(f.calls.length,0);for(let i=0;i<4;i++)await f.run('apply next comparison');
 assert.deepEqual(f.calls.map(x=>x.list.map(p=>p.tf)),[['1w','1w','1w'],['1d','1d','1d'],['5m','5m','5m'],['15m','4h','1h']]);
});
test('every unordered pair exactly once per selected interval',async()=>{
 const f=await gridTour();await f.run('preview market pairs across 30m and daily');
 for(let i=0;i<6;i++)await f.run('apply next comparison');
 assert.deepEqual(f.calls.map(x=>x.list.map(p=>p.k).join('/')+x.list[1].tf),['xau/xag30m','xau/eurusd30m','xag/eurusd30m','xau/xag1d','xau/eurusd1d','xag/eurusd1d']);
});
test('walk adjacent intervals on each instrument',async()=>{
 const f=await gridTour();await f.run('preview adjacent intervals across daily, 4h, 15m');
 for(let i=0;i<3;i++)await f.run('apply next comparison');
 assert.deepEqual(f.calls.map(x=>x.list.map(p=>p.k+p.tf)),[['xau1d','xau4h'],['xau4h','xau15m'],['xag1d','xag4h']]);
});
test('keep first interval as reference for each successive chart',async()=>{
 const f=await gridTour();await f.run('preview anchored intervals across daily, 4h and 5m');
 await f.run('apply next comparison');await f.run('apply next comparison');
 assert.deepEqual(f.calls[1].list,[{k:'xau',tf:'1d'},{k:'xau',tf:'5m'}]);
});
test('reject ambiguous, repeated, oversized and stale sweeps without leaving prior actions',async()=>{
 const f=await gridTour();
 for(const intervals of ['1h and hourly','daily and 7h','daily','5m, 15m, 30m, 1h, 4h, daily']){
  await f.run('preview matched markets across daily and weekly');
  assert.equal((await f.run('preview market pairs across '+intervals)).ok,false);
  assert.equal((await f.run('apply next comparison')).ok,false);
 }
 f.snap='changed';assert.equal((await f.run('preview matched markets across daily and weekly')).ok,false);assert.deepEqual(f.calls,[]);
});
test('find a pair across reviewed and pending views without counting return',async()=>{
 const f=await gridTour();await f.run('preview market pairs across 15m and daily and return');
 await f.run('apply next comparison');
 assert.match((await f.run('find gold 15m in comparisons')).text,/Applied views: 1\nPending views: 1 \(return excluded\)/);
 assert.equal((await f.run('find gold and silver 15m in comparisons')).ok,false);assert.equal(f.calls.length,1);
});
test('prioritize matching views together without losing remaining order or return',async()=>{
 const f=await gridTour();await f.run('preview market pairs across 15m and daily and return');
 assert.ok((await f.run('prioritize silver daily in comparisons')).ok);assert.equal(f.calls.length,0);
 for(let i=0;i<7;i++)await f.run('apply next comparison');
 assert.deepEqual(f.calls.slice(0,3).map(s=>s.list.map(p=>p.k+p.tf)),[['xau1d','xag1d'],['xag1d','eurusd1d'],['xau15m','xag15m']]);
 assert.equal(f.calls[6].list.length,3);
});
test('regroup long sequences in chunks of four without discarding intervals',async()=>{
 const f=await gridTour();await f.run('preview matched markets across weekly, daily, 4h, 1h and 5m');
 assert.ok((await f.run('regroup comparisons by market')).ok);
 for(let i=0;i<6;i++)await f.run('apply next comparison');
 assert.deepEqual(f.calls.map(s=>s.list?.length||1),[4,1,4,1,4,1]);assert.equal(f.calls[1].frame,'5m');
});
test('comparison references expire across local midnight even inside two minutes',async()=>{
 const f=preview();f.time=new Date(2026,11,26,23,59,50).getTime();
 await f.run('compare gold 15m and silver 4h');assert.ok((await f.run('preview matched markets across daily and weekly')).ok);
 f.time+=11000;assert.equal((await f.run('apply next comparison')).ok,false);assert.equal(f.calls.length,1);
});
async function adjusted(cmd){
 const f=preview();await f.run('preview prep silver 4h with EMA 20/50 and RSI 14');
 assert.ok((await f.run('edit prep studies: '+cmd)).ok);assert.deepEqual(f.calls,[]);
 await f.run('apply prep');return f.calls[1].list.map(v=>v.t+v.n).sort();
}
test('scale a family by an exact rational factor',async()=>{
 assert.deepEqual(await adjusted('scale periods for EMA by 3/2'),['ema30','ema75','rsi14']);
});
test('trim a period range inclusively without changing RSI',async()=>{
 assert.deepEqual(await adjusted('trim periods for EMA to 15 through 20'),['ema20','rsi14']);
});
test('fill aligned gaps between current minimum and maximum',async()=>{
 assert.deepEqual(await adjusted('fill periods for EMA every 10'),['ema20','ema30','ema40','ema50','rsi14']);
});
test('match existing period sets rather than appending',async()=>{
 assert.deepEqual(await adjusted('match periods for RSI to EMA'),['ema20','ema50','rsi20','rsi50']);
});
test('reject invalid period transforms and retain the prep draft',async()=>{
 const f=preview();await f.run('preview prep silver 4h with EMA 20/50 and RSI 14');
 for(const cmd of ['scale periods for EMA by 1/3','scale periods for EMA by 1/0','scale periods for EMA by 20','fill periods for EMA every 4','fill periods for EMA every 1','match periods for EMA to SMA','trim periods for EMA to 21 through 49'])
 assert.equal((await f.run('edit prep studies: '+cmd)).ok,false);
 await f.run('apply prep');assert.deepEqual(f.calls[1].list.map(v=>v.n).sort(),[14,20,50]);
});
test('chart editor retains instrument and interval through period scaling',async()=>{
 const f=preview();await f.run('preview chart setup: add EMA 20/50 and RSI 14 to silver 1h');
 assert.ok((await f.run('edit chart setup: scale periods for EMA by 2')).ok);
 await f.run('apply chart setup');assert.deepEqual(f.calls[0].list,[{k:'xag',tf:'1h'}]);
 assert.deepEqual(f.calls[1].list.map(v=>v.n),[40,100,14]);
});
async function windowPrep(){
 const f=preview();assert.ok((await f.run('preview prep silver 15m with EMA 20 and RSI 14')).ok);return f;
}
test('audit study windows without changing prep',async()=>{
 const f=await windowPrep(),r=await f.run('show prep study windows');
 assert.match(r.text,/EMA 20 • 300 minutes/);assert.match(r.text,/RSI 14 • 210 minutes/);
 assert.match((await f.run('compare prep edits')).text,/No changes/);assert.deepEqual(f.calls,[]);
});
test('compatible intervals require exact integral periods for every study',async()=>{
 const f=await windowPrep();assert.match((await f.run('find compatible prep intervals')).text,/1m, 5m, 30m\n/);
});
test('retime the chart and all periods together with undo and redo',async()=>{
 const f=await windowPrep();assert.ok((await f.run('retime prep to 30m')).ok);
 await f.run('undo prep edit');assert.match((await f.run('show prep study windows')).text,/EMA 20/);
 await f.run('redo prep edit');await f.run('apply prep');
 assert.equal(f.calls[0].frame,'30m');assert.deepEqual(f.calls[1].list.map(v=>v.n).sort(),[10,7]);
});
test('add indicator by hours of bar time',async()=>{
 const f=await windowPrep();assert.ok((await f.run('add prep SMA over 6 hours')).ok);
 await f.run('apply prep');assert.deepEqual(f.calls[1].list.at(-1),{t:'sma',n:24});
});
test('inexact and unsupported windows never partially change the draft',async()=>{
 const f=await windowPrep();
 for(const cmd of ['retime prep to daily','retime prep to 1h','add prep EMA over 5 hours','add prep SMA over 23 minutes'])assert.equal((await f.run(cmd)).ok,false);
 assert.match((await f.run('compare prep edits')).text,/No changes/);
});
test('warn when changing the interval without adapting periods',async()=>{
 const f=await windowPrep();assert.match((await f.run('set prep panel 1 to 30m')).text,/Changing 15m to 30m/);
 assert.match((await f.run('show prep study windows')).text,/EMA 20 • 600 minutes/);
});
test('inspect rounded windows without changing periods',async()=>{
 const f=await windowPrep();const r=await f.run('inspect retiming to 1h');
 assert.match(r.text,/RSI 14 → 4 bars \(\+30 minutes\)/);assert.match(r.text,/EMA 20 → 5 bars \(0 minutes\)/);
 assert.match((await f.run('compare prep edits')).text,/No changes/);
});
test('exact failures isolate conflicting periods and offer alternatives',async()=>{
 const f=await windowPrep();const r=await f.run('retime prep to 1h');assert.equal(r.ok,false);
 assert.match(r.text,/RSI 14/);assert.doesNotMatch(r.text,/EMA/);assert.match(r.text,/Exact alternatives: 1m, 5m, 30m/);
});
test('explicit per-study tolerance gates rounding and reports actual drift',async()=>{
 const f=await windowPrep();assert.equal((await f.run('retime prep to 1h within 29 minutes')).ok,false);
 const r=await f.run('retime prep to 1h within 30 minutes');assert.ok(r.ok);assert.match(r.text,/\+30 minutes/);
 await f.run('apply prep');assert.equal(f.calls[0].frame,'1h');assert.deepEqual(f.calls[1].list.map(v=>v.n).sort(),[4,5]);
});
test('tolerance cannot merge duplicate rounded periods',async()=>{
 const f=preview();await f.run('preview prep silver 15m with EMA 20/21');
 assert.equal((await f.run('retime prep to 1h within 30 minutes')).ok,false);
 assert.match((await f.run('compare prep edits')).text,/No changes/);
});
function learningPage(){
 const f=preview(),data=new Map(),store=()=>({getItem:k=>data.get(k),setItem:(k,v)=>data.set(k,v),removeItem:k=>data.delete(k)});
 const b=T.brain('local',store,store,()=>f.time);f.recap=()=>b.recap(true);f.ask=q=>b.respond(q);f.ask('learn my habits');
 f.command=async q=>{const steps=f.ask(q)?.steps||T.plan(q),result=await f.run(steps);b.observe(steps,result);return result};
 return f;
}
async function following(){
 const f=learningPage();
 for(const n of [0,1,2,3,4,5,6]){
  if([0,2,4,6].includes(n))await f.command('open gold 15m');
  if([1,3].includes(n)){await f.command('open silver 4h');f.ask('log mistake confidential example');}
  if(n===3)await f.command('open EURUSD 1h');
  if(n!==6)f.time+=86400000;
 }
 f.calls.length=0;return f;
}
test('day after chart records counts exact calendar days and excludes unfinished windows',async()=>{
 const f=await following(),r=f.ask('show charts the day after chart record 1');
 assert.match(r.text,/2 of 3 days/);assert.match(r.text,/Silver 4h/);assert.doesNotMatch(r.text,/Gold 15m • 202/);
});
test('preview only repeated next-day charts with history verification',async()=>{
 const f=await following();await f.command('preview recurring charts the day after chart record 1');
 assert.deepEqual(f.calls,[]);await f.command('apply chart setup');assert.deepEqual(f.calls,[{market:'xag',frame:'4h'}]);
});
test('next-day preparation binds exclusions and obtains fresh readings',async()=>{
 const q='preview recurring prep the day after chart record 1',f=await following();await f.command(q);
 f.ask('exclude silver from chart learning');assert.equal((await f.command('apply prep')).ok,false);assert.deepEqual(f.calls,[]);
 const g=await following();await g.command(q);await g.command('apply prep');assert.ok(g.calls.some(c=>c.intent==='trend'&&c.market==='xag'));
});
test('next day repeated mistakes show record references without exposing labels',async()=>{
 const f=await following();const r=f.ask('show recurring mistakes the day after chart record 1');
 assert.match(r.text,/Mistake record 1/);assert.doesNotMatch(r.text,/confidential/);
});
test('transition audit distinguishes other charts from no chart records',async()=>{
 const f=await following(),r=f.ask('review transition from chart record 1 to EURUSD 1h');
 assert.match(r.text,/with target • 2026-12-29/);assert.match(r.text,/Other charts only • 2026-12-27/);
 assert.match(r.text,/No eligible chart records • 2026-12-31/);assert.deepEqual(f.calls,[]);
});
test('latest transition pairs consecutive chart dates one at a time',async()=>{
 const f=await following();await f.command('preview latest transition from chart record 1 to silver 4h');assert.deepEqual(f.calls,[]);
 await f.command('apply next replay');assert.equal(f.calls.at(-1).market,'xau');assert.equal(f.calls.at(-1).date,'2026-12-28');
 await f.command('apply next replay');assert.equal(f.calls.at(-1).market,'xag');assert.equal(f.calls.at(-1).date,'2026-12-29');
});
test('contrast replays use source dates with actual following-day observations',async()=>{
 const f=await following();await f.command('preview contrast transition from chart record 1 to EURUSD 1h');
 await f.command('apply next replay');await f.command('apply next replay');
 assert.deepEqual(f.calls.filter(x=>x.date).map(x=>[x.market,x.date]),[['xau','2026-12-26'],['xau','2026-12-28']]);
});
test('mistake transition uses the exact entry date and invalidates after correction',async()=>{
 const f=await following(),q='preview mistake 1 transition from chart record 1 to silver 4h';
 const plan=f.ask(q);assert.doesNotMatch(JSON.stringify(plan),/confidential/);const r=await f.run(plan.steps);assert.match(r.text,/2026-12-27/);
 f.ask('correct mistake 1 new label');assert.equal((await f.command('apply next replay')).ok,false);assert.deepEqual(f.calls,[]);
});
async function contextPage(tied=false){
 const f=learningPage();
 for(let i=0;i<7;i++){
  if(i%2===0)await f.command('compare gold 15m and EURUSD 1h');
  else if(tied||i===1)await f.command('compare silver 4h and gold 1h');
  else await f.command('open silver 4h');
  f.time+=86400000;
 }
 f.calls.length=0;return f;
}
test('context follow-ups count recorded days and retire charts already logged today',async()=>{
 const f=await contextPage();assert.match(f.ask('show chart follow-ups').text,/Silver 4h • 3 of 3/);
 await f.command('open silver 4h');assert.match(f.ask('show chart follow-ups').text,/No remaining/);
});
test('top follow-up requires a unique winner and previews only',async()=>{
 const f=await contextPage();await f.command('preview top chart follow-up');assert.deepEqual(f.calls,[]);
 await f.command('apply chart setup');assert.deepEqual(f.calls,[{market:'xag',frame:'4h'}]);
 const g=await contextPage(true);assert.match(g.ask('preview top chart follow-up').text,/tie/);
});
test('follow-up prep includes all tied charts and invalidates on exclusion',async()=>{
 const f=await contextPage(true);const r=await f.command('preview chart follow-up prep');
 assert.match(r.text,/Silver/);assert.match(r.text,/Gold/);f.ask('exclude silver from chart learning');
 assert.equal((await f.command('apply prep')).ok,false);assert.deepEqual(f.calls,[]);
});
test('recap tip is opt-in, discreet, and disabled during paused learning',async()=>{
 const f=await contextPage();assert.equal(f.recap(),'');f.ask('enable chart follow-up recaps');
 assert.match(f.recap(),/show chart follow-ups/);assert.doesNotMatch(f.recap(),/Silver/);
 f.ask('use planning only recaps');assert.equal(f.recap(),'');f.ask('include personal recap topics');
 f.ask('pause learning');assert.equal(f.recap(),'');f.ask('learn my habits');f.ask('disable chart follow-up recaps');assert.equal(f.recap(),'');
});
test('follow-up tie can be resolved by numbered chart pick',async()=>{
 const f=await contextPage(true);f.ask('show chart follow-ups');
 await f.command('preview chart pick 2');await f.command('apply chart setup');
 assert.deepEqual(f.calls,[{market:'xau',frame:'1h'}]);
});
test('exception dates show only alternate records on matching days',async()=>{
 const f=await contextPage();await f.command('open EURUSD 4h');f.time+=86400000;
 await f.command('compare gold 15m and EURUSD 1h');f.time+=86400000;f.ask('show chart follow-ups');
 const r=f.ask('show exceptions for follow-up 1');assert.match(r.text,/2027-01-02/);assert.match(r.text,/4h/);
 f.time+=120000;assert.match(f.ask('show exceptions for follow-up 1').text,/fresh list/);
});
test('follow-up replay selection stays tied to original context',async()=>{
 const f=await contextPage();f.ask('show chart follow-ups');await f.command('preview replays for follow-up 1');
 await f.command('apply next replay');assert.equal(f.calls.at(-1).date,'2026-12-31');
 f.ask('exclude gold from chart learning');assert.equal((await f.command('apply next replay')).ok,false);
});
test('mistake overlap scoped to follow-up dates with no label disclosure',async()=>{
 const f=learningPage();
 for(let i=0;i<5;i++){
  await f.command(i%2?'open silver 4h':'open gold 15m');if(i%2)f.ask('log mistake private example');f.time+=86400000;
 }
 f.ask('show chart follow-ups');const r=f.ask('show recurring mistakes for follow-up 1');
 assert.match(r.text,/Mistake record 1/);assert.doesNotMatch(r.text,/private/);
});
test('identify goal links and logged progress without disclosing titles',async()=>{
 const f=await contextPage();f.ask('add goal private goal');f.ask('link chart for goal 1 to silver 4h');f.ask('show chart follow-ups');
 const q='show goals for follow-up 1';assert.match(f.ask(q).text,/Goal 1 • no progress/);
 f.ask('worked on goal 1');const r=f.ask(q);assert.match(r.text,/Goal 1 • progress logged/);assert.doesNotMatch(r.text,/private/);
});
test('link a numbered follow-up without replacing existing goals or logging progress',async()=>{
 const f=await contextPage(true);f.ask('add goal private goal');f.ask('show chart follow-ups');
 assert.match(f.ask('link follow-up 2 to goal 1').text,/Gold 1h/);assert.match(f.ask('link follow-up 1 to goal 1').text,/already/);
 assert.match(f.ask('show goals for follow-up 2').text,/no progress/);
});
test('unfinished goal prep excludes completed goals and rechecks progress on apply',async()=>{
 const f=await contextPage(true);f.ask('add goal first');f.ask('add goal second');f.ask('show chart follow-ups');
 f.ask('link follow-up 1 to goal 1');f.ask('link follow-up 2 to goal 2');f.ask('worked on goal 2');
 const q='preview unfinished goal follow-ups',r=await f.command(q);assert.match(r.text,/Silver/);assert.doesNotMatch(r.text,/Gold/);
 f.ask('worked on goal 1');assert.equal((await f.command('apply prep')).ok,false);assert.deepEqual(f.calls,[]);
});
test('goal comparison separates supporting dates and alternate observation days',async()=>{
 const f=learningPage();f.ask('add goal personal');
 for(let i=0;i<7;i++){
  await f.command(i%2===0?'open gold 15m':i===3?'open EURUSD 1h':'open silver 4h');
  if(i===1||i===3)f.ask('worked on goal 1');f.time+=86400000;
 }
 f.ask('show chart follow-ups');const r=f.ask('review goal 1 with follow-up 1');
 assert.match(r.text,/1 of 2/);assert.match(r.text,/1 of 1/);assert.doesNotMatch(r.text,/personal/);
});
function recoveryDesk(){
 const f={state:'private-original',calls:[]};
 const env={now:Date.now,load:()=>({}),alerts:()=>[],onDesk:()=>true,snap:()=>f.state,
 undesk:s=>{if(f.fail)throw Error();f.state=s},desk:s=>{f.calls.push(s);f.state+=' changed';return 'OK'}};
 f.run=q=>T.run(T.plan(q),env);return f;
}
test('checkpoint duplicate groups do not disclose raw state or restore it',async()=>{
 const f=recoveryDesk();for(const n of ['A','B'])await f.run('save chart checkpoint '+n);
 await f.run('add RSI');await f.run('save chart checkpoint C');
 assert.equal((await f.run('find duplicate chart checkpoints')).text,'A = B');assert.match(f.state,/changed/);
});
test('map checkpoint positions against both undo and redo history',async()=>{
 const f=recoveryDesk();await f.run('save chart checkpoint A');await f.run('add RSI');await f.run('add EMA 20');
 await f.run('save chart checkpoint B');await f.run('undo chart change');
 assert.equal((await f.run('map chart checkpoints to history')).text,'A • undo 1\nB • redo 1');
});
test('backup before restore refuses collisions and preserves both states',async()=>{
 const f=recoveryDesk();await f.run('save chart checkpoint A');await f.run('add RSI');
 assert.equal((await f.run('restore chart checkpoint A saving current as a')).ok,false);assert.match(f.state,/changed/);
 assert.match((await f.run('restore chart checkpoint A saving current as B')).text,/saved as/);assert.equal(f.state,'private-original');
 await f.run('restore chart checkpoint B');assert.match(f.state,/changed/);
});
test('unverified restore clears queued chart edits and retains recovery backup',async()=>{
 const f=recoveryDesk();await f.run('save chart checkpoint A');await f.run('add RSI');
 assert.ok((await f.run('preview chart setup: add EMA 20')).ok);f.fail=true;
 assert.equal((await f.run('restore chart checkpoint A saving current as B')).ok,false);
 assert.equal((await f.run('apply chart setup')).ok,false);assert.match((await f.run('show chart checkpoints')).text,/B •/);
});
async function branchDesk(){
 const f=recoveryDesk();await f.run('save chart checkpoint Start');await f.run('add RSI');
 await f.run('add EMA 20');await f.run('save chart checkpoint End');return f;
}
test('directional checkpoint navigation preserves redo and rejects wrong direction',async()=>{
 const f=await branchDesk();assert.equal((await f.run('redo to chart checkpoint Start')).ok,false);
 assert.ok((await f.run('undo to chart checkpoint Start')).ok);assert.equal(f.state,'private-original');
 assert.ok((await f.run('redo to chart checkpoint End')).ok);assert.equal(f.state,'private-original changed changed');
});
test('preview restore consequences without consuming pending edits',async()=>{
 const f=await branchDesk();await f.run('undo chart change');await f.run('preview chart setup: add RSI');
 const r=await f.run('preview restoring chart checkpoint Start');
 assert.match(r.text,/discard 1 redo step and clear 1 stored/);assert.doesNotMatch(r.text,/private/);
 assert.ok((await f.run('apply chart setup')).ok);
});
test('protect redo endpoint before branching and reject unavailable redo',async()=>{
 const f=await branchDesk(),q='restore chart checkpoint Start saving redo endpoint as Later';
 assert.equal((await f.run(q)).ok,false);await f.run('undo chart change');assert.ok((await f.run(q)).ok);
 assert.equal(f.state,'private-original');await f.run('restore chart checkpoint Later');assert.equal(f.state,'private-original changed changed');
});
test('unverified undo invalidates a pending edit even if snapshot still matches',async()=>{
 const f=await branchDesk();await f.run('preview chart setup: add RSI');f.fail=true;
 assert.equal((await f.run('undo chart change')).ok,false);assert.equal((await f.run('apply chart setup')).ok,false);
});
test('redo audit counts only uncovered snapshots and leaves chart unchanged',async()=>{
 const f=await branchDesk();await f.run('undo to chart checkpoint Start');
 const r=await f.run('audit chart redo protection');
 assert.match(r.text,/Redo 1 • unprotected\nRedo 2 • End/);assert.match(r.text,/needed: 1 • free: 2/);
 assert.equal(f.state,'private-original');assert.doesNotMatch(r.text,/private-original/);
});
test('protect all distinct redo states before branching and restore an intermediate state',async()=>{
 const f=await branchDesk();await f.run('forget chart checkpoint End');await f.run('undo to chart checkpoint Start');
 assert.match((await f.run('protect chart redo as Branch')).text,/New checkpoints: 2/);
 await f.run('add ATR');await f.run('restore chart checkpoint Branch 2');assert.equal(f.state,'private-original changed changed');
 await f.run('restore chart checkpoint Branch 1');assert.equal(f.state,'private-original changed');
});
test('redo backup refuses partial writes on collisions, insufficient capacity or drift',async()=>{
 const f=await branchDesk();await f.run('forget chart checkpoint End');await f.run('undo to chart checkpoint Start');
 await f.run('save chart checkpoint Branch 2');assert.equal((await f.run('protect chart redo as Branch')).ok,false);
 await f.run('save chart checkpoint Extra');assert.equal((await f.run('protect chart redo as Other')).ok,false);
 f.state='drift';assert.equal((await f.run('protect chart redo as Other')).ok,false);
 assert.doesNotMatch((await f.run('show chart checkpoints')).text,/Branch 1|Other/);
});
function navigationDesk(){
 const f={allowed:['/#journal','/#profile'],time:Date.now()};
 const env={now:()=>f.time,load:()=>({}),alerts:()=>[],onDesk:()=>true,snap:()=> 'private-state',
 canGo:path=>{if(f.fail)throw Error();return f.allowed.includes(path)}};
 f.run=q=>T.run(T.plan(q),env);return f;
}
test('available routes omit restricted pages and collapse aliases',async()=>{
 const f=navigationDesk();assert.equal((await f.run('show available pages')).text,'Available destinations • journal, profile');
 f.fail=true;assert.match((await f.run('show available pages')).text,/No destinations/);
});
test('departure report includes pending edits and temporary states without labels',async()=>{
 const f=navigationDesk();await f.run('save chart checkpoint Private');await f.run('preview prep silver 15m');
 const r=await f.run('check before leaving');assert.match(r.text,/preparation/);assert.match(r.text,/1 temporary checkpoint/);
 assert.doesNotMatch(r.text,/private|silver/i);assert.ok((await f.run('review prep')).ok);
});
test('guarded departure refuses drafts and checkpoints until expiry then checks permission',async()=>{
 const f=navigationDesk(),q='open journal if no chart work is pending';
 await f.run('preview chart setup: add RSI');assert.equal((await f.run(q)).go,null);
 await f.run('save chart checkpoint A');f.time+=120000;assert.equal((await f.run(q)).go,null);
 f.time+=1800000;assert.equal((await f.run(q)).go,'/#journal');
 f.allowed=[];assert.equal((await f.run(q)).go,null);
});
test('fallback only uses explicitly named available pages, with primary first',async()=>{
 const f=navigationDesk(),q='open users or fall back to journal';assert.equal((await f.run(q)).go,'/#journal');
 f.allowed.push('/#users');assert.equal((await f.run(q)).go,'/#users');
 assert.equal((await f.run('open users or fall back to unknown')).go,null);f.fail=true;assert.equal((await f.run(q)).go,null);
});
function slowPage(){
 const f={state:'initial',calls:[],progress:[],waiting:[],time:Date.now()};
 const env={now:()=>f.time,load:()=>({}),alerts:()=>[],onDesk:()=>true,canGo:()=>true,snap:()=>f.state,
 undesk:s=>{f.state=s},desk:()=>{f.state='selected';return 'OK'},chart:()=>{f.state='selected';return 'OK'},
 briefingSnapshot:()=>f.state,initialBriefingProgress:(n,total,cancel,current)=>{f.current=current;f.progress.push([n,total]);f.cancel=cancel},
 ask:a=>{f.calls.push(a);return new Promise(resolve=>f.waiting.push(resolve))}};
 f.run=q=>T.run(T.plan(q),env);f.release=()=>f.waiting.splice(0).forEach(fn=>fn('private answer'));
 f.start=()=>f.run('prep gold and silver reading trend and news');return f;
}
const nextTurn=()=>new Promise(resolve=>setImmediate(resolve));
test('report initial briefing progress in ordered groups',async()=>{
 const f=slowPage(),pending=f.start();await nextTurn();f.release();await nextTurn();f.release();
 assert.ok((await pending).ok);assert.deepEqual(f.progress,[[0,4],[2,4]]);
});
test('cancelling initial readings returns promptly and preserves undo for chart changes',async()=>{
 const f=slowPage(),pending=f.start();await nextTurn();f.cancel();const r=await pending;
 assert.equal(r.ok,false);assert.match(r.text,/cancelled/);assert.equal(f.calls.length,2);
 await f.run('undo chart change');assert.equal(f.state,'initial');f.release();await nextTurn();
 assert.equal((await f.run('show briefing gaps')).ok,false);
});
test('chart drift during initial reads discards replies and skips further requests',async()=>{
 const f=slowPage(),pending=f.start();await nextTurn();f.state='manual';f.release();
 const r=await pending;assert.equal(r.ok,false);assert.doesNotMatch(r.text,/private answer/);assert.equal(f.calls.length,2);
});
test('departure guard detects live initial readings before any shortcut exists',async()=>{
 const f=slowPage(),pending=f.start();await nextTurn();const r=await f.run('open journal if no chart work is pending');
 assert.equal(r.go,null);assert.match(r.text,/initial briefing/);f.cancel();await pending;f.release();
});
async function stagedSlow(){
 const f=slowPage();await f.run('preview prep gold and silver');await f.run('apply prep charts first');return f;
}
test('cancelled deferred readings restore pending selection',async()=>{
 const f=await stagedSlow(),task=f.run('fetch prep news only');await nextTurn();f.cancel();
 assert.match((await task).text,/Pending readings retained/);assert.match((await f.run('show prep progress')).text,/4 pending/);f.release();
});
test('prior completed briefing shortcuts survive cancellation of another deferred group',async()=>{
 const f=await stagedSlow(),first=f.run('fetch prep news only');await nextTurn();f.release();await first;
 const second=f.run('fetch prep readings');await nextTurn();f.cancel();await second;f.release();
 assert.match((await f.run('show prep progress')).text,/2 available .* 2 pending/);
 assert.ok((await f.run('show briefing coverage')).ok);
});
test('cancel during full application converts to a readings-only retry',async()=>{
 const f=slowPage();await f.run('preview prep silver 15m');const task=f.run('apply prep');await nextTurn();f.cancel();await task;f.release();
 assert.match((await f.run('show prep progress')).text,/Charts applied .* 2 pending/);
 const retry=f.run('fetch prep readings');await nextTurn();f.release();assert.ok((await retry).ok);
});
test('current progress names active reading targets without answers',async()=>{
 const f=slowPage(),task=f.start();await nextTurn();assert.deepEqual(f.current,['Gold trend','Gold news']);
 f.release();await nextTurn();assert.deepEqual(f.current,['Silver trend','Silver news']);f.release();await task;
});
async function readingQueue(){
 const f=preview();await f.run('preview prep gold, silver and EURUSD reading price, trend and news');
 await f.run('apply prep charts first');f.calls.length=0;return f;
}
test('fetch an exact count in queue order and refuse oversized groups',async()=>{
 const f=await readingQueue();for(const n of [0,10])assert.equal((await f.run('fetch next '+n+' prep readings')).ok,false);
 await f.run('fetch next 4 prep readings');assert.deepEqual(f.calls.map(a=>a.intent),['price','trend','news','price']);
 assert.match((await f.run('show prep progress')).text,/5 pending/);
});
test('one reading per market respects different pending positions',async()=>{
 const f=await readingQueue();await f.run('fetch prep reading 1');f.calls.length=0;
 await f.run('fetch one prep reading per market');
 assert.deepEqual(f.calls.map(a=>[a.market,a.intent]),[['xau','trend'],['xag','price'],['eurusd','price']]);
});
test('finish just markets with prior attempts',async()=>{
 const f=await readingQueue();assert.equal((await f.run('fetch prep for started markets')).ok,false);
 await f.run('fetch prep reading 4');await f.run('fetch prep for started markets');
 assert.deepEqual(f.calls.map(a=>a.market),['xag','xag','xag']);assert.match((await f.run('show prep progress')).text,/6 pending/);
});
test('markets without results include failed first requests but skip successful markets',async()=>{
 const f=await stagedSlow(),initial=f.run('fetch prep trend only');await nextTurn();
 f.waiting.shift()('fresh');f.waiting.shift()(null);await initial;f.calls.length=0;
 const task=f.run('fetch prep for markets without results');await nextTurn();f.release();await task;
 assert.deepEqual(f.calls.map(a=>[a.market,a.intent]),[['xag','news']]);assert.match((await f.run('show prep progress')).text,/1 pending/);
});
test('inspect compatible request batches and minimum without fetching',async()=>{
 const f=await readingQueue();const r=await f.run('check prep batches');
 assert.match(r.text,/Current batches: 6 • minimum: 5/);assert.deepEqual(f.calls,[]);
});
test('optimize compatible groups with undo and no lost readings',async()=>{
 const f=await readingQueue();await f.run('optimize prep batches');
 assert.match((await f.run('check prep batches')).text,/Current batches: 5/);
 await f.run('undo prep edit');assert.match((await f.run('check prep batches')).text,/Current batches: 6/);
 await f.run('redo prep edit');await f.run('fetch prep readings');
 assert.equal(new Set(f.calls.map(r=>r.market+r.intent)).size,9);
 for(let i=0;i<8;i+=2)assert.ok(f.calls[i].market===f.calls[i+1].market||f.calls[i].intent===f.calls[i+1].intent);
});
test('prioritize one category and preserve all remaining reading order',async()=>{
 const f=await readingQueue();await f.run('prioritize prep news');await f.run('fetch next 5 prep readings');
 assert.deepEqual(f.calls.map(a=>a.intent),['news','news','news','price','trend']);
});
test('next batch respects a singleton boundary',async()=>{
 const f=await readingQueue();await f.run('fetch next prep batch');assert.equal(f.calls.length,2);
 await f.run('fetch next prep batch');assert.equal(f.calls.length,3);assert.equal(f.calls.at(-1).intent,'news');
});
function gapPage(){
 const f={time:new Date(2026,11,26,12).getTime(),calls:[],failed:new Set()};
 const env={now:()=>f.time,load:()=>({}),alerts:()=>[],onDesk:()=>true,snap:()=> 'stable',desk:()=> 'OK',
 ask:a=>{f.calls.push(a.market+a.intent);return f.failed.has(a.market+a.intent)?null:'mock data'}};
 f.run=q=>T.run(T.plan(q),env);return f;
}
test('time gap audit separates local completion times from unavailable readings',async()=>{
 const f=gapPage();f.failed.add('xagnews');await f.run('prep gold and silver');f.time+=9010;
 await f.run('refresh chart briefing trend for silver');f.calls=[];
 const r=await f.run('show briefing time gaps');assert.match(r.text,/trend • 9010 ms • earliest Gold • latest Silver/);
 assert.match(r.text,/news • incomplete/);assert.deepEqual(f.calls,[]);
});
test('refresh only complete groups over the threshold, excluding mismatched news periods',async()=>{
 const f=gapPage();await f.run('prep gold and silver');f.time+=5000;await f.run('refresh chart briefing trend for gold');
 await f.run('switch briefing news to tomorrow for silver');f.calls=[];
 await f.run('refresh briefing gaps over 5 seconds');assert.deepEqual(f.calls,[]);
 await f.run('refresh briefing gaps over 4 seconds for silver and gold');assert.deepEqual(f.calls,['xagtrend','xautrend']);
});
test('never successful retries distinguish persistent absence from a later outage',async()=>{
 const f=gapPage();f.failed.add('xagnews');await f.run('prep gold and silver');f.failed.add('xaunews');
 await f.run('refresh chart briefing');f.calls=[];await f.run('retry never successful readings');assert.deepEqual(f.calls,['xagnews']);
});
test('first failure retry avoids repeated failures',async()=>{
 const f=gapPage();f.failed.add('xagnews');await f.run('prep gold and silver');f.failed.add('xaunews');
 await f.run('refresh chart briefing');f.calls=[];await f.run('retry first failures');assert.deepEqual(f.calls,['xaunews']);
});
async function plannedPage(){
 const f=gapPage();f.failed.add('xagnews');await f.run("prep gold and silver with tomorrow's news");f.calls=[];
 const r=await f.run('preview briefing refresh');assert.match(r.text,/2 batches/);assert.match(r.text,/tomorrow/);
 assert.doesNotMatch(r.text,/mock data/);assert.deepEqual(f.calls,[]);return f;
}
test('refresh preview is read-only and applies only once',async()=>{
 const f=await plannedPage();f.failed.clear();assert.ok((await f.run('apply refresh plan')).ok);
 assert.equal((await f.run('apply refresh plan')).ok,false);assert.equal(f.calls.length,4);
});
test('choose distinct refresh entries in requested order without forgetting others',async()=>{
 const f=await plannedPage();assert.equal((await f.run('keep refresh items 2 and 2')).ok,false);
 await f.run('keep refresh items 4 and 1');await f.run('apply refresh plan');
 assert.deepEqual(f.calls,['xagnews','xautrend']);assert.match((await f.run('inspect chart briefing')).text,/Gold • news/);
});
test('missing refreshes move first and completed readings stay in order',async()=>{
 const f=await plannedPage();await f.run('prioritize missing refreshes');await f.run('apply refresh plan');
 assert.deepEqual(f.calls,['xagnews','xautrend','xaunews','xagtrend']);
});
test('undo refresh selection without extending deadline or restoring stale requests',async()=>{
 const f=await plannedPage();await f.run('keep refresh item 3');f.time+=119000;
 assert.match((await f.run('undo refresh plan edit')).text,/2 batches/);f.time+=1000;
 assert.equal((await f.run('apply refresh plan')).ok,false);assert.deepEqual(f.calls,[]);
});
test('changing briefing invalidates refresh selections and cancellation retains shortcuts',async()=>{
 const f=await plannedPage();await f.run('cancel refresh plan');assert.ok((await f.run('inspect chart briefing')).ok);
 await f.run('preview briefing refresh');await f.run('forget chart briefing for silver');
 assert.equal((await f.run('apply refresh plan')).ok,false);assert.deepEqual(f.calls,[]);
});
test('step through refresh pairs without repeating completed requests',async()=>{
 const f=await plannedPage();await f.run('keep refresh items 2, 4 and 3');
 const r=await f.run('apply next refresh batch');assert.match(r.text,/1 refresh item/);
 assert.deepEqual(f.calls,['xaunews','xagnews']);assert.equal((await f.run('undo refresh plan edit')).ok,false);
 await f.run('apply next refresh batch');assert.deepEqual(f.calls,['xaunews','xagnews','xagtrend']);
 assert.equal((await f.run('apply next refresh batch')).ok,false);
});
test('sort refresh by oldest local check including failed checks',async()=>{
 const f=await plannedPage();f.time+=3000;await f.run('refresh chart briefing for gold');
 f.calls=[];await f.run('preview briefing refresh');await f.run('order refresh oldest first');
 await f.run('apply next refresh batch');assert.deepEqual(f.calls,['xagtrend','xagnews']);
});
test('group comparable categories across markets before applying',async()=>{
 const f=await plannedPage();await f.run('group refresh by reading');await f.run('apply refresh plan');
 assert.deepEqual(f.calls,['xautrend','xagtrend','xaunews','xagnews']);
});
test('cancel active refresh and retain custom order for retry',async()=>{
 const f=slowPage(),init=f.start();await nextTurn();f.release();await nextTurn();f.release();await init;
 await f.run('preview briefing refresh');await f.run('keep refresh items 3 and 1');
 const task=f.run('apply next refresh batch');await nextTurn();await f.run('cancel briefing refresh');await task;f.release();
 const r=await f.run('review refresh plan');assert.match(r.text,/1\. Silver • trend\n2\. Gold • trend/);
});
async function activeRefreshDesk(){
 const f=slowPage(),task=f.start();await nextTurn();f.release();await nextTurn();f.release();await task;f.calls=[];return f;
}
test('stop on first failed batch retains unattempted readings only',async()=>{
 const f=await plannedPage();await f.run('prioritize missing refreshes');
 const r=await f.run('apply refresh plan until failure');assert.match(r.text,/Paused/);assert.equal(f.calls.length,2);
 f.calls=[];await f.run('apply refresh plan');assert.deepEqual(f.calls,['xaunews','xagtrend']);
});
test('avoid duplicate refresh requests while preserving original operation',async()=>{
 const f=await activeRefreshDesk(),task=f.run('refresh chart briefing trend');
 const r=await f.run('refresh chart briefing trend for silver and gold');
 assert.match(r.text,/already refreshing/);assert.equal(f.calls.length,2);f.release();assert.ok((await task).ok);
});
test('report unavailable count while next group is loading',async()=>{
 const f=await activeRefreshDesk(),task=f.run('refresh chart briefing');
 f.waiting.shift()(null);f.release();await nextTurn();
 const r=await f.run('show briefing progress');assert.match(r.text,/Unavailable so far: 1/);assert.doesNotMatch(r.text,/private answer/);
 f.release();await task;
});
test('do not send a second batch beyond the plan deadline',async()=>{
 const f=await activeRefreshDesk();await f.run('preview briefing refresh');const task=f.run('apply refresh plan');
 f.time+=120000;f.release();const r=await task;assert.match(r.text,/expired before the next batch/);assert.equal(f.calls.length,2);
 assert.equal((await f.run('apply refresh plan')).ok,false);
});
import {readFileSync} from 'node:fs';
import {runInNewContext} from 'node:vm';
function handoffPage(){
 const source=readFileSync(new URL('../assets/global-companion.js',import.meta.url),'utf8');
 const code=source.slice(source.indexOf(' let handoffGeneration='),source.indexOf(' // the planner could'));
 const f={time:1000,ready:true,calls:[],status:{},raw:JSON.stringify({at:1000,steps:[{do:'ind'}],said:['private text']})};
 const ctx={chartPage:true,disposed:false,identityReady:true,busy:false,carryKey:'account',status:f.status,input:f.input={value:''},Date:class extends Date{static now(){return f.time}},
 sessionStorage:{getItem:()=>f.raw,removeItem:()=>{if(!f.block)f.raw=null}},onDesk:()=>f.ready,
 setTimeout:fn=>{f.time+=100;f.wait?.();fn()},toggle(){},vault:null,clearRecovery(){},working(){},doSteps:(...args)=>f.calls.push(args)};
 f.run=runInNewContext(code+'\ncarryOn',ctx);return f;
}
test('expired handoff during chart loading and future timestamps cannot execute',async()=>{
 const f=handoffPage();f.time=120950;f.ready=false;f.wait=()=>f.ready=true;await f.run();assert.equal(f.calls.length,0);assert.equal(f.raw,null);
 const g=handoffPage();g.time=999;await g.run();assert.equal(g.calls.length,0);
});
test('slow charts retain handoff for explicit one-time resume without prior reply text',async()=>{
 const f=handoffPage();f.ready=false;await f.run();assert.match(f.status.textContent,/resume/);assert.equal(f.calls.length,0);
 f.ready=true;await f.run('resume');await f.run('resume');assert.equal(f.calls.length,1);assert.equal(f.calls[0].length,1);
});
test('review pending chart handoff without exposing data and cancel before execution',async()=>{
 const f=handoffPage();await f.run('review');assert.match(f.status.textContent,/120s left/);assert.doesNotMatch(f.status.textContent,/private/);
 await f.run('cancel');await f.run('resume');assert.equal(f.raw,null);assert.equal(f.calls.length,0);
});
test('do not execute an unconsumable or superseded handoff',async()=>{
 const f=handoffPage();f.block=true;await f.run();assert.equal(f.calls.length,0);
 const g=handoffPage();g.ready=false;g.wait=()=>{g.ready=true;g.raw='newer'};await g.run();assert.equal(g.calls.length,0);assert.equal(g.raw,'newer');
});
test('reject non-chart actions in carried work',async()=>{
 const f=handoffPage();f.raw=JSON.stringify({at:1000,steps:[{do:'go',to:'users'}]});await f.run();assert.equal(f.calls.length,0);
});
test('handoff review identifies removals and layout writes without exposing private names',async()=>{
 const f=handoffPage();f.raw=JSON.stringify({at:f.time,steps:[{do:'unind'},{do:'layout',save:true,name:'secret'}]});
 await f.run('review');assert.match(f.status.textContent,/remove indicators → save layout/);assert.doesNotMatch(f.status.textContent,/secret/);
});
test('failed cancellation does not claim that pending work was removed',async()=>{
 const f=handoffPage();f.block=true;await f.run('cancel');assert.match(f.status.textContent,/Could not confirm/);assert.ok(f.raw);
});
test('handoff stops at local midnight and reports actual remaining time',async()=>{
 const f=handoffPage();f.time=new Date(2026,11,31,23,59,55).getTime();f.raw=JSON.stringify({at:f.time,steps:[{do:'replay'}]});
 await f.run('review');assert.match(f.status.textContent,/5s left/);f.time+=5000;
 await f.run('resume');assert.equal(f.calls.length,0);assert.equal(f.raw,null);
});
test('typing during chart load pauses automatic continuation and keeps the draft',async()=>{
 const f=handoffPage();f.ready=false;f.wait=()=>{f.ready=true;f.input.value='new question'};
 await f.run();assert.equal(f.input.value,'new question');assert.equal(f.calls.length,0);assert.ok(f.raw);
 await f.run('resume');assert.equal(f.calls.length,1);
});
function departurePage(){
 const source=readFileSync(new URL('../assets/global-companion.js',import.meta.url),'utf8');
 const code=source.slice(source.indexOf(' let pendingDeparture='),source.indexOf(' async function doSteps('));
 const f={raw:'mine',allowed:true,timers:[],visits:[],button:null};
 const ctx={disposed:false,identityReady:true,busy:false,carryKey:'account',status:{},
 location:{href:'current',assign:t=>f.visits.push(t)},setTimeout:fn=>f.timers.push(fn),element:()=>({remove(){}}),
 feedback:{append:b=>f.button=b},sessionStorage:{getItem:()=>f.raw,removeItem:()=>{f.raw=null}},
 linkAllows:()=>f.allowed,petWorld:{canGo:()=>f.allowed}};
 f.ctx=ctx;f.queue=runInNewContext(code+'\nqueueDeparture',ctx);return f;
}
test('stay here cancels delayed navigation and clears only its own chart actions',()=>{
 const f=departurePage();f.queue('/pro','current','mine');f.button.onclick();f.timers[0]();
 assert.deepEqual(f.visits,[]);assert.equal(f.raw,null);
});
test('manual page change or a newer departure wins over an older timer',()=>{
 const f=departurePage();f.queue('/#journal','current');f.ctx.location.href='manual';f.timers[0]();
 assert.deepEqual(f.visits,[]);f.queue('/#profile','manual');f.queue('/#journal','manual');
 f.timers[1]();f.timers[2]();assert.deepEqual(f.visits,['/#journal']);
});
test('recheck account readiness and destination permission just before departure',()=>{
 for(const key of ['identityReady','allowed']){
  const f=departurePage();f.queue('/#users','current');if(key==='allowed')f.allowed=false;else f.ctx.identityReady=false;
  f.timers[0]();assert.deepEqual(f.visits,[]);
 }
});
test('a replaced handoff cannot redirect or erase newer page actions',()=>{
 const f=departurePage();f.queue('/pro','current','mine');f.raw='new';f.timers[0]();
 assert.equal(f.raw,'new');assert.deepEqual(f.visits,[]);
});

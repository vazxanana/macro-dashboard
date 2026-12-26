import {test} from 'node:test';
import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
const T=createRequire(import.meta.url)('../assets/pet-tasks.js');
async function brief(time=new Date(2026,11,26,12).getTime()){
 const f={time,calls:[],answer:a=>a.market==='xag'&&a.intent==='news'?null:'private answer',snap:'same'};
 const env={briefingProgress:(...args)=>f.progress?.(...args),now:()=>f.time,load:()=>({}),alerts:()=>[],onDesk:()=>true,snap:()=>f.snap,desk:()=>'OK',ask:a=>{f.calls.push(a);return f.answer(a)}};
 f.run=q=>T.run(T.plan(q),env);await f.run("prep gold and silver and EURUSD with tomorrow's news");f.calls=[];return f;
}
test('report age by individual request and time until expiry without echoing readings',async()=>{
 const f=await brief();f.time+=30000;await f.run('refresh chart briefing news for gold');f.time+=4000;
 const r=await f.run('show briefing age for gold');assert.match(r.text,/news — succeeded 4s ago/);assert.match(r.text,/trend — succeeded 34s ago/);
 assert.match(r.text,/566s/);assert.doesNotMatch(r.text,/private answer|Silver/);assert.equal(f.calls.length,1);
});
test('refresh only readings older than the specified threshold, keeping calendar context',async()=>{
 const f=await brief();f.time+=31000;await f.run('refresh chart briefing trend for gold');f.calls=[];
 await f.run('refresh briefing older than 30 seconds for gold');assert.deepEqual(f.calls.map(a=>[a.market,a.intent,a.period]),[['xau','news','tomorrow']]);
 f.time+=30000;await f.run('refresh briefing older than 30 seconds for gold');assert.equal(f.calls.length,1);
});
test('rebuild every reading for incomplete markets only',async()=>{
 const f=await brief();f.answer=()=> 'fresh';await f.run('refresh incomplete markets');
 assert.deepEqual(f.calls.map(a=>[a.market,a.intent]),[['xag','trend'],['xag','news']]);assert.match((await f.run('show briefing gaps')).text,/No missing/);
});
test('track consecutive failures and clear the warning on success',async()=>{
 const f=await brief();await f.run('retry missing briefing');assert.match((await f.run('show repeated briefing failures')).text,/Silver • news — 2 consecutive/);
 f.answer=()=> 'fresh';await f.run('retry missing briefing');assert.match((await f.run('show repeated briefing failures')).text,/No repeated/);
});
test('invalid thresholds, missing markets, changed charts and expiration block reads',async()=>{
 const f=await brief();for(const q of ['refresh briefing older than 600 seconds','refresh briefing older than 1 second for silver and bitcoin'])assert.equal((await f.run(q)).ok,false);
 f.snap='changed';assert.equal((await f.run('refresh incomplete markets')).ok,false);assert.deepEqual(f.calls,[]);
 const g=await brief();g.time+=600000;assert.equal((await g.run('show briefing age')).ok,false);
});
test('show successful proportions by market with missing readings named',async()=>{
 const f=await brief(),r=await f.run('show briefing coverage for silver and gold');
 assert.match(r.text,/Gold • 2\/2 available/);assert.match(r.text,/Silver • 1\/2 available • missing news/);
 assert.doesNotMatch(r.text,/private answer|EURUSD/);assert.deepEqual(f.calls,[]);
});
test('report only availability changes from the latest completed refresh',async()=>{
 const f=await brief();f.answer=a=>a.market==='xau'?null:'fresh';
 await f.run('refresh chart briefing news');const r=await f.run('show briefing changes');
 assert.match(r.text,/Silver • news — recovered/);assert.match(r.text,/Gold • news — became unavailable/);
 await f.run('refresh chart briefing news');assert.match((await f.run('show briefing changes')).text,/No availability changes/);
});
test('retain time of previous successful request across failures without storing answers',async()=>{
 const f=await brief();f.time+=90000;f.answer=()=>null;await f.run('refresh chart briefing news');
 const r=await f.run('show last briefing success');assert.match(r.text,/Gold • news — 90s since last success/);
 assert.match(r.text,/Silver • news — no successful request/);assert.doesNotMatch(r.text,/private answer/);
});
test('report the actual midnight cutoff for late briefings',async()=>{
 const f=await brief(new Date(2026,11,26,23,59,40).getTime());assert.match((await f.run('show briefing age')).text,/expires in 20s/);
 f.time+=20000;assert.equal((await f.run('refresh chart briefing')).ok,false);assert.deepEqual(f.calls,[]);
});
test('reject a clock rollback after a selective refresh',async()=>{
 const f=await brief();f.time+=50000;await f.run('refresh chart briefing news for gold');f.time-=10000;
 assert.equal((await f.run('show briefing age')).ok,false);assert.equal((await f.run('refresh chart briefing')).ok,false);assert.equal(f.calls.length,1);
});
test('inspect an in-flight refresh without repeating or exposing readings',async()=>{
 const f=await brief();let release;const wait=new Promise(resolve=>{release=resolve});f.answer=()=>wait;
 const running=f.run('refresh chart briefing');const r=await f.run('show briefing progress');
 assert.match(r.text,/0 of 6 readings checked.*Gold trend, Gold news/);assert.equal(f.calls.length,2);release('fresh');await running;
 assert.equal((await f.run('show briefing progress')).ok,false);
});
test('cancel an active refresh before the next pair and retain previous statuses',async()=>{
 const f=await brief();let release;const wait=new Promise(resolve=>{release=resolve});f.answer=()=>wait;
 const running=f.run('refresh chart briefing');assert.ok((await f.run('cancel briefing refresh')).ok);
 const r=await running;release('stale');assert.match(r.text,/cancelled/);assert.doesNotMatch(r.text,/stale/);assert.equal(f.calls.length,2);
 assert.match((await f.run('show briefing gaps')).text,/Silver • news/);
});
test('a delayed preparation cannot replace a newer comparison or issue later reads',async()=>{
 const f=await brief();let release,started;const wait=new Promise(resolve=>{release=resolve}),ready=new Promise(resolve=>{started=resolve});
 f.answer=()=>{started();return wait};const old=f.run('prep gold and silver');await ready;
 f.answer=()=> 'fresh';await f.run('prep EURUSD and GBPUSD');release('old answer');const r=await old;
 assert.equal(r.ok,false);assert.doesNotMatch(r.text,/old answer/);assert.equal(f.calls.length,6);
 assert.doesNotMatch((await f.run('inspect chart briefing')).text,/Gold|Silver/);
});
test('discard an initial calendar briefing crossing midnight before starting another pair',async()=>{
 const f=await brief(new Date(2026,11,26,23,59,50).getTime());f.answer=()=>{f.time+=10000;return 'yesterday'};
 const r=await f.run('prep gold and silver');assert.equal(r.ok,false);assert.doesNotMatch(r.text,/yesterday/);assert.equal(f.calls.length,2);
 assert.equal((await f.run('inspect chart briefing')).ok,false);
});
test('the page progress callback can stop a refresh before slow readings return',async()=>{
 const f=await brief(),seen=[];let cancel,release;const wait=new Promise(resolve=>{release=resolve});
 f.progress=(done,total,stop)=>{seen.push([done,total]);cancel=stop};f.answer=()=>wait;
 const task=f.run('refresh chart briefing');assert.deepEqual(seen,[[0,6]]);cancel();
 assert.match((await task).text,/cancelled/);release('late');assert.equal(f.calls.length,2);
});
test('add only absent readings without changing charts or refetching existing requests',async()=>{
 const f=await brief();await f.run('add price and trend to chart briefing for gold and silver');
 assert.deepEqual(f.calls.map(a=>[a.market,a.intent]),[['xau','price'],['xag','price']]);
 await f.run('add price to chart briefing for gold');assert.equal(f.calls.length,2);
 assert.match((await f.run('show briefing coverage')).text,/Gold • 3\/3/);
});
test('switch the calendar for one market while keeping other choices and retrying the new period',async()=>{
 const f=await brief();await f.run('switch briefing news to this week for silver');await f.run('retry missing briefing');
 assert.deepEqual(f.calls.map(a=>a.period),['week','week']);assert.match((await f.run('inspect chart briefing news')).text,/Gold • news \(tomorrow\)/);
});
test('align reading types across a selected group while preserving shared news periods',async()=>{
 const f=await brief();await f.run('forget chart briefing news for gold');await f.run('add levels to chart briefing for gold');f.calls=[];
 await f.run('match briefing readings for gold and silver');
 assert.deepEqual(f.calls.map(a=>[a.market,a.intent,a.period]),[['xau','news','tomorrow'],['xag','levels',undefined]]);
 assert.match((await f.run('show briefing coverage')).text,/Silver • 2\/3/);
});
test('refresh a custom ordered set atomically after verifying coverage',async()=>{
 const f=await brief();assert.equal((await f.run('refresh chart briefing readings news and levels for gold')).ok,false);assert.deepEqual(f.calls,[]);
 await f.run('refresh chart briefing readings news and trend for gold');
 assert.deepEqual(f.calls.map(a=>a.intent),['news','trend']);
});
test('cancelling a scope change preserves original readings and calendar',async()=>{
 const f=await brief();let cancel,release;const wait=new Promise(resolve=>{release=resolve});f.progress=(d,t,stop)=>{cancel=stop};f.answer=()=>wait;
 const task=f.run('switch briefing news to today');cancel();await task;release('late');
 assert.doesNotMatch((await f.run('inspect chart briefing')).text,/\(today\)/);
});
test('undo and redo a calendar switch and added reading without rolling back other completed refreshes',async()=>{
 const f=await brief();await f.run('switch briefing news to today for gold');await f.run('add levels to chart briefing for gold');
 f.answer=()=> 'fresh';await f.run('retry missing briefing');f.calls=[];
 assert.doesNotMatch((await f.run('undo briefing edit')).text,/levels/);
 assert.match((await f.run('undo briefing edit')).text,/Gold • news \(tomorrow\)/);
 assert.match((await f.run('show briefing gaps')).text,/No missing/);
 assert.match((await f.run('redo briefing edit')).text,/Gold • news \(today\)/);
 assert.match((await f.run('redo briefing edit')).text,/Gold • levels/);assert.deepEqual(f.calls,[]);
});
test('forgetting a shortcut prevents recovering it from either edit stack',async()=>{
 const f=await brief();await f.run('add levels to chart briefing for gold');await f.run('add price to chart briefing for gold');
 await f.run('undo briefing edit');await f.run('forget chart briefing for silver');
 for(const command of ['undo briefing edit','redo briefing edit'])assert.equal((await f.run(command)).ok,false);
});
test('identify absent readings, mismatched calendars and failed requests separately',async()=>{
 const f=await brief();await f.run('switch briefing news to today for gold');await f.run('add price to chart briefing for gold');
 f.calls=[];const r=await f.run('check briefing alignment for gold and silver');
 assert.match(r.text,/different news periods/);assert.match(r.text,/unavailable for Silver/);assert.match(r.text,/price • not requested for Silver/);
 assert.match(r.text,/trend • available across all/);assert.deepEqual(f.calls,[]);
});
test('refresh the common set only, using compatible calendars and requested market order',async()=>{
 const f=await brief();await f.run('switch briefing news to today for gold');await f.run('add price to chart briefing for gold');f.calls=[];
 await f.run('refresh shared readings for silver and gold');assert.deepEqual(f.calls.map(a=>[a.market,a.intent]),[['xag','trend'],['xau','trend']]);
});
test('read only the requested items on each market and keep distinct calendar periods',async()=>{
 const f=await brief();await f.run("prep gold and silver reading price for silver, tomorrow's news for gold and this week's news for silver");
 assert.deepEqual(f.calls.map(a=>[a.market,a.intent,a.period]),[['xag','price',undefined],['xau','news','tomorrow'],['xag','news','week']]);
});
test('combine a common reading with a targeted one, even when panels repeat markets',async()=>{
 const f=await brief();await f.run('prep gold and silver each on 15m and 1h reading levels for all and trend for silver');
 assert.deepEqual(f.calls.map(a=>[a.market,a.intent]),[['xau','levels'],['xag','levels'],['xag','trend']]);
});
test('prioritize readings from one market without changing panel order',async()=>{
 const f=await brief(),q='prep gold and silver and EURUSD prioritize silver';
 assert.deepEqual(T.plan(q)[0].list.map(x=>x.k),['xau','xag','eurusd']);await f.run(q);
 assert.deepEqual(f.calls.map(a=>a.market),['xag','xag','xau','xau','eurusd','eurusd']);
});
test('group readings by topic in their requested order for cross-market review',async()=>{
 const f=await brief();await f.run('prep silver and gold reading price and trend group by reading');
 assert.deepEqual(f.calls.map(a=>[a.intent,a.market]),[['price','xag'],['price','xau'],['trend','xag'],['trend','xau']]);
});
test('invalid targeted requests fail before opening charts',async()=>{
 const f=await brief();for(const tail of ['reading price for all and price for gold','reading news for bitcoin','prioritize bitcoin',"reading news for gold and tomorrow's news for gold"]){
  const q='prep gold and silver '+tail;assert.equal(T.plan(q)[0].do,'prepIssue');assert.equal((await f.run(q)).ok,false);
 }
 assert.deepEqual(f.calls,[]);
});
test('grouped cross-market reads start in pairs and preserve display order',async()=>{
 const f=await brief();let active=0,peak=0;
 f.answer=async a=>{active++;peak=Math.max(active,peak);await new Promise(resolve=>setImmediate(resolve));active--;return a.market};
 const r=await f.run('prep silver and gold reading price and trend group by reading');
 assert.equal(peak,2);assert.match(r.text,/Silver • price[\s\S]*Gold • price/);
});
function preview(){
 const calls=[],f={time:new Date(2026,11,26,12).getTime(),snap:'desk',calls};
 const env={now:()=>f.time,load:()=>({}),alerts:()=>[],onDesk:()=>true,snap:()=>f.snap,desk:s=>{calls.push(s);return 'OK'},chart:(market,frame)=>{calls.push({market,frame});return 'OK'},ask:a=>{calls.push(a);return 'fresh'}};
 f.run=q=>T.run(Array.isArray(q)?q:T.plan(q),env);return f;
}
test('preview charts and briefings without acting, then apply once',async()=>{
 const f=preview(),r=await f.run("preview prep gold and silver with tomorrow's news");
 assert.match(r.text,/Compare Gold/);assert.match(r.text,/4\. Silver • news \(tomorrow\)/);assert.deepEqual(f.calls,[]);
 await f.run('apply prep');assert.equal(f.calls.length,5);assert.equal((await f.run('apply prep')).ok,false);
});
test('remove a numbered reading and keep all charts and remaining readings',async()=>{
 const f=preview();await f.run('preview prep gold and silver');await f.run('remove prep reading 2');
 assert.equal((await f.run('remove prep reading 9')).ok,false);await f.run('apply prep');
 assert.deepEqual(f.calls.slice(1).map(a=>a.intent),['trend','trend','news']);assert.equal(f.calls[0].list.length,2);
});
test('revise the news period before any fetch without renewing the original deadline',async()=>{
 const f=preview();await f.run('preview prep gold and silver');f.time+=90000;
 assert.match((await f.run('set prep news to this week')).text,/30 seconds/);await f.run('apply prep');
 assert.deepEqual(f.calls.filter(a=>a.intent==='news').map(a=>a.period),['week','week']);
});
test('transfer only the chart actions into the existing editor and skip all readings',async()=>{
 const f=preview();await f.run('preview prep gold 1h with RSI');await f.run('edit prep charts');
 await f.run('review chart setup');assert.deepEqual(f.calls,[]);
 await f.run('apply chart setup');assert.deepEqual(f.calls.map(a=>a.do||a.market),['xau','ind','mark']);
 assert.equal((await f.run('apply prep')).ok,false);
});
test('reject cancelled, stale, replaced and expired preparations without chart changes',async()=>{
 for(const change of [f=>f.run('cancel prep'),f=>f.snap='changed',f=>f.run('preview prep unknown'),f=>f.time+=120000]){
  const f=preview();await f.run('preview prep silver');await change(f);assert.equal((await f.run('apply prep')).ok,false);assert.deepEqual(f.calls,[]);
 }
});
test('retarget all panels and associated readings for one market without changing calendar periods',async()=>{
 const f=preview();await f.run("preview prep gold and silver each on 15m and 1h with tomorrow's news");
 const r=await f.run('replace prep market silver with EURUSD');assert.ok(r.ok,r.text);assert.deepEqual(f.calls,[]);
 await f.run('apply prep');assert.deepEqual(f.calls[0].list.map(x=>x.k),['xau','xau','eurusd','eurusd']);
 assert.equal(f.calls.at(-1).market,'eurusd');assert.equal(f.calls.at(-1).period,'tomorrow');
});
test('adjust a single preparation interval and reject duplicate panels or unknown targets',async()=>{
 const f=preview();await f.run('preview prep gold and silver each on 15m and 1h');
 for(const q of ['set prep panel 2 to 15m','set prep panel 5 to 4h','replace prep market silver with gold'])assert.equal((await f.run(q)).ok,false);
 await f.run('set prep panel 2 to 4h');await f.run('apply prep');assert.deepEqual(f.calls[0].list.map(x=>x.tf),['15m','4h','15m','1h']);
});
test('add a reading only for missing markets and inherit the pending news period',async()=>{
 const f=preview();await f.run("preview prep gold and silver reading tomorrow's news for gold");await f.run('add prep reading news for all');
 await f.run('add prep reading price for silver');await f.run('apply prep');
 assert.deepEqual(f.calls.slice(1).map(x=>[x.market,x.intent,x.period]),[['xau','news','tomorrow'],['xag','news','tomorrow'],['xag','price',undefined]]);
});
test('undo a combined chart and reading edit and redo it without extending the deadline',async()=>{
 const f=preview();await f.run('preview prep silver 4h');await f.run('replace prep market silver with gold');f.time+=90000;
 const undo=await f.run('undo prep edit');assert.match(undo.text,/Silver • news/);assert.doesNotMatch(undo.text,/Gold/);
 const redo=await f.run('redo prep edit');assert.match(redo.text,/Gold • news/);assert.match(redo.text,/30 seconds/);
 await f.run('undo prep edit');await f.run('remove prep reading 1');assert.equal((await f.run('redo prep edit')).ok,false);
 f.time+=30000;assert.equal((await f.run('apply prep')).ok,false);assert.deepEqual(f.calls,[]);
});
test('add comparison panels without scheduling unsolicited reads or losing single chart overlays',async()=>{
 const f=preview();await f.run('preview prep gold 15m with RSI');
 assert.equal((await f.run('add prep panel silver 4h')).ok,false);
 await f.run('preview prep gold 15m without marks');await f.run('add prep panel silver 4h');
 assert.equal((await f.run('add prep panel silver 4h')).ok,false);assert.deepEqual(f.calls,[]);
 await f.run('apply prep');assert.deepEqual(f.calls[0].list,[{k:'xau',tf:'15m'},{k:'xag',tf:'4h'}]);
 assert.deepEqual(f.calls.slice(1).map(x=>x.market),['xau','xau']);
});
test('drop a market’s readings only when its final panel leaves the preparation',async()=>{
 const f=preview();await f.run('preview prep gold and silver each on 15m and 1h');
 assert.match((await f.run('drop prep panel 1')).text,/Gold • trend/);
 assert.doesNotMatch((await f.run('drop prep panel 1')).text,/Gold/);
 await f.run('drop prep panel 2');assert.equal((await f.run('drop prep panel 1')).ok,false);
 await f.run('apply prep');assert.deepEqual(f.calls[0],{market:'xag',frame:'15m'});assert.equal(f.calls.length,3);
});
test('reorder preparation panels independently of the briefing sequence',async()=>{
 const f=preview();await f.run('preview prep gold and silver and EURUSD');
 assert.equal((await f.run('order prep panels 3, 1 and 1')).ok,false);
 await f.run('order prep panels 3, 1 and 2');await f.run('apply prep');
 assert.deepEqual(f.calls[0].list.map(p=>p.k),['eurusd','xau','xag']);assert.equal(f.calls[1].market,'xau');
});
test('align readings with first panel occurrence while preserving each market’s custom order',async()=>{
 const f=preview();await f.run('preview prep gold and silver reading price for all and levels for all');
 await f.run('order prep panels 2 and 1');await f.run('align prep readings to panels');await f.run('apply prep');
 assert.deepEqual(f.calls.slice(1).map(x=>[x.market,x.intent]),[['xag','price'],['xag','levels'],['xau','price'],['xau','levels']]);
});
test('insert or replace a study set in a single-chart prep without losing the mark or readings',async()=>{
 const f=preview();await f.run('preview prep gold 1h reading price');await f.run('set prep studies to RSI 14');
 await f.run('set prep studies to EMA 20/50');assert.deepEqual(f.calls,[]);await f.run('apply prep');
 assert.deepEqual(f.calls.map(x=>x.do||x.intent||x.market),['xau','ind','mark','price']);assert.deepEqual(f.calls[1].list.map(x=>x.n),[20,50]);
});
test('edit periods for one family inside a preparation while preserving unrelated studies',async()=>{
 const f=preview();await f.run('preview prep silver 4h with EMA 20/50 and RSI 14');
 assert.ok((await f.run('edit prep studies: shift periods for EMA by 5')).ok);
 assert.equal((await f.run('edit prep studies: change study RSI to 0')).ok,false);
 await f.run('apply prep');assert.deepEqual(f.calls[1].list.map(x=>x.n).sort((a,b)=>a-b),[14,25,55]);
});
test('change historical marks independently of studies and news',async()=>{
 const f=preview();await f.run("preview prep silver with RSI with tomorrow's news");await f.run('set prep marks to weekly');await f.run('clear prep studies');
 await f.run('apply prep');assert.equal(f.calls[1].what,'week');assert.equal(f.calls.at(-1).period,'tomorrow');
});
test('clear pending overlays before expanding to multiple panels without issuing removal commands',async()=>{
 const f=preview();await f.run('preview prep gold 15m with RSI');await f.run('clear prep overlays');await f.run('add prep panel silver 4h');
 assert.equal((await f.run('set prep marks to daily')).ok,false);await f.run('apply prep');
 assert.deepEqual(f.calls.map(x=>x.do||x.intent),['charts','trend','news']);
});
test('reject an invalid indicator period before showing an actionable preparation',async()=>{
 const f=preview();assert.equal((await f.run('preview prep gold with RSI 0')).ok,false);
 assert.equal((await f.run('apply prep')).ok,false);assert.deepEqual(f.calls,[]);
});
test('compare chart, study and news edits before applying without contacting data sources',async()=>{
 const f=preview();await f.run('preview prep gold 1h with RSI');await f.run('set prep studies to EMA 20');await f.run('set prep news to tomorrow');
 const r=await f.run('compare prep edits');assert.match(r.text,/Add RSI → Add EMA 20/);assert.match(r.text,/news \(today\) → Gold • news \(tomorrow\)/);
 assert.doesNotMatch(r.text,/trend/);assert.deepEqual(f.calls,[]);
});
test('reset to original beyond the edit stack and allow undo of the reset itself',async()=>{
 const f=preview();await f.run('preview prep gold 15m');for(let i=0;i<12;i++)await f.run('set prep studies to EMA '+(20+i));
 await f.run('reset prep');assert.match((await f.run('compare prep edits')).text,/No changes/);
 assert.match((await f.run('undo prep edit')).text,/EMA 31/);assert.deepEqual(f.calls,[]);
});
test('diagnose mixed calendars and omissions before a chart switch',async()=>{
 const f=preview();await f.run("preview prep gold and silver reading news for gold, tomorrow's news for silver and price for silver");
 const r=await f.run('check prep');assert.match(r.text,/Different news periods/);assert.match(r.text,/Gold • not requested: price/);
 assert.equal((await f.run('match prep readings')).ok,false);assert.deepEqual(f.calls,[]);
});
test('fill missing readings as one undoable edit with calendar periods preserved',async()=>{
 const f=preview();await f.run("preview prep gold and silver reading tomorrow's news for silver and price for gold");
 assert.ok((await f.run('match prep readings')).ok);assert.match((await f.run('check prep')).text,/matching reading types/);
 await f.run('undo prep edit');assert.match((await f.run('check prep')).text,/not requested/);await f.run('redo prep edit');await f.run('apply prep');
 assert.deepEqual(f.calls.slice(-2).map(x=>[x.market,x.intent,x.period]),[['xau','news','tomorrow'],['xag','price',undefined]]);
});
test('reject an expanded briefing above the action limit without partial edits',async()=>{
 const f=preview();await f.run('preview prep gold, silver, EURUSD and GBPUSD reading price for gold, news for gold, levels for gold and trend for gold');
 assert.match((await f.run('check prep')).text,/exceed 16/);assert.equal((await f.run('match prep readings')).ok,false);
 assert.match((await f.run('compare prep edits')).text,/No changes/);assert.deepEqual(f.calls,[]);
});
test('fetch requested readings only and preserve the current screen',async()=>{
 const f=preview();await f.run('preview prep gold with RSI');await f.run('fetch prep readings');
 assert.deepEqual(f.calls.map(x=>x.intent),['trend','news']);assert.match((await f.run('inspect chart briefing')).text,/Gold/);
 assert.equal((await f.run('apply prep')).ok,false);
});
test('apply charts first then change the pending calendar without reapplying overlays',async()=>{
 const f=preview();await f.run('preview prep gold with RSI');await f.run('apply prep charts first');
 assert.deepEqual(f.calls.map(x=>x.do||x.market),['xau','ind','mark']);assert.equal((await f.run('replace prep market gold with silver')).ok,false);
 assert.match((await f.run('set prep news to tomorrow')).text,/already applied/);await f.run('apply prep');
 assert.equal(f.calls.length,5);assert.equal(f.calls.at(-1).period,'tomorrow');
});
test('fetch readings in selected market groups and leave only the others pending',async()=>{
 const f=preview();await f.run('preview prep gold and silver and EURUSD');await f.run('apply prep charts first');
 assert.equal((await f.run('fetch prep readings for silver and bitcoin')).ok,false);assert.equal(f.calls.length,1);
 await f.run('fetch prep readings for EURUSD and silver');assert.deepEqual(f.calls.slice(1).map(x=>x.market),['eurusd','eurusd','xag','xag']);
 await f.run('fetch prep readings');assert.deepEqual(f.calls.slice(-2).map(x=>x.market),['xau','xau']);assert.equal(f.calls.length,7);
});
test('deferred readings expire if the chart changes',async()=>{
 const f=preview();await f.run('preview prep gold');await f.run('apply prep charts first');f.snap='other';
 assert.equal((await f.run('fetch prep readings')).ok,false);assert.equal(f.calls.length,2);
});
test('pick numbered pending readings in arbitrary order and renumber only those left',async()=>{
 const f=preview();await f.run('preview prep gold and silver');
 for(const q of ['fetch prep readings 1 and 1','fetch prep readings 2 and 5'])assert.equal((await f.run(q)).ok,false);
 assert.deepEqual(f.calls,[]);await f.run('fetch prep readings 4 and 1');
 assert.deepEqual(f.calls.map(x=>[x.market,x.intent]),[['xag','news'],['xau','trend']]);
 assert.match((await f.run('review prep')).text,/1\. Gold • news[\s\S]*2\. Silver • trend/);
});
test('fetch a topic across all markets while leaving other categories pending',async()=>{
 const f=preview();await f.run("preview prep gold and silver with tomorrow's news");await f.run('fetch prep news only');
 assert.deepEqual(f.calls.map(a=>a.period),['tomorrow','tomorrow']);await f.run('fetch prep readings');
 assert.deepEqual(f.calls.slice(2).map(a=>a.intent),['trend','trend']);
});
test('retain earlier briefing groups and retry an earlier failure after a later group succeeds',async()=>{
 const calls=[],env={now:Date.now,load:()=>({}),alerts:()=>[],onDesk:()=>true,snap:()=> 'desk',desk:()=> 'OK',ask:a=>{calls.push(a);return calls.length===1?null:'fresh'}};
 const run=q=>T.run(T.plan(q),env);await run('preview prep gold and silver');await run('fetch prep readings for gold');await run('fetch prep readings for silver');
 assert.match((await run('show briefing gaps')).text,/Gold • trend/);await run('retry missing briefing');assert.equal(calls.length,5);assert.equal(calls.at(-1).market,'xau');
});
test('track completed and deferred requests together and never restore forgotten shortcuts',async()=>{
 const f=preview();await f.run('preview prep gold and silver');await f.run('apply prep charts first');await f.run('fetch prep readings for gold');
 assert.match((await f.run('show prep progress')).text,/Charts applied • 2 available • 0 missing • 2 pending/);
 await f.run('forget chart briefing');await f.run('fetch prep readings');assert.doesNotMatch((await f.run('inspect chart briefing')).text,/Gold/);
});
test('matching after partial fetch recognizes completed work and fills gaps across the whole preparation',async()=>{
 const f=preview();await f.run("preview prep gold and silver reading tomorrow's news for gold and price for silver");
 await f.run('fetch prep news only');await f.run('match prep readings');await f.run('fetch prep readings');
 assert.deepEqual(f.calls.map(x=>[x.market,x.intent,x.period]),[['xau','news','tomorrow'],['xag','price',undefined],['xau','price',undefined],['xag','news','tomorrow']]);
});
test('adding a common reading uses a previously fetched calendar without reissuing requests',async()=>{
 const f=preview();await f.run("preview prep gold and silver reading tomorrow's news for gold and levels for silver");
 await f.run('fetch prep news only');await f.run('add prep reading news for all');await f.run('fetch prep readings');
 assert.deepEqual(f.calls.filter(a=>a.intent==='news').map(a=>[a.market,a.period]),[['xau','tomorrow'],['xag','tomorrow']]);
});
test('finish after removing the final deferred reading without reapplying the chart',async()=>{
 const f=preview();await f.run('preview prep gold reading price');await f.run('apply prep charts first');await f.run('remove prep reading 1');
 const done=await f.run('apply prep');assert.ok(done.ok);assert.match(done.text,/complete/);assert.equal(f.calls.length,2);
 assert.equal((await f.run('review prep')).ok,false);
});
test('again cannot reissue expired deferred readings on a changed chart',async()=>{
 const f=preview();await f.run('preview prep gold');await f.run('fetch prep readings');f.snap='other';f.time+=610000;
 await f.run('again');assert.equal(f.calls.length,2);
});
function personalPrep(){
 const f=preview(),data=new Map(),store=()=>({getItem:k=>data.get(k),setItem:(k,v)=>data.set(k,v),removeItem:k=>data.delete(k)});
 const b=T.brain('local',store,store,()=>f.time);f.ask=q=>b.respond(q);f.ask('learn my habits');
 for(let i=0;i<2;i++){b.observe(T.plan('compare gold 15m and silver 1h'));f.time+=86400000}
 f.ask('add goal private example');f.ask('link chart for goal 1 to gold 15m');return f;
}
test('prepare linked goals with editable readings and no goal text in chart commands',async()=>{
 const f=personalPrep();const p=f.ask('preview prep for goal 1 reading price');assert.doesNotMatch(JSON.stringify(p),/private example/);
 const r=await f.run(p.steps);assert.ok(r.ok,r.text);await f.run('set prep studies to RSI');await f.run('apply prep');
 assert.deepEqual(f.calls.map(a=>a.do||a.intent||a.market),['xau','ind','mark','price']);
 f.ask('unlink chart for goal 1');assert.equal((await f.run('refresh chart briefing')).ok,false);
});
test('prepare displayed chart picks with interval overrides and source-bound staged reads',async()=>{
 const f=personalPrep();f.ask('show my frequent charts');await f.run(f.ask('preview prep chart picks 2 and 1 on 4h reading news').steps);
 await f.run('apply prep charts first');assert.deepEqual(f.calls[0].list.map(p=>p.tf),['4h','4h']);f.ask('forget habits');
 assert.equal((await f.run('fetch prep readings')).ok,false);assert.equal(f.calls.length,1);
});
test('move a resolved draft into an editable prep and retain history checks through chart editing',async()=>{
 const f=personalPrep();f.ask('draft charts for silver and gold 1h');assert.equal(f.ask('preview prep pending charts').steps,undefined);
 f.ask('fill missing intervals with 15m');await f.run(f.ask('preview prep pending charts reading levels').steps);
 assert.match((await f.run('review prep')).text,/Silver • levels/);await f.run('edit prep charts');f.ask('exclude gold from chart learning');
 assert.equal((await f.run('apply chart setup')).ok,false);assert.deepEqual(f.calls,[]);
});
test('copied goal prep or an unlinked goal cannot execute stale actions',async()=>{
 const f=personalPrep(),p=f.ask('preview prep for goal 1');
 assert.equal((await f.run(structuredClone(p.steps))).ok,false);await f.run(p.steps);f.ask('unlink chart for goal 1');
 assert.equal((await f.run('apply prep')).ok,false);assert.deepEqual(f.calls,[]);
});
function datedPrep(){
 const f=preview(),data=new Map(),store=()=>({getItem:k=>data.get(k),setItem:(k,v)=>data.set(k,v),removeItem:k=>data.delete(k)});
 const b=T.brain('local',store,store,()=>f.time);f.ask=q=>b.respond(q);f.ask('learn my habits');
 for(const other of ['silver 1h','EURUSD 4h']){
  b.observe(T.plan('compare gold 15m and '+other));f.ask('log mistake confidential label');f.time+=86400000;
 }
 return f;
}
test('prepare selected chart records in order and reject duplicate panels from different dates',async()=>{
 const f=datedPrep();assert.equal(f.ask('preview prep for chart records 1 and 3').steps,undefined);
 await f.run(f.ask('preview prep for chart records 4 and 2 reading price').steps);await f.run('apply prep');
 assert.deepEqual(f.calls[0].list.map(p=>p.k),['eurusd','xag']);assert.deepEqual(f.calls.slice(1).map(a=>a.intent),['price','price']);
});
test('prepare a mistake date without labels and stop on removal after editing',async()=>{
 const f=datedPrep(),p=f.ask('preview prep for mistake 1');assert.doesNotMatch(JSON.stringify(p),/confidential/);
 assert.match((await f.run(p.steps)).text,/Silver/);await f.run('set prep news to tomorrow');f.ask('remove mistake 1');
 assert.equal((await f.run('apply prep')).ok,false);assert.deepEqual(f.calls,[]);
});
test('prepare only charts recurring on separate days for the same label',async()=>{
 const f=datedPrep();const r=await f.run(f.ask('preview prep for recurring charts for mistake 2 reading levels').steps);
 assert.match(r.text,/Gold/);assert.doesNotMatch(r.text,/Silver|confidential/);await f.run('apply prep');assert.equal(f.calls.at(-1).intent,'levels');
});
test('compare recorded panels across dates, blocking empty days and excluding hidden markets',()=>{
 const f=datedPrep(),q='compare chart history from 2026-12-26 to yesterday';const r=f.ask(q);
 assert.ok(r.private);assert.match(r.text,/added • .*4h[\s\S]+dropped • Silver 1h[\s\S]+shared • Gold 15m/);
 f.ask('exclude silver from chart learning');assert.doesNotMatch(f.ask(q).text,/Silver/);
 assert.match(f.ask('compare chart history from yesterday to today').text,/Both dates/);
});
test('transfer changed panels only to a new preparation',async()=>{
 const f=datedPrep();await f.run(f.ask('preview prep for added charts from 2026-12-26 to yesterday').steps);
 await f.run('apply prep');assert.deepEqual(f.calls[0],{market:'eurusd',frame:'4h'});
});
function learningPage(){
 const f=preview(),data=new Map(),store=()=>({getItem:k=>data.get(k),setItem:(k,v)=>data.set(k,v),removeItem:k=>data.delete(k)});
 const b=T.brain('local',store,store,()=>f.time);f.ask=q=>b.respond(q);f.ask('learn my habits');
 f.command=async q=>{const steps=f.ask(q)?.steps||T.plan(q),result=await f.run(steps);b.observe(steps,result);return result};
 return f;
}
test('learn final edited preparation charts only after successful application',async()=>{
 const f=learningPage();await f.command('preview prep gold and silver');await f.command('replace prep market silver with EURUSD');
 assert.match(f.ask('show chart history').text,/None/);await f.command('apply prep');
 const r=f.ask('show chart history');assert.match(r.text,/Gold/);assert.doesNotMatch(r.text,/Silver/);assert.equal(r.text.split('\n').length,2);
});
test('learn only actually applied stages and respect opt-out and exclusions',async()=>{
 const f=learningPage();f.ask('exclude silver from chart learning');await f.command('preview prep gold and silver');
 await f.command('apply prep charts first');assert.match(f.ask('show chart history').text,/Gold/);assert.doesNotMatch(f.ask('show chart history').text,/Silver/);
 await f.command('fetch prep readings');f.ask('pause learning');await f.command('preview prep EURUSD');await f.command('apply prep');
 assert.equal(f.ask('show chart history').text.split('\n').length,1);
});
test('chart editor learns only the applied panel and exposes no indicator settings through follow-up metadata',async()=>{
 const f=learningPage();await f.command('preview chart setup: open gold 1h then add RSI 14');const r=await f.command('apply next chart step');
 assert.deepEqual(T.appliedCharts(r),[{do:'chart',market:'xau',frame:'1h'}]);assert.match(f.ask('show chart history').text,/Gold 1h/);
 assert.deepEqual(T.appliedCharts(structuredClone(r)),[]);await f.command('cancel chart setup');
});
test('focus metadata and learning exclude historical previews, stale plans and read-only requests',async()=>{
 const f=learningPage();await f.command('preview prep gold 1h');await f.command('apply prep');f.time+=86400000;
 await f.command('preview prep for chart record 1');assert.deepEqual(T.appliedCharts(await f.command('apply prep')),[]);
 await f.command('preview prep EURUSD');assert.deepEqual(T.appliedCharts(await f.command('fetch prep readings')),[]);
 await f.command('preview prep silver');f.snap='other';assert.deepEqual(T.appliedCharts(await f.command('apply prep')),[]);
 assert.equal(f.ask('show chart history').text.split('\n').length,1);
});
test('list comparison panel numbers after a multi-market preparation without repeating its readings',async()=>{
 const f=preview();await f.run('prep gold and silver each on 15m and 1h');f.calls.length=0;
 const r=await f.run('show comparison panels');assert.match(r.text,/1\. Gold 15m[\s\S]*4\. Silver 1h/);assert.deepEqual(f.calls,[]);
 f.snap='changed';assert.equal((await f.run('show comparison panels')).ok,false);
});
test('isolate and reorder selected comparison panels with queued studies',async()=>{
 const f=preview();await f.run('compare gold and silver each on 15m and 1h');f.calls.length=0;
 await f.run('preview comparison panels 4 and 1 with EMA 20/50');assert.deepEqual(f.calls,[]);
 await f.run('apply chart setup');assert.deepEqual(f.calls[0].list.map(x=>[x.k,x.tf]),[['xag','1h'],['xau','15m']]);
 assert.deepEqual(f.calls[1].list.map(x=>x.n),[20,50]);
});
test('prepare a selected panel without retyping the market or interval',async()=>{
 const f=preview();await f.run('compare gold 15m and silver 4h');f.calls.length=0;
 assert.ok((await f.run('preview prep for panel 2')).ok);await f.run('apply prep');assert.deepEqual(f.calls[0],{market:'xag',frame:'4h'});
 assert.deepEqual(f.calls.slice(-2).map(x=>x.market),['xag','xag']);
});
test('read once per market in panel order without changing the active comparison',async()=>{
 const f=preview();await f.run('compare gold and silver each on 15m and 1h');f.calls.length=0;
 await f.run('read trend for panels 4, 2 and 3');assert.deepEqual(f.calls.map(x=>x.market),['xag','xau']);
 assert.equal((await f.run('read price for panels 2 and 2')).ok,false);f.time+=600000;
 assert.equal((await f.run('read news for panel 1')).ok,false);assert.equal(f.calls.length,2);
});
test('preview a synchronized replay date across selected panels and advance one at a time',async()=>{
 const f=preview();await f.run('compare gold 1h and silver 4h');f.calls.length=0;
 const r=await f.run('preview replays for panels 2 and 1 from yesterday');assert.ok(r.ok,r.text);
 assert.equal((await f.run('apply chart setup')).ok,false);assert.deepEqual(f.calls,[]);
 await f.run('apply next replay');await f.run('apply next replay');
 assert.deepEqual(f.calls.filter(x=>x.do==='replay'&&!x.off).map(x=>[x.market,x.frame,x.days]),[['xag','4h',1],['xau','1h',1]]);
});
test('reuse a panel market across a custom interval ladder',async()=>{
 const f=preview();await f.run('compare gold 1h and silver 4h');f.calls.length=0;
 assert.equal((await f.run('preview panel 2 across intervals 1h and hourly')).ok,false);
 await f.run('preview panel 2 across intervals 15m, 1h and daily');await f.run('apply chart setup');
 assert.deepEqual(f.calls[0].list.map(x=>[x.k,x.tf]),[['xag','15m'],['xag','1h'],['xag','1d']]);
});
test('reuse one panel’s timeframe for a fresh comparison across markets',async()=>{
 const f=preview();await f.run('compare gold 1h and silver 4h');f.calls.length=0;
 await f.run('preview panel 1 across markets EURUSD and GBPUSD');await f.run('apply chart setup');
 assert.deepEqual(f.calls[0].list.map(x=>[x.k,x.tf]),[['eurusd','1h'],['gbpusd','1h']]);
});
test('resolve alert levels by comparison panel and invalidate them on alert changes',async()=>{
 const items=[{k:'xau',p:100,d:'a'},{k:'xag',p:31,d:'b'}],calls=[];
 const env={now:Date.now,load:()=>({}),alerts:()=>structuredClone(items),onDesk:()=>true,snap:()=>JSON.stringify(calls),desk:s=>{calls.push(s);return 'OK'}};
 const run=q=>T.run(T.plan(q),env);await run('compare gold 1h and silver 4h');
 const r=await run('preview alert levels for panel 2');assert.match(r.text,/31/);assert.doesNotMatch(r.text,/100/);
 items.pop();assert.equal((await run('apply chart setup')).ok,false);assert.equal(calls.length,1);
});
test('invalid panel replacements cannot leave stale chart or prep actions queued',async()=>{
 const f=preview();await f.run('compare gold 15m and silver 4h');f.calls.length=0;
 await f.run('preview comparison panel 1');await f.run('preview comparison panel 9');
 assert.equal((await f.run('apply chart setup')).ok,false);
 await f.run('preview prep for panel 2');await f.run('preview prep for panel 8');
 assert.equal((await f.run('apply prep')).ok,false);
 await f.run('preview comparison panel 1');await f.run('preview prep nonsense');
 assert.equal((await f.run('apply chart setup')).ok,false);assert.deepEqual(f.calls,[]);
});
test('audit missing grid combinations without affecting a pending preview',async()=>{
 const f=preview();await f.run('compare gold 15m and silver 4h');await f.run('preview comparison panel 2');
 const r=await f.run('check comparison grid');assert.match(r.text,/2 of 4 pairs present/);assert.match(r.text,/Gold 4h, Silver 15m/);
 assert.ok((await f.run('apply chart setup')).ok);assert.equal(f.calls.at(-1).market,'xag');
});
test('complete a partial grid while preserving the original positions',async()=>{
 const f=preview();await f.run('compare gold 15m and silver 4h');await f.run('preview complete comparison grid');await f.run('apply chart setup');
 assert.deepEqual(f.calls.at(-1).list.map(x=>[x.k,x.tf]),[['xau','15m'],['xag','4h'],['xau','4h'],['xag','15m']]);
});
test('isolate a single missing market interval pair',async()=>{
 const f=preview();await f.run('compare gold 15m and silver 4h and gold 4h');await f.run('preview missing comparison panels');await f.run('apply chart setup');
 assert.deepEqual(f.calls.at(-1),{market:'xag',frame:'15m'});
});
test('normalize a comparison to a reference panel when a complete grid would exceed capacity',async()=>{
 const f=preview();await f.run('compare gold 15m and silver 4h and EURUSD 1h');
 assert.equal((await f.run('preview complete comparison grid')).ok,false);await f.run('preview comparison at panel 2 interval');await f.run('apply chart setup');
 assert.deepEqual(f.calls.at(-1).list.map(x=>x.tf),['4h','4h','4h']);
});
async function gridTour(){
 const f=preview();await f.run('compare gold 15m and silver 4h and EURUSD 1h');f.calls.length=0;return f;
}
test('review nine combinations by interval one view at a time',async()=>{
 const f=await gridTour();assert.ok((await f.run('preview complete comparison by interval')).ok);
 for(const q of ['apply chart setup','apply chart setup through step 2'])assert.equal((await f.run(q)).ok,false);
 assert.deepEqual(f.calls,[]);
 for(const tf of ['15m','4h','1h']){
  await f.run('apply next comparison');assert.deepEqual(f.calls.at(-1).list.map(x=>x.tf),[tf,tf,tf]);
 }
 assert.equal(f.calls.length,3);
});
test('review only missing pairs by market and preserve the original panel order on return',async()=>{
 const f=await gridTour();await f.run('preview missing comparison by market and return');
 for(let i=0;i<4;i++)await f.run('apply next comparison');
 assert.deepEqual(f.calls.map(x=>x.list.length),[2,2,2,3]);assert.deepEqual(f.calls[0].list.map(x=>x.tf),['4h','1h']);
 assert.deepEqual(f.calls.at(-1).list.map(x=>x.k),['xau','xag','eurusd']);
});
test('check comparison progress and stop when the page changes',async()=>{
 const f=await gridTour();await f.run('preview complete comparison by market');await f.run('apply next comparison');
 const r=await f.run('show comparison progress');assert.match(r.text,/1 applied • 2 pending/);assert.doesNotMatch(r.text,/Gold/);
 f.snap='changed';assert.equal((await f.run('apply next comparison')).ok,false);assert.equal(f.calls.length,1);
});
test('single missing pairs open as individual charts, and cancelling drops the rest',async()=>{
 const f=preview();await f.run('compare gold 1h and silver 4h');await f.run('preview missing comparison by interval');
 await f.run('apply next comparison');assert.deepEqual(f.calls.at(-1),{market:'xag',frame:'1h'});
 await f.run('cancel chart setup');assert.equal((await f.run('apply next comparison')).ok,false);
});
test('skip an intermediate comparison without consuming the protected return step',async()=>{
 const f=await gridTour();await f.run('preview complete comparison by interval and return');
 assert.equal((await f.run('skip comparison view 4')).ok,false);assert.ok((await f.run('skip comparison view 2')).ok);
 for(let i=0;i<3;i++)await f.run('apply next comparison');
 assert.deepEqual(f.calls.map(x=>x.list.map(p=>p.tf)),[['15m','15m','15m'],['1h','1h','1h'],['15m','4h','1h']]);
});
test('reorder only pending comparison views and preserve the final return',async()=>{
 const f=await gridTour();await f.run('preview complete comparison by market and return');await f.run('apply next comparison');
 assert.equal((await f.run('order comparison views 1 and 3')).ok,false);
 assert.ok((await f.run('order comparison views 2 and 1')).ok);
 await f.run('apply next comparison');assert.equal(f.calls.at(-1).list[0].k,'eurusd');
 assert.match((await f.run('show comparison progress')).text,/2\. Return/);
});
test('undo a skipped view without extending the comparison window',async()=>{
 const f=await gridTour();await f.run('preview complete comparison by market');f.time+=110000;await f.run('skip comparison view 1');
 assert.match((await f.run('undo comparison edit')).text,/Gold/);assert.deepEqual(f.calls,[]);
 f.time+=10000;assert.equal((await f.run('apply next comparison')).ok,false);
});
test('offer an early return to the original panel arrangement only after explicit application',async()=>{
 const f=await gridTour();await f.run('preview missing comparison by interval');await f.run('apply next comparison');
 const r=await f.run('preview return to original comparison');assert.match(r.text,/Return/);assert.equal(f.calls.length,1);
 await f.run('apply next comparison');assert.deepEqual(f.calls.at(-1).list.map(x=>x.tf),['15m','4h','1h']);
 assert.equal((await f.run('apply next comparison')).ok,false);
});
test('pin a reference from the original comparison to every remaining view without duplicates',async()=>{
 const f=await gridTour();await f.run('preview complete comparison by market and return');
 assert.ok((await f.run('pin original panel 2 to comparisons')).ok);
 for(let i=0;i<4;i++)await f.run('apply next comparison');
 assert.deepEqual(f.calls.map(x=>x.list.length),[4,3,4,3]);
 assert.deepEqual(f.calls.map(x=>x.list[0].k),['xag','xag','xag','xau']);
});
test('reject a reference when even one remaining group would overflow',async()=>{
 const f=preview();await f.run('compare gold 15m and silver 4h and EURUSD 1h and GBPUSD 5m');await f.run('preview complete comparison by interval');
 assert.equal((await f.run('pin original panel 1 to comparisons')).ok,false);
 assert.match((await f.run('show comparison progress')).text,/4 pending/);assert.equal(f.calls.length,1);
});
test('exclude a market or interval across views and preserve the return arrangement',async()=>{
 const f=await gridTour();await f.run('preview complete comparison by interval and return');
 await f.run('exclude market silver from comparisons');await f.run('exclude interval 1h from comparisons');
 for(let i=0;i<3;i++)await f.run('apply next comparison');
 assert.deepEqual(f.calls.map(x=>x.list.map(p=>p.k)),[['xau','eurusd'],['xau','eurusd'],['xau','xag','eurusd']]);
});
test('regroup pending combinations without repeating completed views',async()=>{
 const f=await gridTour();await f.run('preview complete comparison by market');await f.run('apply next comparison');
 assert.ok((await f.run('regroup comparisons by interval')).ok);await f.run('apply next comparison');
 assert.deepEqual(f.calls.at(-1).list,[{k:'xag',tf:'15m'},{k:'eurusd',tf:'15m'}]);
});
test('read a pending comparison once per market without consuming it',async()=>{
 const f=await gridTour();await f.run('preview complete comparison by market');
 await f.run('read price for comparison view 2');assert.deepEqual(f.calls.map(a=>a.market),['xag']);
 assert.match((await f.run('show comparison progress')).text,/0 applied • 3 pending/);await f.run('apply next comparison');
 assert.equal(f.calls.at(-1).list[0].k,'xau');
});
test('redo restores return state and clears after a branching edit',async()=>{
 const f=await gridTour();await f.run('preview complete comparison by market');
 await f.run('preview return to original comparison');await f.run('undo comparison edit');
 assert.match((await f.run('redo comparison edit')).text,/Return/);
 await f.run('undo comparison edit');await f.run('skip comparison view 1');
 assert.equal((await f.run('redo comparison edit')).ok,false);
});
test('audit unique pairs and repeated references without counting return',async()=>{
 const f=await gridTour();await f.run('preview complete comparison by market and return');
 await f.run('apply next comparison');await f.run('pin original panel 1 to comparisons');
 assert.match((await f.run('show comparison coverage')).text,/3 distinct pairs reviewed .* 6 new pairs pending .* 2 repeated/);
 assert.equal(f.calls.length,1);
});
test('revisit a previously applied view and continue where paused',async()=>{
 const f=await gridTour();await f.run('preview complete comparison by market');
 await f.run('apply next comparison');assert.equal((await f.run('revisit applied comparison 2')).ok,false);
 assert.ok((await f.run('revisit applied comparison 1')).ok);assert.equal(f.calls.length,1);
 await f.run('apply next comparison');await f.run('apply next comparison');
 assert.deepEqual(f.calls[1].list,f.calls[0].list);assert.equal(f.calls[2].list[0].k,'xag');
});
test('strip reviewed references from pending views and preserve return',async()=>{
 const f=await gridTour();await f.run('preview complete comparison by market and return');
 await f.run('apply next comparison');await f.run('pin original panel 1 to comparisons');
 assert.ok((await f.run('remove reviewed panels from comparisons')).ok);
 for(let i=0;i<3;i++)await f.run('apply next comparison');
 assert.deepEqual(f.calls.slice(1).map(x=>x.list.map(p=>p.k)),[['xag','xag','xag'],['eurusd','eurusd','eurusd'],['xau','xag','eurusd']]);
});
test('pair each distinct pending chart with one original reference',async()=>{
 const f=await gridTour();await f.run('preview complete comparison by market and return');
 assert.ok((await f.run('compare each against original panel 2')).ok);
 assert.match((await f.run('show comparison progress')).text,/9 pending/);
 await f.run('apply next comparison');assert.deepEqual(f.calls[0].list,[{k:'xag',tf:'4h'},{k:'xau',tf:'15m'}]);
});
test('merge respects capacity, rejects return, and combines in specified order',async()=>{
 const f=await gridTour();await f.run('preview complete comparison by market and return');
 assert.equal((await f.run('merge comparison views 1 and 2')).ok,false);
 await f.run('exclude interval 1h from comparisons');
 assert.equal((await f.run('merge comparison views 1 and 4')).ok,false);
 assert.ok((await f.run('merge comparison views 2 and 1')).ok);
 await f.run('apply next comparison');assert.deepEqual(f.calls[0].list.map(p=>p.k),['xag','xag','xau','xau']);
});
test('inspect a single chart then resume the full sequence',async()=>{
 const f=await gridTour();await f.run('preview complete comparison by interval');
 assert.ok((await f.run('isolate panel 2 from comparison view 3')).ok);assert.equal(f.calls.length,0);
 await f.run('apply next comparison');assert.equal(f.calls[0].market,'xag');assert.equal(f.calls[0].frame,'1h');
 await f.run('apply next comparison');assert.equal(f.calls[1].list.length,3);
});
test('deduplicate before review without dropping the original return',async()=>{
 const f=await gridTour();await f.run('preview complete comparison by market and return');
 await f.run('pin original panel 1 to comparisons');
 assert.ok((await f.run('deduplicate pending comparisons')).ok);
 assert.match((await f.run('show comparison coverage')).text,/9 new pairs pending .* 0 repeated/);
 for(let i=0;i<4;i++)await f.run('apply next comparison');
 assert.deepEqual(f.calls[3].list.map(p=>p.k),['xau','xag','eurusd']);
});

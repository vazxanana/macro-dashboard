import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {runInNewContext} from 'node:vm';
import {createRequire} from 'node:module';
const T=createRequire(import.meta.url)('../assets/pet-tasks.js');
function handoffPage(){
 const source=readFileSync(new URL('../assets/global-companion.js',import.meta.url),'utf8');
 const code=source.slice(source.indexOf(' let handoffGeneration='),source.indexOf(' // the planner could'));
 const f={time:1000,ready:true,calls:[],status:{},raw:JSON.stringify({at:1000,steps:[{do:'ind'}],said:['private text']})};
 const ctx={window:{AureumPetTasks:T},context:()=>f.shown,chartPage:true,disposed:false,identityReady:true,busy:false,carryKey:'account',status:f.status,input:f.input={value:''},Date:class extends Date{static now(){return f.time}},
 sessionStorage:{getItem:()=>f.raw,setItem:(key,v)=>{if(!f.block)f.raw=v},removeItem:()=>{if(!f.block)f.raw=null}},onDesk:()=>f.ready,
 setTimeout:fn=>{f.time+=100;f.wait?.();fn()},toggle(){},vault:null,clearRecovery(){},working(){},doSteps:(...args)=>f.calls.push(args)};
 f.run=runInNewContext(code+'\ncarryOn',ctx);return f;
}
function queued(){
 const f=handoffPage();
 f.raw=JSON.stringify({at:1000,steps:[{do:'charts',list:[{k:'xau',tf:'15m'},{k:'xag',tf:'1h'}]},{do:'ind',list:[{t:'rsi',n:14}]},{do:'layout',save:true},{do:'ask',market:'xau'}]});
 return f;
}
test('explicit pause survives automatic page entry without extending the deadline',async()=>{
 const f=queued();f.time+=100000;await f.run('pause');await f.run();assert.equal(f.calls.length,0);
 await f.run('review');assert.match(f.status.textContent,/20s left/);await f.run('resume');assert.equal(f.calls.length,1);
});
test('strip layout writes but preserve chart operations and readings until resume',async()=>{
 const f=queued();await f.run('remove saves from');assert.equal(f.calls.length,0);await f.run('resume');
 assert.equal(f.calls[0][0].map(x=>x.do).join(','),'charts,ind,ask');
});
test('strip readings while keeping changes requested by the user',async()=>{
 const f=queued();await f.run('remove readings from');await f.run('resume');
 assert.equal(f.calls[0][0].map(x=>x.do).join(','),'charts,ind,layout');
});
test('retain only explicit chart selections, preserving original comparison panels',async()=>{
 const f=queued();await f.run('keep charts only in');await f.run('resume');
 assert.equal(f.calls[0][0].length,1);assert.equal(f.calls[0][0][0].list[1].k,'xag');
});
test('implicit chart selections, empty edits and failed writes leave original intact',async()=>{
 for(const steps of [[{do:'chart'},{do:'ind',market:'xag'}],[{do:'ask'}]]){
  const f=queued(),original=f.raw=JSON.stringify({at:1000,steps});await f.run('keep charts only in');assert.equal(f.raw,original);
 }
 const f=queued();f.block=true;await f.run('pause');assert.match(f.status.textContent,/Could not verify/);
});
test('do not strip saves before a dependent layout load',async()=>{
 const f=queued(),original=f.raw=JSON.stringify({at:1000,steps:[{do:'layout',save:true},{do:'layout',save:false}]});
 await f.run('remove saves from');assert.equal(f.raw,original);assert.match(f.status.textContent,/depend/);
});
test('shorten a handoff at an explicit step without executing anything',async()=>{
 const f=queued(),original=f.raw;await f.run('stop after step 0 in');assert.equal(f.raw,original);
 await f.run('stop after step 2 in');assert.deepEqual(JSON.parse(f.raw).steps.map(s=>s.do),['charts','ind']);assert.equal(f.calls.length,0);
});
test('undo restores the previous selection, keeps it paused and retains original expiry',async()=>{
 const f=queued();await f.run('remove saves from');await f.run('remove readings from');f.time+=110000;
 await f.run('undo edit to');await f.run();assert.equal(f.calls.length,0);await f.run('review');assert.match(f.status.textContent,/10s left/);
 assert.deepEqual(JSON.parse(f.raw).steps.map(s=>s.do),['charts','ind','ask']);
});
test('redo restores a cut and a new edit clears the redo branch',async()=>{
 const f=queued();await f.run('stop after step 1 in');await f.run('undo edit to');await f.run('redo edit to');
 assert.equal(JSON.parse(f.raw).steps.length,1);await f.run('undo edit to');await f.run('remove saves from');
 const saved=f.raw;await f.run('redo edit to');assert.equal(f.raw,saved);assert.match(f.status.textContent,/No matching/);
});
test('compare original step numbers across multiple edits without labels or answers',async()=>{
 const f=queued();await f.run('remove saves from');await f.run('remove readings from');await f.run('compare edits to');
 assert.match(f.status.textContent,/omitted original steps: 3, 4/);assert.doesNotMatch(f.status.textContent,/xau|rsi/);
});
test('failed undo stays retryable and replaced work cannot inherit edit history',async()=>{
 const f=queued();await f.run('remove saves from');f.block=true;await f.run('undo edit to');f.block=false;await f.run('undo edit to');
 assert.equal(JSON.parse(f.raw).steps.length,4);f.raw=JSON.stringify({at:1000,steps:[{do:'chart'}]});
 await f.run('redo edit to');assert.equal(JSON.parse(f.raw).steps.length,1);
});
async function targetPage(){
 const f=handoffPage(),env={now:()=>1000,load:()=>({}),alerts:()=>[],onDesk:()=>false,chart:()=>null,
 carry:(steps,ignored,target)=>{f.raw=JSON.stringify({at:1000,steps,target});return true}};
 const r=await T.run(T.plan('open silver 4h then add RSI'),env);assert.equal(r.go,'/pro?s=xag&tf=4h');return f;
}
test('handoff review shows verified original market and interval',async()=>{
 const f=await targetPage();await f.run('review');assert.match(f.status.textContent,/Target Silver 4h/);
});
test('prevent indicator changes on a different active chart, then accept verified selection',async()=>{
 const f=await targetPage();f.shown={market:'xau',frame:'4h'};await f.run();assert.equal(f.calls.length,0);
 f.shown={market:'Silver',frame:'15m'};await f.run('resume');assert.equal(f.calls.length,0);
 f.shown={market:'xag',frame:'4h'};await f.run('resume');assert.equal(f.calls[0][0][0].do,'ind');
});
test('restore chart target before carrying out pending actions',async()=>{
 const f=await targetPage();await f.run('restore target for');
 assert.deepEqual(f.calls[0][0][0],{do:'chart',market:'xag',frame:'4h'});assert.equal(f.calls[0][0][1].do,'ind');
});
test('a chart interval without a market cannot silently select gold for carried actions',async()=>{
 const env={now:()=>1000,load:()=>({}),alerts:()=>[],onDesk:()=>false,chart:()=>assert.fail(),carry:()=>assert.fail()};
 const r=await T.run([{do:'chart',frame:'4h'},{do:'ind',list:[{t:'rsi',n:14}]}],env);
 assert.equal(r.ok,false);assert.equal(r.go,null);
});
test('target check is read-only and identifies a matching chart',async()=>{
 const f=await targetPage();f.shown={market:'silver',frame:'4h'};await f.run('check target for');
 assert.match(f.status.textContent,/Silver 4h matches/);assert.equal(f.calls.length,0);assert.ok(f.raw);
});
test('a loading chart cannot receive actions even when old context matches',async()=>{
 const f=await targetPage();f.shown={market:'silver',frame:'4h',ready:false};await f.run('resume');
 assert.equal(f.calls.length,0);assert.ok(f.raw);
});
async function executeGuarded(f,chart){
 const calls=[],env={now:()=>f.time,load:()=>({}),alerts:()=>[],onDesk:()=>true,snap:()=> 'same',
 chart,desk:s=>{calls.push(s);return 'OK'}};
 await f.run('restore target for');const r=await T.run(f.calls[0][0],env);return {r,calls};
}
test('verify the restored interval after chart control acknowledges before adding RSI',async()=>{
 const f=await targetPage();f.shown={market:'silver',frame:'1h'};
 const {r,calls}=await executeGuarded(f,async()=> 'OK');assert.equal(r.ok,false);assert.match(r.text,/Could not confirm Silver/);assert.deepEqual(calls,[]);
});
test('handoff deadline during chart selection blocks remaining work',async()=>{
 const f=await targetPage();f.shown={market:'silver',frame:'4h'};
 const {r,calls}=await executeGuarded(f,async()=>{f.time+=120000;return 'OK'});assert.match(r.text,/expired/);assert.deepEqual(calls,[]);
});
test('verified target restoration permits the queued action',async()=>{
 const f=await targetPage();const {r,calls}=await executeGuarded(f,async()=>{f.shown={market:'silver',frame:'4h'};return 'OK'});
 assert.ok(r.ok);assert.equal(calls[0].do,'ind');
});
async function carriedSteps(steps,shown){
 const f=handoffPage();f.raw=JSON.stringify({at:f.time,steps});f.shown=shown;await f.run('resume');
 f.actions=[];
 f.execute=overrides=>T.run(f.calls[0][0],{now:()=>f.time,load:()=>({}),alerts:()=>[],onDesk:()=>true,snap:()=> 'same',
 desk:s=>{f.actions.push(s.do);return 'OK'},...overrides});
 return f;
}
test('targeted study verifies selection inside the action before adding indicators',async()=>{
 const f=await carriedSteps([{do:'ind',market:'xag',frame:'4h',list:[{t:'rsi',n:14}]}],{market:'xau',frame:'4h'});
 const r=await f.execute();assert.equal(r.ok,false);assert.deepEqual(f.actions,['charts']);assert.match(r.text,/Silver/);
});
test('later chart switches update the expected target before layout writes',async()=>{
 const f=await carriedSteps([{do:'chart',market:'xau',frame:'15m'},{do:'chart',market:'xag',frame:'4h'},{do:'layout',save:true}],{market:'xau',frame:'15m'});
 const r=await f.execute({chart:()=> 'OK'});assert.equal(r.ok,false);assert.deepEqual(f.actions,[]);assert.match(r.text,/Silver/);
});
test('wrong panel count blocks dependent actions after comparison',async()=>{
 const f=await carriedSteps([{do:'charts',list:[{k:'xau',tf:'15m'},{k:'xag',tf:'1h'}]},{do:'mark',what:'week'}],{layout:1});
 const r=await f.execute();assert.match(r.text,/panel count/);assert.deepEqual(f.actions,['charts']);
});
test('late final answers are suppressed for both paired and single carried readings',async()=>{
 for(const requiresChart of [false,true]){
  const f=await carriedSteps([{do:'ask',market:'xau',requiresChart,ask:{market:'xau',intent:'news'}}],{market:'xau'});
  const r=await f.execute({ask:()=>{f.time+=121000;return 'late private result'}});
  assert.equal(r.ok,false);assert.doesNotMatch(r.text,/late private/);assert.match(r.text,/expired/);
 }
});
async function alertView(selection,prices=[80,90,95,100,101,110,130],change){
 const alerts=prices.map(p=>({k:'xau',p,d:p>100?'a':'b'})),calls=[];
 const env={now:Date.now,load:()=>({}),alerts:()=>structuredClone(alerts),onDesk:()=>true,snap:()=>JSON.stringify(calls),desk:s=>{calls.push(s);return 'OK'}};
 const run=q=>T.run(T.plan(q),env);const preview=await run('preview alert levels on gold 1h '+selection);
 assert.deepEqual(calls,[]);change?.(alerts);const applied=await run('apply chart setup');
 return {preview,applied,prices:calls.filter(s=>s.do==='level').map(s=>s.price)};
}
test('percentage band includes decimal edges without float drift',async()=>{
 assert.deepEqual((await alertView('within 0.1% of 1.1',[1.0988,1.0989,1.1,1.1011,1.1012])).prices,[1.0989,1.1,1.1011]);
});
test('balanced alert pairs alternate outward and exclude the reference',async()=>{
 assert.deepEqual((await alertView('2 on each side of 100')).prices,[95,101,90,110]);
 assert.equal((await alertView('4 on each side of 100')).applied.ok,false);
});
test('draw only the nearest alerts strictly outside a supplied band',async()=>{
 assert.deepEqual((await alertView('just outside 95 and 101')).prices,[90,110]);
 assert.equal((await alertView('just outside 101 and 95')).applied.ok,false);
});
test('all tied widest adjacent gaps share edges without duplicate drawings',async()=>{
 assert.deepEqual((await alertView('widest gap',[1.1,1.2,1.3,1.31])).prices,[1.1,1.2,1.3]);
});
test('recheck alert edges before applying when a new price splits a gap',async()=>{
 const r=await alertView('widest gap',undefined,a=>a.push({k:'xau',p:120,d:'a'}));assert.equal(r.applied.ok,false);assert.deepEqual(r.prices,[]);
});
test('cluster edges use consecutive gaps and ignore singletons',async()=>{
 const r=await alertView('cluster edges within 0.1',[1,1.1,1.2,2,3,3.09]);
 assert.deepEqual(r.prices,[1,1.2,3,3.09]);
});
test('isolated levels require strict separation on both sides',async()=>{
 assert.deepEqual((await alertView('isolated by 0.1',[1,1.1,1.2,2,3,3.09])).prices,[2]);
 assert.equal((await alertView('isolated by 0')).applied.ok,false);
});
test('opposite directions require same market and price and are rechecked',async()=>{
 const items=[{k:'xau',p:100,d:'a'},{k:'xau',p:100,d:'b'},{k:'xau',p:110,d:'a'},{k:'xag',p:110,d:'b'}],calls=[];
 const env={now:Date.now,load:()=>({}),alerts:()=>items,onDesk:()=>true,snap:()=> 'same',desk:s=>{calls.push(s);return 'OK'}};
 const q='preview alert levels on gold 1h both directions',run=q=>T.run(T.plan(q),env);
 await run(q);await run('apply chart setup');assert.deepEqual(calls.filter(s=>s.do==='level').map(s=>s.price),[100]);
 await run(q);items.splice(1,1);assert.equal((await run('apply chart setup')).ok,false);
});
test('exact nearest ties prefer lower price even when binary subtraction favors upper',async()=>{
 assert.deepEqual((await alertView('nearest 1 to 1.1',[1,1.2])).prices,[1]);
});
async function pendingAlerts(){
 const f={calls:[],items:[80,90,110,120].map(p=>({k:'xau',p,d:p>100?'a':'b'})),time:1000};
 const env={now:()=>f.time,load:()=>({}),alerts:()=>structuredClone(f.items),onDesk:()=>true,snap:()=>JSON.stringify(f.calls),desk:s=>{f.calls.push(s);return 'OK'}};
 f.run=q=>T.run(T.plan(q),env);await f.run('preview alert levels on gold 1h 2 on each side of 100');return f;
}
test('compare newly selected and displaced prices without drawing',async()=>{
 const f=await pendingAlerts();f.items.push({k:'xau',p:95,d:'b'});
 const r=await f.run('compare pending alert levels');assert.match(r.text,/Joined selection • 95/);assert.match(r.text,/Left selection • 80/);assert.deepEqual(f.calls,[]);
});
test('refresh after a staged draw does not repeat or reselect the chart',async()=>{
 const f=await pendingAlerts();await f.run('apply next chart step');f.items.push({k:'xau',p:95,d:'b'});
 assert.ok((await f.run('refresh pending alert levels')).ok);await f.run('apply chart setup');
 assert.deepEqual(f.calls.filter(x=>x.do==='level').map(x=>x.price),[90,95,110,120]);assert.equal(f.calls.filter(x=>x.do==='charts').length,1);
});
test('pending direction report identifies overlapping alerts and retains preview',async()=>{
 const f=await pendingAlerts();f.items.push({k:'xau',p:90,d:'a'});
 assert.match((await f.run('show pending alert directions')).text,/90 • upper and lower/);assert.deepEqual(f.calls,[]);
 assert.ok((await f.run('apply next chart step')).ok);
});
test('apply a single balanced alert pair and refuse split pairs',async()=>{
 const f=await pendingAlerts();await f.run('apply next alert pair');
 assert.deepEqual(f.calls.filter(x=>x.do==='level').map(x=>x.price),[90,110]);
 await f.run('apply next chart step');assert.equal((await f.run('apply next alert pair')).ok,false);
});
test('audit sorted price gaps without reordering pending pairs',async()=>{
 const f=await pendingAlerts();const r=await f.run('show pending alert gaps');
 assert.match(r.text,/80 → 90 • 10\n90 → 110 • 20\n110 → 120 • 10/);
 await f.run('apply next alert pair');assert.deepEqual(f.calls.filter(s=>s.do==='level').map(s=>s.price),[90,110]);
});
test('space queued alert prices against already drawn prices without redrawing',async()=>{
 const f=await pendingAlerts();await f.run('apply next chart step');
 await f.run('space pending alert levels by 15');await f.run('apply chart setup');
 assert.deepEqual(f.calls.filter(s=>s.do==='level').map(s=>s.price),[90,110]);assert.equal(f.calls.filter(s=>s.do==='charts').length,1);
});
test('skip one pair and undo without dropping original chart selection',async()=>{
 const f=await pendingAlerts();assert.ok((await f.run('skip alert pair 1')).ok);
 assert.match((await f.run('show pending alert directions')).text,/80 • lower/);
 await f.run('edit chart setup: undo');await f.run('apply next alert pair');
 assert.deepEqual(f.calls[0].list,[{k:'xau',tf:'1h'}]);assert.deepEqual(f.calls.slice(1).map(s=>s.price),[90,110]);
});
test('prioritize a whole pair and verify source before proceeding',async()=>{
 const f=await pendingAlerts();await f.run('prioritize alert pair 2');await f.run('apply next alert pair');
 assert.deepEqual(f.calls.slice(1).map(s=>s.price),[80,120]);f.items.pop();
 assert.equal((await f.run('apply chart setup')).ok,false);
});
function goalAlerts(){
 const memory=new Map(),store=()=>({getItem:k=>memory.get(k),setItem:(k,v)=>memory.set(k,v),removeItem:k=>memory.delete(k)});
 const f={time:new Date(2026,11,25,12).getTime(),calls:[]},b=T.brain('account',store,store,()=>f.time);
 f.recap=()=>b.recap(true);f.cross=()=>b.overLimit(5,4);f.record=(market,frame)=>b.observe([{do:'chart',market,frame}]);f.ask=q=>b.respond(q);f.ask('learn my habits');f.ask('add goal confidential focus');f.ask('link chart for goal 1 to gold 15m');
 for(let i=0;i<3;i++){b.observe([{do:'chart',market:'xag',frame:'4h'}]);f.time+=86400000;}
 const env={now:()=>f.time,load:()=>({}),ask:()=> 'fresh',alerts:()=>f.alerts||[90,110,110].flatMap(p=>['xau','xag'].map(k=>({k,p,d:p>100?'a':'b'}))),
 onDesk:()=>true,snap:()=>JSON.stringify(f.calls),chart:(market,frame)=>{f.calls.push({market,frame});return 'OK'},desk:s=>{f.calls.push(s);f.onCall?.(s);return 'OK'}};
 f.run=q=>T.run(f.ask(q)?.steps||T.plan(q),env);return f;
}
test('audit active goal alert coverage by direction without exposing titles or prices',async()=>{
 const f=goalAlerts();const r=await f.run('check goal alert coverage');assert.match(r.text,/Goal 1 • Gold • upper 1 • lower 1/);
 assert.doesNotMatch(r.text,/confidential|110/);assert.deepEqual(f.calls,[]);
});
test('linked goal levels recheck goal after chart selection',async()=>{
 const f=goalAlerts();assert.ok((await f.run('preview alert levels for goal 1 bracketing 100')).ok);
 f.onCall=()=>f.ask('unlink chart for goal 1');assert.equal((await f.run('apply chart setup')).ok,false);
 assert.deepEqual(f.calls.map(x=>x.do),['charts']);assert.doesNotMatch(JSON.stringify(f.calls),/confidential/);
});
test('historical chart target uses active directional prices and recorded timeframe',async()=>{
 const f=goalAlerts();await f.run('preview upper alert levels for chart record 1');await f.run('apply chart setup');
 assert.deepEqual(f.calls[0].list,[{k:'xag',tf:'4h'}]);assert.deepEqual(f.calls.slice(1).map(x=>x.price),[110]);
});
test('chart pick alert preview requires displayed selection and invalidates on exclusion',async()=>{
 const f=goalAlerts(),q='preview alert levels for chart pick 1';assert.equal(f.ask(q).steps,undefined);
 f.ask('show my frequent charts');assert.ok((await f.run(q)).ok);f.ask('exclude silver from chart learning');
 assert.equal((await f.run('apply chart setup')).ok,false);assert.deepEqual(f.calls,[]);
});
test('unlinked markets report omits private labels and linked alerts',async()=>{
 const f=goalAlerts(),r=await f.run('show unlinked alert markets');
 assert.match(r.text,/Silver • upper 1 • lower 1/);assert.doesNotMatch(r.text,/Gold|confidential|110/);assert.deepEqual(f.calls,[]);
});
test('shared alerts group distinct goal intervals for the same market',async()=>{
 const f=goalAlerts();f.ask('add goal second');f.ask('link chart for goal 2 to gold 4h');
 assert.match((await f.run('show shared goal alerts')).text,/Gold • upper 1 • lower 1 • goals 1, 2/);
});
test('preview deduplicated linked charts without alerts and leave unlinked goals alone',async()=>{
 const f=goalAlerts();f.alerts=[];f.ask('add goal second');f.ask('link chart for goal 2 to gold 15m');f.ask('add goal third');
 assert.ok((await f.run('preview goal charts without alerts')).ok);assert.deepEqual(f.calls,[]);
 await f.run('apply chart setup');assert.deepEqual(f.calls,[{market:'xau',frame:'15m'}]);
});
test('one-direction selection invalidates if a second direction appears',async()=>{
 const f=goalAlerts();f.alerts=[{k:'xau',d:'a',p:110}];
 assert.ok((await f.run('preview goal charts with one alert direction')).ok);
 f.alerts.push({k:'xau',d:'b',p:90});assert.equal((await f.run('apply chart setup')).ok,false);assert.deepEqual(f.calls,[]);
});
test('median draws only existing central prices across duplicate alerts',async()=>{
 assert.deepEqual((await alertView('median prices',[5,6,6,7,9])).prices,[6,7]);
 assert.deepEqual((await alertView('median prices',[5,6,7])).prices,[6]);
});
test('densest band uses total width and chooses the lower tied group',async()=>{
 assert.deepEqual((await alertView('densest band of 0.2',[1,1.1,1.2,1.3,2,2.1,2.2])).prices,[1,1.1,1.2]);
 assert.deepEqual((await alertView('densest band of 0.1',[1,2,3])).prices,[]);
});
test('symmetric levels match exact decimals and omit reference and unpaired prices',async()=>{
 assert.deepEqual((await alertView('symmetric about 1.1',[0.8,1,1.1,1.2,1.5])).prices,[1,1.2]);
});
test('directional bracket ignores closer alerts facing the wrong way and detects reversal',async()=>{
 const q='directional bracket around 95';
 assert.deepEqual((await alertView(q,[90,95,96,101])).prices,[90,101]);
 assert.deepEqual((await alertView(q,[90,95,96,101],rows=>rows[3].d='b')).prices,[]);
});
test('relative alert distances use the supplied reference and leave the preview untouched',async()=>{
 const f=await pendingAlerts();
 assert.match((await f.run('show pending alert distances from 90')).text,/90 • at reference\n110 • 22.22% above\n80 • 11.11% below/);
 assert.equal((await f.run('show pending alert distances from 0')).ok,false);
 assert.deepEqual(f.calls,[]);await f.run('apply next alert pair');assert.deepEqual(f.calls.slice(1).map(s=>s.price),[90,110]);
});
test('rebalance remaining levels around another price, refusing empty or mismatched original pairs',async()=>{
 const f=await pendingAlerts();assert.equal((await f.run('balance pending alerts around 200')).ok,false);
 assert.ok((await f.run('balance pending alerts around 85')).ok);
 assert.equal((await f.run('apply next alert pair')).ok,false);assert.deepEqual(f.calls,[]);
 await f.run('apply chart setup');assert.deepEqual(f.calls.slice(1).map(s=>s.price),[80,90]);
});
test('recency uses exact linked frames and excludes hidden markets',()=>{
 const f=goalAlerts();f.ask('add goal second');f.ask('link chart for goal 2 to silver 4h');
 const r=f.ask('show goal chart recency');assert.match(r.text,/Gold 15m • no record/);assert.match(r.text,/Silver 4h • days since last request • 1/);
 f.ask('exclude silver from chart learning');assert.doesNotMatch(f.ask('show goal chart recency').text,/Silver|confidential/);
});
test('compare saved interval with repeated alternative without overwriting the goal',async()=>{
 const f=goalAlerts();f.ask('replace chart for goal 1 with silver 1h');
 assert.ok((await f.run('compare goal 1 with usual interval')).ok);assert.deepEqual(f.calls,[]);
 await f.run('apply chart setup');assert.deepEqual(f.calls[0].list,[{k:'xag',tf:'1h'},{k:'xag',tf:'4h'}]);
 assert.match(f.ask('show chart for goal 1').text,/1h/);
});
test('missing chart preview skips recorded charts and cancels on new requests',async()=>{
 const f=goalAlerts();f.ask('add goal second');f.ask('link chart for goal 2 to silver 4h');f.record('xag','4h');
 const r=await f.run('preview missing goal charts today');assert.ok(r.ok);assert.doesNotMatch(r.text,/Silver/);
 f.record('xau','15m');assert.equal((await f.run('apply chart setup')).ok,false);assert.deepEqual(f.calls,[]);
});
test('overlap separates request-only days from goal-only days',()=>{
 const f=goalAlerts();f.ask('replace chart for goal 1 with silver 4h');f.ask('worked on goal 1');
 f.time+=86400000;f.ask('worked on goal 1');f.record('xag','4h');
 assert.match(f.ask('check goal 1 chart overlap').text,/Request and progress • 1\nRequest only • 3\nProgress only • 1/);
});
function tiedGoal(){
 const f=goalAlerts();f.ask('replace chart for goal 1 with silver 1h');
 for(let i=0;i<3;i++){f.record('xag','15m');if(i<2)f.ask('worked on goal 1');f.time+=86400000;}
 return f;
}
test('interval evidence counts distinct shared days without goal names',()=>{
 const f=tiedGoal(),r=f.ask('show interval evidence for goal 1');
 assert.match(r.text,/15m • request days 3 • also logged progress 2/);
 assert.match(r.text,/4h • request days 3 • also logged progress 0/);assert.doesNotMatch(r.text,/confidential/);
});
test('preview tied alternatives together only on explicit request',async()=>{
 const f=tiedGoal();assert.match(f.ask('compare goal 1 with usual interval').text,/Equally frequent/);
 assert.ok((await f.run('compare goal 1 with tied intervals')).ok);assert.deepEqual(f.calls,[]);
 await f.run('apply chart setup');assert.deepEqual(f.calls[0].list.map(p=>p.tf).sort(),['15m','1h','4h']);
});
test('choose one tied interval and refuse unrelated frames',async()=>{
 const f=tiedGoal();assert.equal(f.ask('compare goal 1 with tied interval 5m').steps,undefined);
 await f.run('compare goal 1 with tied interval 4h');await f.run('apply chart setup');
 assert.deepEqual(f.calls[0].list.map(p=>p.tf),['1h','4h']);
});
test('progress-day comparison selects repeated overlap and rechecks goal activity',async()=>{
 const f=tiedGoal(),q='compare goal 1 with progress interval';
 const r=await f.run(q);assert.match(r.text,/15m/);assert.doesNotMatch(r.text,/4h/);
 f.ask('worked on goal 1');assert.equal((await f.run('apply chart setup')).ok,false);assert.deepEqual(f.calls,[]);
});
function limitPage(){
 const f=goalAlerts();
 f.cross();f.record('xau','1h');f.record('xag','4h');
 f.time+=86400000;f.cross();f.record('xau','1h');f.record('xau','15m');
 f.time+=86400000;f.cross();return f;
}
test('limit overlap distinguishes missing history and includes all eligible chart days',()=>{
 const f=limitPage(),r=f.ask('show chart overlap with trade limits');
 assert.match(r.text,/without eligible chart records • 1/);assert.match(r.text,/Silver 4h • crossing days 1 of 4/);
 f.ask('exclude silver from chart learning');assert.doesNotMatch(f.ask('show chart overlap with trade limits').text,/Silver/);
});
test('limit record preview respects missing dates and dismissed records',async()=>{
 const f=limitPage();assert.equal(f.ask('preview charts for limit record 3').steps,undefined);
 assert.ok((await f.run('preview charts for limit record 1')).ok);f.ask('dismiss limit record 1');
 assert.equal((await f.run('apply chart setup')).ok,false);assert.deepEqual(f.calls,[]);
});
test('recurring crossing chart preview requires separate days at the same interval',async()=>{
 const f=limitPage();await f.run('preview recurring charts on limit days');assert.deepEqual(f.calls,[]);
 await f.run('apply chart setup');assert.deepEqual(f.calls,[{market:'xau',frame:'1h'}]);
});
test('compare crossing dates distinguishes shared charts and missing data',()=>{
 const f=limitPage(),q='compare charts for limit records 1 and ';
 assert.match(f.ask(q+'2').text,/Both dates • Gold 1h\n.*only • Silver 4h\n.*only • Gold 15m/);
 assert.match(f.ask(q+'3').text,/Both dates need/);assert.match(f.ask(q+'1').text,/distinct/);
});
function limitTip(){
 const f=limitPage();f.record('xau','1h');f.time+=86400000;f.record('xau','1h');return f;
}
test('prior crossing tip is opt in and respects planning-only recaps and paused learning',()=>{
 const f=limitTip();assert.doesNotMatch(f.recap(),/limit matches/);f.ask('enable limit chart tips');
 assert.match(f.recap(),/limit matches/);assert.doesNotMatch(f.recap(),/Gold/);
 f.ask('use planning only recaps');assert.doesNotMatch(f.recap(),/limit matches/);
 f.ask('include personal recap topics');f.ask('pause learning');assert.doesNotMatch(f.recap(),/limit matches/);
});
test('limit evidence excludes today from both numerator and denominator',()=>{
 const f=limitTip();f.cross();assert.match(f.ask('show today’s limit matches').text,/Gold 1h • 3 of 3 prior request days/);
 f.ask('dismiss limit record 1');assert.match(f.ask("show today's limit matches").text,/No chart/);
});
test('mute one recap topic for a day without hiding other topics',()=>{
 const f=limitTip();f.ask('enable limit chart tips');f.ask('skip limit chart tips today');
 assert.doesNotMatch(f.recap(),/limit matches/);assert.match(f.recap(),/Your focus/);
 f.time+=86400000;f.record('xau','1h');assert.match(f.recap(),/limit matches/);
});
test('preview today matches with fresh exclusion checks before opening charts',async()=>{
 const f=limitTip();assert.ok((await f.run("preview today's limit matches")).ok);
 f.ask('exclude gold from chart learning');assert.equal((await f.run('apply chart setup')).ok,false);
 assert.deepEqual(f.calls,[]);
});
async function studies14(edit,initial='EMA 20/50 and RSI 14',chart=false){
 const f=goalAlerts();
 const start=chart?'preview chart setup: add '+initial+' to silver 1h':'preview prep silver 1h with '+initial;
 assert.ok((await f.run(start)).ok);
 const r=await f.run((chart?'edit chart setup: ':'edit prep studies: ')+edit);
 assert.deepEqual(f.calls,[]);
 const applied=await f.run(chart?'apply chart setup':'apply prep');assert.ok(applied.ok,applied.text);
 return {ok:r.ok,list:f.calls.find(s=>s.do==='ind').list.map(v=>v.t+v.n)};
}
test('exchange unequal sets of explicit indicator periods',async()=>{
 assert.deepEqual(await studies14('swap periods for EMA and RSI'),{ok:true,list:['ema14','rsi20','rsi50']});
});
test('extend an arithmetic series in a chart preview',async()=>{
 assert.deepEqual(await studies14('extend periods for EMA by 2 steps',undefined,true),{ok:true,list:['ema20','ema50','ema80','ema110','rsi14']});
});
test('redistribute periods while holding both endpoints fixed',async()=>{
 assert.deepEqual(await studies14('space periods for EMA into 4 studies','EMA 20/25/50 and RSI 14'),{ok:true,list:['ema20','ema30','ema40','ema50','rsi14']});
});
test('build a geometric study series and reject a skipped existing value',async()=>{
 assert.deepEqual(await studies14('multiply periods for EMA by 2 up to 80','EMA 10/40 and RSI 14'),{ok:true,list:['ema10','ema20','ema40','ema80','rsi14']});
 assert.deepEqual(await studies14('multiply periods for EMA by 2 up to 80'),{ok:false,list:['ema20','ema50','rsi14']});
});
async function retiming14(initial='EMA 20 and RSI 14'){
 const f=goalAlerts();assert.ok((await f.run('preview prep silver 15m with '+initial)).ok);return f;
}
test('rank feasible prep intervals without changing the draft',async()=>{
 const f=await retiming14(),r=await f.run('rank prep intervals by drift');
 assert.match(r.text,/30m • maximum 0 min • total 0 min\n1h • maximum 30 min • total 30 min/);
 assert.deepEqual(f.calls,[]);await f.run('apply prep');assert.deepEqual(f.calls[1].list.map(v=>v.n),[20,14]);
});
test('percentage threshold is relative to each nominal span',async()=>{
 const f=await retiming14();assert.equal((await f.run('retime prep to 1h within 14%')).ok,false);
 assert.ok((await f.run('retime prep to 1h within 15%')).ok);
 await f.run('apply prep');assert.deepEqual(f.calls[1].list.map(v=>v.n),[5,4]);
});
test('one-sided rounding respects the explicit maximum drift',async()=>{
 for(const [mode,n] of [['down',3],['up',4]]){
  const f=await retiming14();const q='retime prep to 1h rounding '+mode+' within ';
  assert.equal((await f.run(q+'29 minutes')).ok,false);assert.ok((await f.run(q+'30 minutes')).ok);
  await f.run('apply prep');assert.deepEqual(f.calls[1].list.map(v=>v.n),[5,n]);
 }
});
test('identify conflicting original periods and keep the original chart',async()=>{
 const f=await retiming14('EMA 19/20 and RSI 14'),r=await f.run('inspect retiming to 1h');
 assert.equal(r.ok,false);assert.match(r.text,/Collision at EMA 5 • original periods 19, 20/);
 await f.run('apply prep');assert.deepEqual(f.calls[1].list.map(v=>v.n),[19,20,14]);
});
async function tour14(){
 const calls=[],env={now:Date.now,load:()=>({}),alerts:()=>[],onDesk:()=>true,snap:()=>'desk',desk:s=>{calls.push(s);return 'OK'},chart:(market,frame)=>{calls.push({market,frame});return 'OK'}};
 const run=q=>T.run(T.plan(q),env);
 await run('compare gold 15m and silver 4h and EURUSD 1h');calls.length=0;
 assert.ok((await run('preview matched markets across daily and 5m and return')).ok);
 return {calls,run,next:()=>run('apply next comparison')};
}
test('move one panel across comparison views with a protected return',async()=>{
 const f=await tour14();assert.equal((await f.run('move panel 2 from comparison view 1 to view 3')).ok,false);
 assert.ok((await f.run('move panel 2 from comparison view 1 to view 2')).ok);assert.deepEqual(f.calls,[]);
 await f.next();await f.next();await f.next();
 assert.deepEqual(f.calls[0].list.map(p=>p.k),['xau','eurusd']);
 assert.deepEqual(f.calls[1].list.at(-1),{k:'xag',tf:'1d'});
 assert.deepEqual(f.calls[2].list.map(p=>p.tf),['15m','4h','1h']);
});
test('exchange comparison panels and restore via undo and redo',async()=>{
 const f=await tour14();assert.ok((await f.run('swap panel 1 in comparison view 1 with panel 2 in view 2')).ok);
 await f.run('undo comparison edit');await f.run('redo comparison edit');await f.next();await f.next();
 assert.deepEqual(f.calls[0].list[0],{k:'xag',tf:'5m'});assert.deepEqual(f.calls[1].list[1],{k:'xau',tf:'1d'});
});
test('split a comparison at an internal boundary only',async()=>{
 const f=await tour14();assert.equal((await f.run('split comparison view 1 after panel 3')).ok,false);
 assert.ok((await f.run('split comparison view 1 after panel 1')).ok);await f.next();await f.next();
 assert.deepEqual(f.calls[0],{market:'xau',frame:'1d'});assert.deepEqual(f.calls[1].list.map(p=>p.k),['xag','eurusd']);
});
test('pack pending views in sequence without packing the return',async()=>{
 const f=await tour14();assert.ok((await f.run('pack comparisons into 2 panels')).ok);
 for(let i=0;i<4;i++)await f.next();
 assert.deepEqual(f.calls.map(s=>s.list.length),[2,2,2,3]);assert.deepEqual(f.calls[1].list.map(p=>p.tf),['1d','5m']);
});
test('diff exact pending pairs and protect the return from comparisons',async()=>{
 const f=await tour14();await f.run('pin original panel 1 to comparisons');
 const r=await f.run('diff comparison views 1 and 2');
 assert.match(r.text,/Both • Gold 15m\nView 1 only • Gold 1d/);assert.match(r.text,/View 2 only • Gold 5m/);
 assert.equal((await f.run('diff comparison views 1 and 3')).ok,false);assert.deepEqual(f.calls,[]);
});
test('queue only differences across two views, preserving originals and splitting at four',async()=>{
 const f=await tour14();await f.run('pin original panel 1 to comparisons');
 assert.ok((await f.run('queue differences between comparison views 2 and 1')).ok);
 await f.next();await f.next();await f.next();
 assert.deepEqual(f.calls[0].list.map(p=>p.tf),['5m','5m','5m','1d']);
 assert.deepEqual(f.calls[1].list.map(p=>p.tf),['1d','1d']);assert.equal(f.calls[2].list[0].tf,'15m');
});
test('comparison gap report counts applied panels without counting the return',async()=>{
 const f=await tour14();await f.next();await f.run('split comparison view 1 after panel 1');await f.run('skip comparison view 1');
 const r=await f.run('show comparison gaps');assert.match(r.text,/Gold • 5m/);assert.doesNotMatch(r.text,/Silver|15m/);assert.equal(f.calls.length,1);
});
test('append missing exact pairs before return and avoid duplicating them',async()=>{
 const f=await tour14();await f.run('split comparison view 1 after panel 1');await f.run('skip comparison view 1');
 assert.ok((await f.run('append missing comparison pairs')).ok);assert.equal((await f.run('append missing comparison pairs')).ok,false);
 for(let i=0;i<4;i++)await f.next();
 assert.deepEqual(f.calls[2],{market:'xau',frame:'1d'});assert.deepEqual(f.calls[3].list.map(p=>p.tf),['15m','4h','1h']);
});
test('comparison switch audit starts at last applied view and includes the return',async()=>{
 const f=await tour14();assert.match((await f.run('audit comparison switches')).text,/positions • 9\nView 1 • 3\nView 2 • 3\nReturn • 3/);
 await f.next();assert.match((await f.run('audit comparison switches')).text,/positions • 6/);assert.equal(f.calls.length,1);
});
test('align markets to original positions without changing intervals or view order',async()=>{
 const f=await tour14();await f.run('swap panel 1 in comparison view 1 with panel 2 in view 2');
 await f.run('swap panel 2 in comparison view 1 with panel 1 in view 2');
 assert.ok((await f.run('align comparison positions')).ok);await f.next();await f.next();
 assert.deepEqual(f.calls.map(s=>s.list.map(p=>p.k)),[['xau','xag','eurusd'],['xau','xag','eurusd']]);
 assert.deepEqual(f.calls[0].list.map(p=>p.tf),['5m','5m','1d']);
});
test('minimize changed panel positions across pending views with undo and a fixed return',async()=>{
 const f=await tour14();assert.ok((await f.run('preview market pairs across daily and 5m and return')).ok);
 assert.ok((await f.run('order comparison views 1, 4, 2, 5, 3 and 6')).ok);
 const cost=async()=>Number((await f.run('audit comparison switches')).text.match(/positions • (\d+)/)[1]);
 const initial=await cost();assert.ok((await f.run('minimize comparison switches')).ok);
 assert.equal(await cost(),initial-4);assert.deepEqual(f.calls,[]);
 await f.run('undo comparison edit');assert.equal(await cost(),initial);
});
test('paired grids show both intervals for each market pair before the next interval',async()=>{
 const f=await tour14();assert.ok((await f.run('preview paired grids across daily, 4h and 5m and return')).ok);
 assert.deepEqual(f.calls,[]);for(let i=0;i<4;i++)await f.next();
 assert.deepEqual(f.calls[0].list.map(p=>p.k+p.tf),['xau1d','xau4h','xag1d','xag4h']);
 assert.deepEqual(f.calls[3].list.map(p=>p.k+p.tf),['xau4h','xau5m','xag4h','xag5m']);
});
test('hold one source panel while the other markets change interval',async()=>{
 const f=await tour14();assert.ok((await f.run('preview reference panel 2 across daily and 5m and return')).ok);
 await f.next();await f.next();await f.next();
 assert.deepEqual(f.calls.map(s=>s.list.map(p=>p.tf)),[['4h','1d','1d'],['4h','5m','5m'],['15m','4h','1h']]);
 assert.equal(f.calls[0].list[0].k,'xag');
});
test('roll four-frame comparisons one interval at a time per market',async()=>{
 const f=await tour14();assert.ok((await f.run('preview rolling windows across weekly, daily, 4h, 1h and 5m')).ok);
 await f.next();await f.next();await f.next();
 assert.deepEqual(f.calls[1].list.map(p=>p.tf),['1d','4h','1h','5m']);
 assert.deepEqual(f.calls[2].list.map(p=>p.k),Array(4).fill('xag'));
});
test('each original interval remains first and large selections split without duplicates',async()=>{
 const f=await tour14();assert.ok((await f.run('preview original panels across daily, 4h, 1h and 5m')).ok);
 await f.next();await f.next();await f.next();
 assert.deepEqual(f.calls.map(s=>s.list.map(p=>p.tf)),[['15m','1d','4h','1h'],['15m','5m'],['4h','1d','1h','5m']]);
});
test('invalid reference and oversized grids clear the previous preview',async()=>{
 for(const q of ['reference panel 9 across daily and 5m','paired grids across weekly, daily, 4h, 1h, 30m, 15m and 5m','rolling windows across daily and 1h']){
  const f=await tour14();assert.equal((await f.run('preview '+q)).ok,false);assert.equal((await f.next()).ok,false);assert.deepEqual(f.calls,[]);
 }
});
async function replay14(command){
 const f=goalAlerts();assert.ok((await f.run('preview replays for chart records 1, 2 and 3')).ok);
 for(const edit of ['add to each replay RSI 14','add to replay 1 EMA 20/50','add to replay 2 EMA 20 and ATR 10',command]){
  const r=await f.run('edit chart setup: '+edit);assert.ok(r.ok,r.text);
 }
 assert.deepEqual(f.calls,[]);
 const rows=[];
 for(let i=0;i<3;i++){
  const start=f.calls.length,r=await f.run('apply next replay');assert.ok(r.ok,r.text);
  const calls=f.calls.slice(start);assert.equal(calls.filter(s=>s.do==='replay'&&!s.off).length,1);
  rows.push(calls.filter(s=>s.do==='ind').flatMap(s=>s.list.map(v=>v.t+v.n)));
 }
 return rows;
}
test('unify exact replay study sets without duplicating shared periods',async()=>{
 assert.deepEqual(await replay14('unify replay studies'),Array(3).fill(['rsi14','ema20','ema50','atr10']));
});
test('retain only exact shared studies across all replay groups',async()=>{
 assert.deepEqual(await replay14('keep shared replay studies'),Array(3).fill(['rsi14']));
});
test('move replay studies into an existing destination and leave the source replay intact',async()=>{
 assert.deepEqual(await replay14('move studies from replay 1 to replay 2'),[[],['rsi14','ema20','atr10','ema50'],['rsi14']]);
});
test('remove a study family across replays without dropping neighboring studies',async()=>{
 assert.deepEqual(await replay14('drop EMA from all replays'),[['rsi14'],['rsi14','atr10'],['rsi14']]);
});
async function dated14(){
 const f=goalAlerts();f.record('xau','15m');f.record('xag','4h');
 const r=await f.run('preview replays for chart records 1, 4, 2 and 5');assert.ok(r.ok,r.text);
 f.edit=q=>f.run('edit chart setup: '+q);
 f.starts=async n=>{
  for(let i=0;i<n;i++){const result=await f.run('apply next replay');assert.ok(result.ok,result.text);}
  return f.calls.filter(s=>s.do==='replay'&&!s.off).map(s=>s.market+s.days);
 };
 return f;
}
test('pending date grid distinguishes complete dates and missing panels',async()=>{
 const f=await dated14(),r=await f.run('check replay grid');
 assert.match(r.text,/2026-12-25 • missing Gold 15m/);assert.match(r.text,/2026-12-28 • missing none/);assert.deepEqual(f.calls,[]);
});
test('inspect calendar gaps without reordering or counting duplicate dates',async()=>{
 const f=await dated14(),r=await f.run('show replay date gaps');
 assert.match(r.text,/2026-12-26 → 2026-12-28 • 2 calendar days/);assert.equal(r.text.split('\n').length,2);
 assert.deepEqual(await f.starts(2),['xag3','xau0']);
});
test('fill replay grid only on request with correct historical offsets',async()=>{
 const f=await dated14();assert.ok((await f.edit('complete replay grid')).ok);assert.deepEqual(f.calls,[]);
 assert.deepEqual(await f.starts(6),['xag3','xau0','xag2','xag0','xau3','xau2']);
});
test('shared dates keep both recorded selections on the complete date',async()=>{
 const f=await dated14();assert.ok((await f.edit('keep shared replay dates')).ok);
 assert.deepEqual(await f.starts(2),['xau0','xag0']);
});
test('group replay charts stably with attached studies',async()=>{
 const f=await dated14();await f.edit('add to replay 2 RSI 14');assert.ok((await f.edit('group replays by chart')).ok);
 assert.deepEqual(await f.starts(4),['xag3','xag2','xag0','xau0']);assert.equal(f.calls.at(-1).list[0].t,'rsi');
});
test('keep newest pending start independently per exact chart',async()=>{
 const f=await dated14();assert.ok((await f.edit('keep latest replay per chart')).ok);
 assert.deepEqual(await f.starts(2),['xag0','xau0']);
});
test('filter inclusive dates and reject impossible boundaries without discarding queue',async()=>{
 const f=await dated14();assert.equal((await f.edit('keep replays between 2026-02-30 and 2026-12-26')).ok,false);
 const r=await f.edit('keep replays between 2026-12-25 and 2026-12-26');assert.ok(r.ok,r.text);
 assert.deepEqual(await f.starts(2),['xag3','xag2']);
});

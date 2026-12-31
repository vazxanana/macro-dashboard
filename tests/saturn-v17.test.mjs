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
 const ctx={document:f.doc={hidden:false,querySelector:q=>q==='dialog[open]'&&f.dialog},window:{AureumPetTasks:T},context:()=>f.shown,chartPage:true,disposed:false,identityReady:true,busy:false,carryKey:'account',status:f.status,input:f.input={value:''},Date:class extends Date{static now(){return f.time}},
 sessionStorage:{getItem:()=>f.raw,setItem:(key,v)=>{if(!f.block)f.raw=v},removeItem:()=>{if(!f.block)f.raw=null}},onDesk:()=>f.ready,
 setTimeout:fn=>{f.time+=100;f.wait?.();fn()},toggle(){},vault:null,clearRecovery(){},working(){},doSteps:(...args)=>f.calls.push(args)};
 const route=source.slice(source.indexOf('  const handoff=chartPage'),source.indexOf('  if(chartPage)handoffGeneration++;'));
 [f.run,f.route]=runInNewContext(code+'\n[carryOn,async q=>{'+route+'return "fallback"}]',ctx);return f;
}
function queued(){
 const f=handoffPage();
 f.raw=JSON.stringify({at:1000,steps:[{do:'charts',list:[{k:'xau',tf:'15m'},{k:'xag',tf:'1h'}]},{do:'ind',list:[{t:'rsi',n:14}]},{do:'layout',save:true},{do:'ask',market:'xau'}]});
 return f;
}
test('map remaining steps to their original positions after several edits',async()=>{
 const f=queued();await f.run('remove saves from');await f.run('stop after step 2 in');
 const raw=f.raw;await f.run('map steps in');assert.match(f.status.textContent,/2. add indicators • original 2/);
 assert.equal(f.raw,raw);assert.deepEqual(f.calls,[]);
 const g=queued();await g.run('remove saves from');await g.run('map steps in');
 assert.match(g.status.textContent,/3. fetch reading • original 4/);
});
test('risk audit identifies a dependent load and repeated save without disclosing names',async()=>{
 const f=handoffPage();f.raw=JSON.stringify({at:1000,steps:[{do:'unmark'},{do:'layout',name:'Secret',save:true},{do:'layout',name:'secret'},{do:'layout',name:'Secret',save:true}]});
 const raw=f.raw;await f.run('audit risks in');
 assert.match(f.status.textContent,/Step 1 • remove marks/);assert.match(f.status.textContent,/follows save 2/);
 assert.match(f.status.textContent,/repeats save 2/);assert.doesNotMatch(f.status.textContent,/secret/i);
 assert.equal(f.raw,raw);assert.deepEqual(f.calls,[]);
});
test('reset multiple handoff cuts as one undoable edit without resuming or renewing',async()=>{
 const f=queued();await f.run('remove readings from');await f.run('remove saves from');f.time+=90000;
 await f.run('reset edits to');const saved=JSON.parse(f.raw);
 assert.equal(saved.at,1000);assert.equal(saved.paused,true);assert.equal(saved.steps.length,4);assert.deepEqual(f.calls,[]);
 await f.run('undo edit to');assert.equal(JSON.parse(f.raw).steps.length,2);
 await f.run('redo edit to');assert.equal(JSON.parse(f.raw).steps.length,4);
});
test('trim before removal without skipping into later saves or applying anything',async()=>{
 const f=handoffPage();f.raw=JSON.stringify({at:1000,steps:[{do:'ind'},{do:'unind'},{do:'layout',save:true}]});
 await f.run('stop before removals in');assert.deepEqual(JSON.parse(f.raw).steps,[{do:'ind'}]);assert.equal(JSON.parse(f.raw).paused,true);
 await f.run('undo edit to');assert.equal(JSON.parse(f.raw).steps.length,3);assert.deepEqual(f.calls,[]);
 const g=handoffPage();g.raw=JSON.stringify({at:1000,steps:[{do:'unmark'}]});const raw=g.raw;
 await g.run('stop before removals in');assert.equal(g.raw,raw);assert.deepEqual(g.calls,[]);
});
test('background tab retains a pending request for an explicit visible resume',async()=>{
 const f=queued(),raw=f.raw;f.doc.hidden=true;await f.run();
 assert.equal(f.raw,raw);assert.match(f.status.textContent,/background/);assert.equal(f.calls.length,0);
 f.doc.hidden=false;await f.run('resume');assert.equal(f.calls.length,1);
});
test('a dialog opening during chart loading prevents handoff consumption',async()=>{
 const f=queued(),raw=f.raw;f.ready=false;f.wait=()=>{f.ready=true;f.dialog=true};
 await f.run('resume');assert.equal(f.raw,raw);assert.match(f.status.textContent,/dialog/);assert.equal(f.calls.length,0);
});
test('draft entered while waiting after a manual resume stays intact',async()=>{
 const f=queued(),raw=f.raw;f.ready=false;f.wait=()=>{f.ready=true;f.input.value='new question'};
 await f.run('resume');assert.equal(f.input.value,'new question');assert.equal(f.raw,raw);assert.equal(f.calls.length,0);
});
test('handoff readiness reports loading, target mismatch and remaining time without execution',async()=>{
 const f=queued();f.raw=JSON.stringify({...JSON.parse(f.raw),target:{market:'xag',frame:'4h'},paused:true});
 const raw=f.raw,q='check readiness of';f.ready=false;await f.run(q);assert.match(f.status.textContent,/loading/);
 f.ready=true;f.time+=30000;f.shown={market:'gold',frame:'4h'};await f.run(q);assert.match(f.status.textContent,/not confirmed.*90s/);
 f.shown.market='silver';await f.run(q);assert.match(f.status.textContent,/Ready for a manual resume/);
 assert.equal(f.raw,raw);assert.deepEqual(f.calls,[]);
});
function readings17(){
 const f=handoffPage(),ask=(market,intent)=>({do:'ask',market,ask:{market,intent,period:'today',key:'private'},requiresChart:true});
 f.raw=JSON.stringify({at:1000,steps:[ask('xau','price'),ask('xag','trend'),ask('xau','news'),{do:'ind',list:[{t:'rsi',n:14}]},ask('xau','levels'),ask('xag','news')]});
 f.ids=()=>JSON.parse(f.raw).steps.map(s=>s.ask?.intent||s.do);return f;
}
test('inspect queued reading types and supported news periods without fetching or revealing private fields',async()=>{
 const f=readings17(),raw=f.raw;await f.run('review readings in');
 assert.match(f.status.textContent,/Step 3 • news • today/);assert.doesNotMatch(f.status.textContent,/private|Step 4/);
 assert.equal(f.raw,raw);assert.deepEqual(f.calls,[]);
});
test('prioritize readings inside each uninterrupted block with reversible original positions',async()=>{
 const f=readings17(),orig=f.ids();await f.run('prioritize news readings in');
 const revised=['news','price','trend','ind','news','levels'];assert.deepEqual(f.ids(),revised);
 await f.run('compare edits to');assert.match(f.status.textContent,/original order now 3, 1, 2, 4, 6, 5/);
 await f.run('map steps in');assert.match(f.status.textContent,/1. fetch reading • original 3/);
 await f.run('undo edit to');assert.deepEqual(f.ids(),orig);await f.run('redo edit to');assert.deepEqual(f.ids(),revised);
 assert.equal(JSON.parse(f.raw).paused,true);assert.deepEqual(f.calls,[]);
});
test('omit one reading type and preserve chart steps and other readings',async()=>{
 const f=readings17();await f.run('skip news readings in');assert.deepEqual(f.ids(),['price','trend','ind','levels']);
 assert.deepEqual(f.calls,[]);await f.run('resume');assert.equal(f.calls[0][0].length,4);
});
test('cap each market independently and reset limits after a chart action',async()=>{
 const f=readings17(),raw=f.raw;await f.run('limit readings per market to 0 in');assert.equal(f.raw,raw);
 await f.run('limit readings per market to 1 in');assert.deepEqual(f.ids(),['price','trend','ind','levels','news']);
 const g=queued(),before=g.raw;await g.run('limit readings per market to 1 in');assert.equal(g.raw,before);
});
test('omit a single selected reading by current position without removing an indicator',async()=>{
 const f=readings17(),raw=f.raw;await f.run('skip reading at step 4 in');assert.equal(f.raw,raw);
 await f.run('skip reading at step 3 in');assert.deepEqual(f.ids(),['price','trend','ind','levels','news']);
 assert.equal(JSON.parse(f.raw).paused,true);assert.deepEqual(f.calls,[]);
});
test('restore one omitted reading without restoring other cuts or bypassing a chart dependency',async()=>{
 const f=readings17();await f.run('skip news readings in');await f.run('restore original reading 6 in');
 assert.deepEqual(f.ids(),['price','trend','ind','levels','news']);await f.run('undo edit to');
 assert.deepEqual(f.ids(),['price','trend','ind','levels']);
 await f.run('stop after step 2 in');const raw=f.raw;await f.run('restore original reading 6 in');
 assert.equal(f.raw,raw);assert.match(f.status.textContent,/Earlier chart steps/);assert.deepEqual(f.calls,[]);
});
test('group readings by first market appearance without moving them across edits',async()=>{
 const f=readings17();await f.run('group readings by market in');
 assert.deepEqual(f.ids(),['price','news','trend','ind','levels','news']);
 await f.run('undo edit to');assert.deepEqual(f.ids(),['price','trend','news','ind','levels','news']);
});
test('remove exact repeated readings but retain different periods and post-edit readings',async()=>{
 const f=readings17(),data=JSON.parse(f.raw),news=data.steps[2];
 data.steps=[news,data.steps[0],news,{...news,ask:{...news.ask,period:'week'}},data.steps[3],news];
 f.raw=JSON.stringify(data);await f.run('deduplicate readings in');
 assert.deepEqual(f.ids(),['news','price','news','ind','news']);assert.equal(JSON.parse(f.raw).steps[2].ask.period,'week');
 assert.deepEqual(f.calls,[]);
});
async function carriedSteps(steps,shown){
 const f=handoffPage();f.raw=JSON.stringify({at:f.time,steps});f.shown=shown;await f.run('resume');
 f.actions=[];
 f.execute=overrides=>T.run(f.calls[0][0],{now:()=>f.time,load:()=>({}),alerts:()=>[],onDesk:()=>true,snap:()=> 'same',
 desk:s=>{f.actions.push(s.do);return 'OK'},...overrides});
 return f;
}
const comparison17={do:'charts',list:[{k:'xau',tf:'15m'},{k:'xag',tf:'1h'}]};
test('missing panel count blocks subsequent changes rather than assuming the requested layout',async()=>{
 const f=await carriedSteps([comparison17,{do:'mark',what:'day'}],{activeChart:1,market:'gold',frame:'15m'});
 const r=await f.execute();assert.equal(r.ok,false);assert.match(r.text,/panel count/);assert.deepEqual(f.actions,['charts']);
});
test('wrong active panel instrument or interval stops a dependent layout write',async()=>{
 for(const frame of ['1h','4h']){
  const f=await carriedSteps([comparison17,{do:'layout',save:true,name:'Test'}],{layout:2,activeChart:2,market:'silver',frame});
  const r=await f.execute();assert.equal(r.ok,frame==='1h');assert.deepEqual(f.actions,frame==='1h'?['charts','layout']:['charts']);
 }
});
test('switching to another valid panel mid-transfer stops subsequent drawings',async()=>{
 const shown={layout:2,activeChart:1,market:'gold',frame:'15m'};
 const f=await carriedSteps([comparison17,{do:'sight',k:'fit',on:true},{do:'mark',what:'day'}],shown);
 const r=await f.execute({desk:s=>{f.actions.push(s.do);if(s.do==='sight')Object.assign(shown,{activeChart:2,market:'silver',frame:'1h'});return 'OK'}});
 assert.match(r.text,/Active panel changed/);assert.deepEqual(f.actions,['charts','sight']);
});
test('final target mismatch prevents false success for the last chart switch',async()=>{
 const f=await carriedSteps([{do:'chart',market:'xag',frame:'4h'}],{market:'gold',frame:'4h'});
 const r=await f.execute({chart:()=> 'OK'});assert.equal(r.ok,false);assert.match(r.text,/last action may have run/);
});
test('interval-only indicator selection recognizes a display name and checks the new interval',async()=>{
 const shown={market:' Gold ',frame:'15m'};
 const f=await carriedSteps([{do:'ind',frame:'1h',list:[{t:'rsi',n:14}]}],shown);
 const r=await f.execute({desk:s=>{f.actions.push(s.do);if(s.do==='charts')shown.frame='1h';return 'OK'}});
 assert.equal(r.ok,true);assert.deepEqual(f.actions,['charts','ind']);
});
const currentIntervals=()=>({do:'charts',list:[{same:true,k:null,tf:'15m'},{same:true,k:null,tf:'1h'}]});
test('same-market comparison sends the original canonical symbol to both panels',async()=>{
 const shown={market:'Silver',layout:2,activeChart:1,frame:'15m'};
 const f=await carriedSteps([currentIntervals()],shown);
 const r=await f.execute({shown:()=> 'gold',desk:s=>{f.actions.push(...s.list.map(x=>x.k));return 'OK'}});
 assert.deepEqual(f.actions,['xag','xag']);assert.equal(r.ok,true);
});
test('wrong interval in an implicit comparison prevents subsequent drawings',async()=>{
 const f=await carriedSteps([currentIntervals(),{do:'mark',what:'day'}],{market:'gold',layout:2,activeChart:2,frame:'15m'});
 const r=await f.execute();assert.equal(r.ok,false);assert.deepEqual(f.actions,['charts']);assert.match(r.text,/active panel/);
});
test('an unrecognized current market blocks interval changes before any controls run',async()=>{
 for(const step of [currentIntervals(),{do:'ind',frame:'1h',list:[{t:'rsi',n:14}]}]){
  const f=await carriedSteps([step],{market:'unknown',frame:'15m'});
  const r=await f.execute();assert.equal(r.ok,false);assert.deepEqual(f.actions,[]);assert.match(r.text,/Choose a market/);
 }
});
function studies17(...steps){
 const f=handoffPage();f.raw=JSON.stringify({at:1000,steps:steps.flatMap(q=>typeof q==='string'?T.plan(q,{}):q)});return f;
}
test('indicator preview shows periods and full clears without echoing unknown fields',async()=>{
 const f=studies17('add SMA 50 and SMA 200',{do:'ind',list:[{t:'private'}]},'remove all indicators');
 const raw=f.raw;await f.run('review indicators in');
 assert.match(f.status.textContent,/SMA 50, SMA 200/);assert.match(f.status.textContent,/remove all indicators/);
 assert.doesNotMatch(f.status.textContent,/private/);assert.equal(f.raw,raw);assert.deepEqual(f.calls,[]);
});
test('indicator conflicts track removals and repeated additions but reset across switches',async()=>{
 const f=studies17('add EMA 20','add EMA 20','remove EMA','add RSI 14','remove all indicators','add MACD',{do:'chart',market:'xau'},'remove MACD');
 await f.run('find indicator conflicts in');assert.match(f.status.textContent,/repeats EMA 20 from step 1/);
 assert.match(f.status.textContent,/may remove EMA 20 from step 2/);assert.match(f.status.textContent,/clears earlier additions • RSI 14/);assert.doesNotMatch(f.status.textContent,/MACD/);assert.deepEqual(f.calls,[]);
});
test('skip a single pending indicator group with undo, preserving chart selectors',async()=>{
 const f=studies17('add RSI 14','add EMA 50',{do:'ind',market:'xag',list:[{t:'macd'}]});
 const orig=JSON.parse(f.raw).steps;await f.run('skip indicator step 2 in');
 assert.deepEqual(JSON.parse(f.raw).steps,[orig[0],orig[2]]);const raw=f.raw;
 await f.run('skip indicator step 2 in');assert.equal(f.raw,raw);await f.run('undo edit to');assert.deepEqual(JSON.parse(f.raw).steps,orig);
});
test('protect indicators removes all explicit deletion steps and pauses before execution',async()=>{
 const f=studies17('remove all indicators','add RSI 14','remove EMA',{do:'mark',what:'day'});
 await f.run('protect existing indicators in');const saved=JSON.parse(f.raw);
 assert.equal(saved.paused,true);assert.deepEqual(saved.steps.map(x=>x.do),['ind','mark']);assert.deepEqual(f.calls,[]);
 const h=studies17('remove RSI',{do:'layout',save:false});const initial=h.raw;await h.run('protect existing indicators in');assert.equal(h.raw,initial);
 const g=studies17('remove all indicators');const raw=g.raw;await g.run('protect existing indicators in');assert.equal(g.raw,raw);
});
test('review panel order and intervals without displaying unresolved strings or starting a transfer',async()=>{
 const f=studies17(comparison17,{do:'charts',list:[{k:'private'}]});const raw=f.raw;
 await f.run('review panels in');assert.match(f.status.textContent,/1. Gold 15m \/ 2. Silver 1h/);
 assert.match(f.status.textContent,/unresolved target/);assert.doesNotMatch(f.status.textContent,/private/);assert.equal(f.raw,raw);assert.deepEqual(f.calls,[]);
});
test('swap whole panels and retain undo across separate reading edits',async()=>{
 const f=studies17({do:'ask',market:'xau'},comparison17);await f.run('swap panels 1 and 2 at step 2 in');
 const swapped=JSON.parse(f.raw);assert.equal(swapped.paused,true);assert.deepEqual(swapped.steps[1].list,[...comparison17.list].reverse());
 await f.run('remove readings from');await f.run('review panels in');assert.match(f.status.textContent,/Step 1 \(edited\) • 1. Silver 1h/);
 await f.run('undo edit to');assert.deepEqual(JSON.parse(f.raw),swapped);await f.run('undo edit to');assert.deepEqual(JSON.parse(f.raw).steps[1],comparison17);
 await f.run('redo edit to');assert.deepEqual(JSON.parse(f.raw),swapped);assert.deepEqual(f.calls,[]);
});
test('drop one panel and apply only the surviving selection on explicit resume',async()=>{
 const f=studies17(comparison17);await f.run('drop panel 1 at step 1 in');
 assert.deepEqual(JSON.parse(f.raw).steps[0].list,[comparison17.list[1]]);assert.deepEqual(f.calls,[]);
 f.shown={layout:1,market:'silver',frame:'1h'};await f.run('resume');let sent;
 const r=await T.run(f.calls[0][0],{now:()=>f.time,load:()=>({}),alerts:()=>[],onDesk:()=>true,snap:()=> 'same',desk:s=>{sent=s;return 'OK'}});
 assert.equal(r.ok,true);assert.equal(JSON.stringify(sent.list),JSON.stringify([comparison17.list[1]]));
 const g=queued(),raw=g.raw;await g.run('drop panel 1 at step 1 in');assert.equal(g.raw,raw);
});
test('retime a comparison panel, refuse duplicate or unsupported intervals and reset changes',async()=>{
 const f=studies17({do:'charts',list:[{k:'xau',tf:'15m'},{k:'xau',tf:'1h'}]});const raw=f.raw;
 for(const tf of ['15m','17h']){await f.run('set panel 2 to '+tf+' at step 1 in');assert.equal(f.raw,raw)}
 await f.run('set panel 2 to 4h at step 1 in');assert.equal(JSON.parse(f.raw).steps[0].list[1].tf,'4h');
 await f.run('compare edits to');assert.match(f.status.textContent,/edited original steps 1/);
 await f.run('reset edits to');assert.deepEqual(JSON.parse(f.raw).steps,JSON.parse(raw).steps);
});
test('replace a panel market without changing its interval or accepting ambiguous market text',async()=>{
 const f=studies17(comparison17);const raw=f.raw;
 await f.run('change panel 1 market to gold and silver at step 1 in');assert.equal(f.raw,raw);
 await f.run('change panel 1 market to nasdaq at step 1 in');const step=JSON.parse(f.raw).steps[0];
 assert.equal(step.market,'nas100');assert.deepEqual(step.list,[{k:'nas100',tf:'15m'},comparison17.list[1]]);
 await f.run('undo edit to');assert.deepEqual(JSON.parse(f.raw).steps,[comparison17]);assert.deepEqual(f.calls,[]);
});
test('append a new market at an explicit interval, enforcing unique panels and four panel limit',async()=>{
 const f=studies17(comparison17);const raw=f.raw;
 for(const pair of ['silver 1h','oil 17h']){await f.run('append panel '+pair+' at step 1 in');assert.equal(f.raw,raw)}
 for(const pair of ['oil 4h','eurusd 15m'])await f.run('append panel '+pair+' at step 1 in');
 const current=f.raw;assert.deepEqual(JSON.parse(current).steps[0].list.slice(2),[{k:'wtico',tf:'4h'},{k:'eurusd',tf:'15m'}]);
 await f.run('append panel gold 1h at step 1 in');assert.equal(f.raw,current);assert.match(f.status.textContent,/four panels/);
});
test('align all market intervals in one undoable edit without collapsing same-market comparisons',async()=>{
 const f=studies17(comparison17);await f.run('align panels to 4h at step 1 in');
 assert.deepEqual(JSON.parse(f.raw).steps[0].list,[{k:'xau',tf:'4h'},{k:'xag',tf:'4h'}]);
 await f.run('undo edit to');assert.deepEqual(JSON.parse(f.raw).steps,[comparison17]);
 const g=studies17({do:'charts',list:[{k:'xau',tf:'15m'},{k:'xau',tf:'1h'}]});const raw=g.raw;
 await g.run('align panels to 4h at step 1 in');assert.equal(g.raw,raw);
});
test('cross two markets by two intervals and run the resulting four-panel comparison only on resume',async()=>{
 const f=studies17(comparison17);await f.run('cross markets and intervals at step 1 in');
 const saved=JSON.parse(f.raw);assert.equal(saved.paused,true);assert.deepEqual(f.calls,[]);
 const expected=[comparison17.list[0],{k:'xau',tf:'1h'},{k:'xag',tf:'15m'},comparison17.list[1]];
 assert.deepEqual(saved.steps[0].list,expected);
 f.shown={layout:4,activeChart:3,market:'silver',frame:'15m'};await f.run('resume');let sent;
 const r=await T.run(f.calls[0][0],{now:()=>f.time,load:()=>({}),alerts:()=>[],onDesk:()=>true,snap:()=> 'same',desk:s=>{sent=s;return 'OK'}});
 assert.equal(r.ok,true);assert.equal(JSON.stringify(sent.list),JSON.stringify(expected));
 const g=queued(),raw=g.raw;await g.run('cross markets and intervals at step 1 in');assert.equal(g.raw,raw);
});
test('omit one indicator in a group without removing the chart selector or other studies',async()=>{
 const step={...T.plan('add SMA 50 and SMA 200',{})[0],market:'xau',frame:'1h'};
 const f=studies17(step);await f.run('omit indicator 1 at step 1 in');
 assert.deepEqual(JSON.parse(f.raw).steps,[{...step,list:[{t:'sma',n:200}]}]);
 const raw=f.raw;await f.run('omit indicator 1 at step 1 in');assert.equal(f.raw,raw);
 await f.run('undo edit to');assert.deepEqual(JSON.parse(f.raw).steps,[step]);assert.deepEqual(f.calls,[]);
});
test('period changes reject unsupported, zero and duplicate lengths before simulated execution',async()=>{
 const g=studies17('add MACD'),initial=g.raw;await g.run('set indicator 1 period to 9 at step 1 in');assert.equal(g.raw,initial);
 const f=studies17('add EMA 20 and EMA 50');const raw=f.raw;
 for(const n of [0,50,1000]){await f.run('set indicator 1 period to '+n+' at step 1 in');assert.equal(f.raw,raw)}
 await f.run('set indicator 1 period to 9 at step 1 in');await f.run('resume');let sent;
 const r=await T.run(f.calls[0][0],{now:()=>f.time,load:()=>({}),alerts:()=>[],onDesk:()=>true,snap:()=> 'same',desk:s=>{sent=s;return 'OK'}});
 assert.equal(r.ok,true);assert.equal(JSON.stringify(sent.list),JSON.stringify([{t:'ema',n:9},{t:'ema',n:50}]));
});
test('append multiple studies with a cap and refuse additions to a removal action',async()=>{
 const f=studies17('add RSI 14','remove EMA');const raw=f.raw;
 await f.run('append indicator atr 14 at step 2 in');assert.equal(f.raw,raw);
 await f.run('append indicator ema 1/2/3/4/5/6/7/8 at step 1 in');assert.equal(f.raw,raw);
 await f.run('append indicator ema 20 and atr 14 at step 1 in');
 const saved=JSON.parse(f.raw);assert.equal(saved.paused,true);assert.deepEqual(saved.steps[0].list,[{t:'rsi',n:14},{t:'ema',n:20},{t:'atr',n:14}]);assert.deepEqual(f.calls,[]);
});
test('convert moving averages preserving lengths and oscillators with independent panel undo',async()=>{
 const f=studies17('add EMA 20 and SMA 50 and RSI 14',comparison17);await f.run('convert averages to wma at step 1 in');
 const saved=JSON.parse(f.raw);assert.deepEqual(saved.steps[0].list,[{t:'wma',n:20},{t:'wma',n:50},{t:'rsi',n:14}]);
 await f.run('drop panel 1 at step 2 in');await f.run('undo edit to');assert.deepEqual(JSON.parse(f.raw),saved);
 const g=studies17('add EMA 20 and SMA 20'),raw=g.raw;await g.run('convert averages to hma at step 1 in');assert.equal(g.raw,raw);
});
test('inspect changed lists shows before and after without leaking layout names or editing storage',async()=>{
 const f=studies17({do:'layout',name:'private',save:true},'add EMA 20',comparison17);
 await f.run('set indicator 1 period to 9 at step 2 in');await f.run('drop panel 1 at step 3 in');
 const raw=f.raw;await f.run('inspect changes in');assert.equal(f.raw,raw);assert.deepEqual(f.calls,[]);
 assert.match(f.status.textContent,/Step 2 • EMA 20 → EMA 9/);assert.match(f.status.textContent,/Gold 15m, Silver 1h → Silver 1h/);assert.doesNotMatch(f.status.textContent,/private/);
});
test('revert just one edited step by current number after cuts without losing later edits',async()=>{
 const f=studies17({do:'ask'},'add EMA 20',comparison17);
 await f.run('set indicator 1 period to 9 at step 2 in');await f.run('remove readings from');await f.run('drop panel 1 at step 2 in');
 await f.run('revert step 1 in');const steps=JSON.parse(f.raw).steps;
 assert.equal(steps[0].list[0].n,20);assert.deepEqual(steps[1].list,[comparison17.list[1]]);
 await f.run('undo edit to');assert.equal(JSON.parse(f.raw).steps[0].list[0].n,9);
});
test('bookmark survives a reset and restores selections as an undoable edit until the handoff changes',async()=>{
 const f=studies17('add EMA 20',comparison17);await f.run('drop panel 1 at step 2 in');await f.run('bookmark edits to');
 const saved=f.raw;await f.run('reset edits to');await f.run('remove readings from');f.time+=10000;
 await f.run('restore bookmark in');assert.equal(f.raw,saved);assert.deepEqual(f.calls,[]);
 await f.run('undo edit to');assert.deepEqual(JSON.parse(f.raw).steps[1],comparison17);
 f.raw=JSON.stringify({at:f.time,steps:[comparison17]});const next=f.raw;
 await f.run('restore bookmark in');assert.equal(f.raw,next);assert.match(f.status.textContent,/No bookmark/);
});
test('preview undo discloses restored removal and save without restoring or revealing layout names',async()=>{
 const f=studies17('add RSI 14','remove all indicators',{do:'layout',name:'private',save:true});
 await f.run('stop before removals in');const saved=f.raw;await f.run('preview undo in');
 assert.match(f.status.textContent,/Restore step 2 • remove indicators/);assert.match(f.status.textContent,/Restore step 3 • save layout/);
 assert.doesNotMatch(f.status.textContent,/private/);assert.equal(f.raw,saved);assert.deepEqual(f.calls,[]);
 await f.run('undo edit to');assert.equal(JSON.parse(f.raw).steps.length,3);
});
test('chart bridge can exist before chart data is ready without consuming the transfer',async()=>{
 const f=queued(),raw=f.raw;f.shown={ready:false};await f.run('resume');
 assert.equal(f.raw,raw);assert.match(f.status.textContent,/still loading/);assert.deepEqual(f.calls,[]);
 f.shown.ready=true;await f.run('resume');assert.equal(f.calls.length,1);
});
test('inspect later invalid panels before performing even the first action',async()=>{
 for(const list of [[],[null],[{k:'unknown'}],[{k:'xau',tf:'17h'}],Array(5).fill({k:'xag'})]){
  const f=studies17('add RSI 14',{do:'charts',list});const raw=f.raw;
  await f.run('check readiness of');assert.match(f.status.textContent,/panel count at step 2/);
  await f.run('resume');assert.deepEqual(f.calls,[]);assert.equal(f.raw,raw);assert.match(f.status.textContent,/Nothing applied/);
 }
});
test('automatic transfers hold full indicator and mark clears for explicit resume',async()=>{
 for(const clear of [{do:'unmark'},{do:'unind',list:null}]){
  const f=studies17('add EMA 20',clear),raw=f.raw;
  await f.run();assert.equal(f.raw,raw);assert.deepEqual(f.calls,[]);assert.match(f.status.textContent,/Step 2 would clear/);
  await f.run('resume');assert.equal(f.calls.length,1);
 }
 const f=studies17('remove RSI');await f.run();assert.equal(f.calls.length,1);
});
test('indicator edits proactively identify downstream saves and screenshots without revealing names',async()=>{
 const f=studies17('add EMA 20',{do:'layout',save:true,name:'private'},{do:'tool',k:'picture'},{do:'layout',save:false},{do:'layout',save:true});
 await f.run('set indicator 1 period to 9 at step 1 in');
 assert.match(f.status.textContent,/save at step 2 and screenshot at step 3/);assert.doesNotMatch(f.status.textContent,/private|step 5/);
 assert.deepEqual(f.calls,[]);assert.equal(JSON.parse(f.raw).paused,true);
});
test('remove screenshots without dropping intervening chart controls or silently redirecting later actions',async()=>{
 const shot={do:'tool',k:'picture',on:true},fit={do:'sight',k:'fit',on:true};
 const f=studies17('add EMA 20',shot,fit,shot);await f.run('remove screenshots from');
 assert.deepEqual(JSON.parse(f.raw).steps.map(s=>s.do),['ind','sight']);assert.deepEqual(f.calls,[]);
 await f.run('resume');const calls=[];
 const r=await T.run(f.calls[0][0],{now:()=>f.time,load:()=>({}),alerts:()=>[],onDesk:()=>true,snap:()=> 'same',desk:s=>{calls.push(s.do);return 'OK'}});
 assert.equal(r.ok,true);assert.deepEqual(calls,['ind','sight']);
 const g=studies17({...shot,market:'xag'},fit),raw=g.raw;
 await g.run('remove screenshots from');assert.equal(g.raw,raw);assert.match(g.status.textContent,/also selects/);
});
test('stop before first save or capture, keeping edits and omitting all dependent steps with undo',async()=>{
 const shot={do:'tool',k:'picture',on:true},save={do:'layout',name:'private',save:true};
 for(const order of [[save,shot],[shot,save]]){
  const f=studies17('add RSI 14',...order,{do:'layout',name:'private',save:false});
  await f.run('set indicator 1 period to 9 at step 1 in');const before=f.raw;
  assert.match(f.status.textContent,/stop before outputs/);
  await f.run('stop before outputs in');const saved=JSON.parse(f.raw);
  assert.equal(saved.paused,true);assert.equal(saved.steps.length,1);assert.equal(saved.steps[0].list[0].n,9);
  await f.run('undo edit to');assert.equal(f.raw,before);assert.deepEqual(f.calls,[]);
 }
 const g=studies17(save,shot),raw=g.raw;await g.run('stop before outputs in');assert.equal(g.raw,raw);
});
const replay17={do:'replay',days:3},exit17={do:'replay',off:true},ask17={do:'ask',ask:{intent:'price',text:'private'}};
test('review replay boundaries and embedded actions without private query content',async()=>{
 const f=studies17(ask17,replay17,'add RSI 14',ask17,exit17,ask17);const raw=f.raw;
 await f.run('review replay in');assert.match(f.status.textContent,/Step 2 • replay 3 days ago/);
 assert.match(f.status.textContent,/Step 3 • add indicators/);assert.match(f.status.textContent,/Step 5 • exit replay/);
 assert.doesNotMatch(f.status.textContent,/private|Step 1|Step 6/);assert.equal(f.raw,raw);
});
test('mixed replay with potentially current readings waits for an explicit resume',async()=>{
 const f=studies17(replay17,ask17);const raw=f.raw;await f.run();
 assert.equal(f.raw,raw);assert.match(f.status.textContent,/step 2.*current data/);assert.deepEqual(f.calls,[]);
 await f.run('resume');assert.equal(f.calls.length,1);
 const g=studies17(replay17,exit17,ask17);await g.run();assert.equal(g.calls.length,1);
});
test('exclude only readings inside multiple replay windows, with undo',async()=>{
 const f=studies17(ask17,replay17,ask17,exit17,ask17,replay17,ask17);
 await f.run('exclude readings during replay in');assert.deepEqual(JSON.parse(f.raw).steps,[ask17,replay17,exit17,ask17,replay17]);
 await f.run('undo edit to');assert.equal(JSON.parse(f.raw).steps.length,7);assert.deepEqual(f.calls,[]);
});
test('retime a replay without stale dates and verify the actual simulated control',async()=>{
 const f=studies17({...replay17,date:'2025-01-01',anchor:'start of last week'},exit17);const raw=f.raw;
 await f.run('set replay at step 2 to 4 days ago in');await f.run('set replay at step 1 to 1000 days ago in');assert.equal(f.raw,raw);
 await f.run('set replay at step 1 to 7 days ago in');assert.deepEqual(JSON.parse(f.raw).steps[0],{do:'replay',days:7});
 await f.run('resume');const sent=[];
 const r=await T.run(f.calls[0][0],{now:()=>f.time,load:()=>({}),alerts:()=>[],onDesk:()=>true,snap:()=> 'same',desk:s=>{sent.push(s);return 'OK'}});
 assert.equal(r.ok,true);assert.equal(sent[0].days,7);assert.equal(sent[1].off,true);
});
const line17={do:'level',price:1234.56},mark17={do:'mark',what:'day',market:'xau',frame:'1h'};
test('drawing inventory distinguishes alert origins, clears and target periods without exposing prices',async()=>{
 const f=studies17(mark17,line17,{...line17,fromAlert:true},{do:'unmark'}),raw=f.raw;
 await f.run('review drawings in');assert.match(f.status.textContent,/previous day • Gold 1h/);
 assert.match(f.status.textContent,/price line/);assert.match(f.status.textContent,/alert level/);assert.match(f.status.textContent,/clear marks/);
 assert.doesNotMatch(f.status.textContent,/1234/);assert.equal(f.raw,raw);assert.deepEqual(f.calls,[]);
});
test('change mark scope while preserving selection and checking actual desk command',async()=>{
 const f=studies17(mark17);await f.run('set marks at step 1 to both in');
 await f.run('inspect changes in');assert.match(f.status.textContent,/previous day → previous day and week/);
 f.shown={market:'gold',frame:'1h'};await f.run('resume');const sent=[];
 const r=await T.run(f.calls[0][0],{now:()=>f.time,load:()=>({}),alerts:()=>[],onDesk:()=>true,snap:()=> 'same',desk:s=>{sent.push(s);return 'OK'}});
 assert.equal(r.ok,true);assert.equal(sent[0].list[0].k,'xau');assert.equal(sent[1].what,'both');assert.equal(sent[1].frame,'1h');
});
test('deduplicate exact line prices within a run, retaining chart switches, alert links and lines after clears',async()=>{
 const other={...line17,price:1234.5601},switchLine={...line17,market:'xag'},alert={...line17,fromAlert:true},clear={do:'unmark'};
 const f=studies17(line17,other,line17,switchLine,line17,alert,line17,clear,line17);
 await f.run('deduplicate levels in');assert.deepEqual(JSON.parse(f.raw).steps,[line17,other,switchLine,alert,line17,clear,line17]);
 await f.run('undo edit to');assert.equal(JSON.parse(f.raw).steps.length,9);
});
test('skip an individual pending drawing while protecting target changes, linked alerts and clear commands',async()=>{
 const f=studies17(mark17,line17,{...line17,fromAlert:true},{do:'unmark'}),raw=f.raw;
 for(const n of [1,3,4]){await f.run('skip drawing at step '+n+' in');assert.equal(f.raw,raw)}
 await f.run('skip drawing at step 2 in');const saved=JSON.parse(f.raw);
 assert.equal(saved.paused,true);assert.deepEqual(saved.steps,[mark17,{...line17,fromAlert:true},{do:'unmark'}]);assert.deepEqual(f.calls,[]);
});
test('implicit chart setup stops after market, interval or focus drift before a dependent drawing',async()=>{
 for(const change of [{market:'silver'},{frame:'4h'},{activeChart:2},{layout:1}]){
  const shown={market:'gold',frame:'15m',layout:2,activeChart:1};
  const f=await carriedSteps([{do:'sight',k:'fit',on:true},{do:'mark',what:'week'}],shown);
  const r=await f.execute({desk:s=>{f.actions.push(s.do);Object.assign(shown,change);return 'OK'}});
  assert.deepEqual(f.actions,['sight']);assert.match(r.text,/active chart changed/);
 }
});
test('auto warning shows both replay data and all clears so a resume cannot obscure another risk',async()=>{
 const f=studies17(replay17,ask17,{do:'unmark'},'remove all indicators');
 await f.run();assert.match(f.status.textContent,/current data.*Step 3 would clear chart marks.*Step 4 would clear all indicators/);
 assert.deepEqual(f.calls,[]);assert.doesNotMatch(f.status.textContent,/private/);
});
test('repeated saves to a single layout pause auto execution without exposing the name',async()=>{
 const save=name=>({do:'layout',save:true,name});
 const f=studies17(save('Private'),line17,save(' private '));await f.run();
 assert.match(f.status.textContent,/Step 3 may overwrite the layout saved at step 1/);assert.doesNotMatch(f.status.textContent,/private/i);assert.deepEqual(f.calls,[]);
 await f.run('resume');assert.equal(f.calls.length,1);
 const g=studies17(save('first'),save('second'));await g.run();assert.equal(g.calls.length,1);
});
test('invalid drawing blocks earlier actions and identifies the failing step without raw values',async()=>{
 for(const bad of [{do:'level',price:-1},{do:'level',price:'private'},{do:'mark',what:'private'}]){
  const f=studies17('add EMA 20',bad),raw=f.raw;
  for(const mode of ['check readiness of','resume']){
   await f.run(mode);assert.match(f.status.textContent,/drawing at step 2/);assert.doesNotMatch(f.status.textContent,/private/);
   assert.equal(f.raw,raw);assert.deepEqual(f.calls,[]);
  }
 }
});
const save17=name=>({do:'layout',save:true,name}),load17={do:'layout',name:'private'};
test('trace the setup preceding a save since its last load without leaking values and names',async()=>{
 const f=studies17('add RSI 14',load17,ask17,line17,{do:'tool',k:'picture'},save17('secret')),raw=f.raw;
 await f.run('trace save at step 6 in');
 assert.match(f.status.textContent,/Step 2 • load layout/);assert.match(f.status.textContent,/Step 4 • draw levels/);
 assert.doesNotMatch(f.status.textContent,/private|secret|1234|Step [135]/);assert.equal(f.raw,raw);assert.deepEqual(f.calls,[]);
});
test('skip just one layout write and verify execution sends the retained save only',async()=>{
 const f=studies17(save17('first'),line17,save17('second'));await f.run('skip save at step 1 in');
 assert.equal(JSON.parse(f.raw).paused,true);await f.run('resume');const sent=[];
 const r=await T.run(f.calls[0][0],{now:()=>f.time,load:()=>({}),alerts:()=>[],onDesk:()=>true,snap:()=> 'same',desk:s=>{sent.push(s);return 'OK'}});
 assert.equal(r.ok,true);assert.deepEqual(sent.map(s=>s.name||s.do),['level','second']);
 const g=studies17(save17('private'),load17),raw=g.raw;await g.run('skip save at step 1 in');assert.equal(g.raw,raw);
});
test('keep first or last exact layout save independently without merging similar names',async()=>{
 const a=save17('A'),b=save17('a'),steps=[a,b,line17,a,b,mark17,a];
 for(const choice of ['first','last']){
  const f=studies17(...steps);await f.run('keep '+choice+' save per layout in');
  assert.deepEqual(JSON.parse(f.raw).steps,choice==='first'?[a,b,line17,mark17]:[line17,b,mark17,a]);
  await f.run('undo edit to');assert.deepEqual(JSON.parse(f.raw).steps,steps);
 }
});
test('stop before layout replacement retains prior changes and drops all dependent actions',async()=>{
 const f=studies17(line17,save17('private'),load17,mark17);await f.run('stop before layout load in');
 assert.deepEqual(JSON.parse(f.raw).steps,[line17,save17('private')]);await f.run('remove saves from');
 assert.deepEqual(JSON.parse(f.raw).steps,[line17]);assert.deepEqual(f.calls,[]);
 const g=studies17(load17,line17),raw=g.raw;await g.run('stop before layout load in');assert.equal(g.raw,raw);
});
test('review view adjustments reports directions and switch states with step numbers',async()=>{
 const f=studies17('zoom out','reset zoom','show structure','hide mood light',{do:'tool',k:'private'}),raw=f.raw;
 await f.run('review view changes in');assert.match(f.status.textContent,/Step 1 • zoom out.*fit chart.*market structure on.*mood off/s);
 assert.doesNotMatch(f.status.textContent,/private/);assert.equal(f.raw,raw);assert.deepEqual(f.calls,[]);
});
test('keep current zoom omits fit and zoom controls while preserving overlays and refusing target changes',async()=>{
 const f=studies17('zoom in','show structure','reset zoom','zoom out','show traps');await f.run('keep current zoom in');
 assert.deepEqual(JSON.parse(f.raw).steps.map(s=>s.k),['markup','traps']);await f.run('undo edit to');assert.equal(JSON.parse(f.raw).steps.length,5);
 const g=studies17({do:'sight',k:'fit',on:true,market:'xag'},line17),raw=g.raw;await g.run('keep current zoom in');assert.equal(g.raw,raw);
});
test('simplify switch groups preserves states captured between switches and only executes retained controls',async()=>{
 const f=studies17('show traps','hide mood light','hide traps',save17('private'),'show traps','hide traps','show traps');
 await f.run('simplify switches in');await f.run('resume');const sent=[];
 const r=await T.run(f.calls[0][0],{now:()=>f.time,load:()=>({}),alerts:()=>[],onDesk:()=>true,snap:()=> 'same',desk:s=>{sent.push([s.k||s.do,s.on]);return 'OK'}});
 assert.equal(r.ok,true);assert.deepEqual(sent,[['mood',false],['traps',false],['layout',undefined],['traps',true]]);
});
test('cap consecutive zoom steps separately after direction changes and other commands',async()=>{
 const f=studies17('zoom in','zoom in','zoom out','zoom out','reset zoom','zoom out','zoom out');const raw=f.raw;
 await f.run('limit zoom runs to 0 in');assert.equal(f.raw,raw);
 await f.run('limit zoom runs to 1 in');const saved=JSON.parse(f.raw);
 assert.deepEqual(saved.steps.map(s=>[s.k,s.on]),[['zoom',true],['zoom',false],['fit',true],['zoom',false]]);assert.equal(saved.paused,true);
 await f.run('undo edit to');assert.deepEqual(JSON.parse(f.raw).steps,JSON.parse(raw).steps);
});
test('handoff help reflects actual pending tools and available local history',async()=>{
 const f=queued();await f.route('help with chart handoff');
 assert.match(f.status.textContent,/review panels in chart handoff/);assert.doesNotMatch(f.status.textContent,/undo|replay/);
 await f.route('remove readings from chart handoff');await f.route('help with chart handoff');
 assert.match(f.status.textContent,/preview undo/);assert.doesNotMatch(f.status.textContent,/review readings/);assert.deepEqual(f.calls,[]);
});
test('explain a step traces the selecting chart and output dependencies up to the next switch',async()=>{
 const f=studies17(comparison17,'add EMA 20',save17('private'),{do:'tool',k:'picture'},mark17,save17('secret')),raw=f.raw;
 await f.route('explain step 2 in chart handoff');assert.match(f.status.textContent,/after step 1.*save 3, screenshot 4/);
 assert.doesNotMatch(f.status.textContent,/save 6|private|secret/);assert.equal(f.raw,raw);assert.deepEqual(f.calls,[]);
});
test('infer the only indicator addition or ask for step numbers instead of guessing',async()=>{
 const f=studies17(line17,'add EMA 20');await f.route('Set indicator 1 period to 9 in chart handoff.');
 assert.equal(JSON.parse(f.raw).steps[1].list[0].n,9);assert.equal(JSON.parse(f.raw).paused,true);
 const g=studies17('add RSI 14',line17,'add EMA 20'),raw=g.raw;
 await g.route('append indicator ATR 14 in chart handoff');assert.equal(g.raw,raw);assert.match(g.status.textContent,/1, 3/);assert.deepEqual(g.calls,[]);
});
test('an unrecognized transfer command stays local, leaving the draft editable and preventing fallback',async()=>{
 const f=queued(),raw=f.raw;f.input.value='resum chart handoff';
 assert.equal(await f.route(f.input.value),undefined);assert.match(f.status.textContent,/Nothing applied/);
 assert.equal(f.input.value,'resum chart handoff');assert.equal(f.raw,raw);assert.deepEqual(f.calls,[]);
 assert.equal(await f.route('search my notes for chart handoff'),'fallback');
});
test('panel coverage identifies missing combinations and repeated slots without changing the grid',async()=>{
 const f=studies17({do:'charts',list:[...comparison17.list,comparison17.list[0]]}),raw=f.raw;
 await f.route('check panel coverage in chart handoff');assert.match(f.status.textContent,/missing Gold 1h, Silver 15m.*duplicate panels 3/);
 assert.equal(f.raw,raw);assert.deepEqual(f.calls,[]);
});
test('retime by market name only if a unique panel matches',async()=>{
 const f=studies17(comparison17);await f.route('set Silver panel to 4h at step 1 in chart handoff');
 assert.equal(JSON.parse(f.raw).steps[0].list[1].tf,'4h');
 await f.route('cross markets and intervals at step 1 in chart handoff');const raw=f.raw;
 await f.route('set silver panel to 1h at step 1 in chart handoff');assert.equal(f.raw,raw);assert.match(f.status.textContent,/3, 4/);
});
test('pin implicit charts to current market before focus changes and verify the executed comparison',async()=>{
 const f=studies17(currentIntervals());f.shown={market:'gold',ready:false};const raw=f.raw;
 await f.route('pin current market at step 1 in chart handoff');assert.equal(f.raw,raw);
 f.shown.ready=true;await f.route('pin current market at step 1 in chart handoff');assert.equal(JSON.parse(f.raw).paused,true);
 f.shown.market='silver';await f.route('resume chart handoff');let sent;
 const r=await T.run(f.calls[0][0],{now:()=>f.time,load:()=>({}),alerts:()=>[],onDesk:()=>true,snap:()=> 'same',desk:s=>{sent=s;Object.assign(f.shown,{market:'gold',frame:'1h',activeChart:2,layout:2});return 'OK'}});
 assert.equal(r.ok,true);assert.equal(sent.list.map(x=>x.k).join(','),'xau,xau');
});
test('sort by interval duration preserving paired markets and original order for ties',async()=>{
 const list=[{k:'xag',tf:'1d'},{k:'xau',tf:'4h'},{k:'xag',tf:'4h'},{k:'xau',tf:'15m'}];
 const f=studies17({do:'charts',list});await f.route('sort panels by interval at step 1 in chart handoff');
 assert.deepEqual(JSON.parse(f.raw).steps[0].list,[list[3],list[1],list[2],list[0]]);
 await f.route('undo edit to chart handoff');assert.deepEqual(JSON.parse(f.raw).steps[0].list,list);
});
test('compare planned reading coverage across markets without queries, separating news periods',async()=>{
 const f=readings17(),data=JSON.parse(f.raw);data.steps[5].ask.period='tomorrow';f.raw=JSON.stringify(data);const raw=f.raw;
 await f.route('check reading coverage in chart handoff');
 assert.match(f.status.textContent,/Gold • price, news today, levels • missing trend, news tomorrow/);
 assert.match(f.status.textContent,/Silver • trend, news tomorrow • missing price, news today, levels/);
 assert.doesNotMatch(f.status.textContent,/private/);assert.equal(f.raw,raw);assert.deepEqual(f.calls,[]);
});
test('lead with a named market separately in each reading block and preserve chart positions',async()=>{
 const f=readings17(),raw=f.raw;await f.route('lead with gold and silver readings in chart handoff');assert.equal(f.raw,raw);
 await f.route('lead with silver readings in chart handoff');assert.deepEqual(f.ids(),['trend','price','news','ind','news','levels']);
 await f.route('undo edit to chart handoff');assert.deepEqual(JSON.parse(f.raw).steps,JSON.parse(raw).steps);
});
test('round robin unequal market groups retains within-market order and original ids',async()=>{
 const f=readings17(),data=JSON.parse(f.raw);data.steps=[0,2,4,1,5].map(i=>data.steps[i]);f.raw=JSON.stringify(data);
 await f.route('alternate markets in chart handoff');assert.deepEqual(f.ids(),['price','trend','news','news','levels']);
 await f.route('compare edits to chart handoff');assert.match(f.status.textContent,/original order now 1, 4, 2, 5, 3/);
});
test('stop before any action if the reading market contradicts its envelope and resume after removing it',async()=>{
 const f=studies17(line17,{do:'ask',market:'xau',ask:{market:'xag',intent:'price'}});const raw=f.raw;
 await f.route('check readiness of chart handoff');assert.match(f.status.textContent,/Conflicting markets for reading step 2/);
 await f.route('resume chart handoff');assert.equal(f.raw,raw);assert.deepEqual(f.calls,[]);
 await f.route('skip reading at step 2 in chart handoff');await f.route('resume chart handoff');assert.equal(f.calls[0][0].length,1);
});
function panelReadings17(){
 const read=(market,intent,period)=>({do:'ask',market,ask:{intent,market,period,key:'private'}});
 return studies17(comparison17,read('xag','news','today'),read('wtico','trend'),read('xau','price'),read('xag','price'),read('xau','news','tomorrow'),mark17,read('wtico','price'));
}
test('match panel readings by market without attributing readings after the next chart action',async()=>{
 const f=panelReadings17(),raw=f.raw;await f.route('match readings to panels at step 1 in chart handoff');
 assert.match(f.status.textContent,/Panel 1 • Gold 15m • price, news tomorrow/);
 assert.match(f.status.textContent,/Panel 2 • Silver 1h • news today, price/);
 assert.match(f.status.textContent,/Other markets at steps 3\n/);assert.doesNotMatch(f.status.textContent,/private/);assert.equal(f.raw,raw);
});
test('sort a reading block by displayed panel order, keeping outside markets last and other blocks intact',async()=>{
 const f=panelReadings17();await f.route('order readings by panels at step 1 in chart handoff');
 assert.deepEqual(JSON.parse(f.raw).steps.map(s=>s.ask?.market||s.do),['charts','xau','xau','xag','xag','wtico','mark','wtico']);
 await f.route('compare edits to chart handoff');assert.match(f.status.textContent,/1, 4, 6, 2, 5, 3, 7, 8/);
});
test('keep panel markets removes only unrelated readings in the selected block, with undo',async()=>{
 const f=panelReadings17(),old=JSON.parse(f.raw);await f.route('keep panel markets at step 1 in chart handoff');
 const saved=JSON.parse(f.raw);assert.equal(saved.paused,true);assert.deepEqual(saved.steps,old.steps.filter((_,i)=>i!==2));
 await f.route('undo edit to chart handoff');assert.deepEqual(JSON.parse(f.raw).steps,old.steps);assert.deepEqual(f.calls,[]);
});
test('retain only comparable reading types and news periods, refusing an empty intersection',async()=>{
 const f=panelReadings17(),old=JSON.parse(f.raw);await f.route('keep shared readings at step 1 in chart handoff');
 assert.deepEqual(JSON.parse(f.raw).steps,old.steps.filter((_,i)=>[0,3,4,6,7].includes(i)));
 const g=studies17(comparison17,old.steps[1],old.steps[5]),raw=g.raw;
 await g.route('keep shared readings at step 1 in chart handoff');assert.equal(g.raw,raw);assert.match(g.status.textContent,/No reading type/);
});
test('review omitted action types by original step without exposing private names',async()=>{
 const f=studies17(line17,save17('private'),ask17);await f.run('stop after step 1 in');const raw=f.raw;
 await f.route('review omitted steps in chart handoff');assert.match(f.status.textContent,/Original 2 • save layout\nOriginal 3 • fetch reading/);
 assert.doesNotMatch(f.status.textContent,/private/);assert.equal(f.raw,raw);
});
test('preview bookmark reports restored outputs and edited steps without touching undo or storage',async()=>{
 const f=studies17('add RSI 14',save17('private'));await f.run('bookmark edits to');await f.run('remove saves from');
 await f.run('set indicator 1 period to 9 in');const raw=f.raw;await f.route('preview bookmark in chart handoff');
 assert.match(f.status.textContent,/Revert step 1.*Restore step 2 • save layout/s);assert.doesNotMatch(f.status.textContent,/private/);
 assert.equal(f.raw,raw);await f.run('undo edit to');assert.equal(JSON.parse(f.raw).steps.length,1);
});
test('multi-edit undo and redo preserve intermediate states and reject oversized requests atomically',async()=>{
 const f=queued(),initial=JSON.parse(f.raw).steps;await f.run('remove saves from');const one=f.raw;
 await f.run('remove readings from');const two=f.raw;await f.run('skip indicator step 2 in');const three=f.raw;
 await f.route('undo 4 edits to chart handoff');assert.equal(f.raw,three);
 await f.route('undo 3 edits to chart handoff');assert.deepEqual(JSON.parse(f.raw).steps,initial);
 await f.run('redo edit to');assert.equal(f.raw,one);await f.route('redo 2 edits to chart handoff');assert.equal(f.raw,three);
 await f.run('undo edit to');assert.equal(f.raw,two);assert.deepEqual(f.calls,[]);
});
test('recover just one bookmarked group by current position after a cut without reverting another group',async()=>{
 const f=studies17(ask17,'add EMA 20',mark17);await f.run('set indicator 1 period to 9 in');await f.run('bookmark edits to');
 await f.run('remove readings from');await f.run('set indicator 1 period to 50 in');await f.run('set marks at step 2 to weekly in');
 await f.route('restore step 1 from bookmark in chart handoff');const saved=JSON.parse(f.raw);
 assert.equal(saved.steps[0].list[0].n,9);assert.equal(saved.steps[1].what,'week');assert.equal(saved.paused,true);assert.deepEqual(f.calls,[]);
 await f.run('undo edit to');assert.equal(JSON.parse(f.raw).steps[0].list[0].n,50);
});
async function rejected17(actions,pattern){
 for(const action of actions){
  const f=studies17(line17,action),raw=f.raw;
  for(const mode of ['check readiness of','resume']){
   await f.route(mode+' chart handoff');assert.match(f.status.textContent,pattern);assert.doesNotMatch(f.status.textContent,/private/);
   assert.equal(f.raw,raw);assert.deepEqual(f.calls,[]);
  }
 }
}
test('preflight direct chart targets on later actions before drawing the first line',async()=>{
 await rejected17([{do:'chart',market:'private'}, {...mark17,frame:'45h'}],/chart market or interval at step 2/);
});
test('preflight rejects unavailable tools and incomplete zoom directions before earlier writes',async()=>{
 await rejected17([{do:'tool',k:'private'},{do:'sight',k:'zoom'},{do:'tool',k:'ghost',on:'off'}],/chart control at step 2/);
});
test('preflight replay dates and recover with a new start before applying actions',async()=>{
 await rejected17([{do:'replay',days:-1},{do:'replay',date:'2026-02-31'},{do:'replay',days:1000}],/replay date at step 2/);
 const f=studies17(line17,{do:'replay',days:-1});await f.route('set replay at step 2 to 3 days ago in chart handoff');
 await f.route('resume chart handoff');assert.equal(f.calls[0][0][1].days,3);
});
test('preflight rejects malformed indicator lists and ambiguous clears',async()=>{
 await rejected17([{do:'ind'},{do:'ind',list:[{t:'private'}]},{do:'unind',list:[]},{do:'ind',list:[{t:'ema',n:0}]},{do:'unind'}],/indicator settings at step 2/);
});
const grid17={do:'charts',list:[{k:'xau',tf:'15m'},{k:'xau',tf:'1h'},{k:'xag',tf:'15m'},{k:'xag',tf:'1h'}]};
test('transpose four panel positions and keep the diagonal fixed',async()=>{
 const f=studies17(grid17);await f.route('transpose grid at step 1 in chart handoff');
 assert.deepEqual(JSON.parse(f.raw).steps[0].list,[0,2,1,3].map(i=>grid17.list[i]));
 const g=studies17(comparison17),raw=g.raw;await g.route('transpose grid at step 1 in chart handoff');assert.equal(g.raw,raw);
});
test('deduplicate explicit panels preserving same-market alternate intervals and first-seen order',async()=>{
 const f=studies17({do:'charts',list:[0,1,0,1].map(i=>grid17.list[i])});
 await f.route('deduplicate panels at step 1 in chart handoff');assert.deepEqual(JSON.parse(f.raw).steps[0].list,grid17.list.slice(0,2));
 await f.route('undo edit to chart handoff');assert.equal(JSON.parse(f.raw).steps[0].list.length,4);
});
test('isolate all panels for one named market and execute exactly those intervals',async()=>{
 const f=studies17(grid17),raw=f.raw;await f.route('keep only oil panels at step 1 in chart handoff');assert.equal(f.raw,raw);
 await f.route('keep only silver panels at step 1 in chart handoff');assert.equal(JSON.parse(f.raw).paused,true);
 f.shown={market:'silver',frame:'15m',layout:2,activeChart:1};await f.route('resume chart handoff');let sent;
 const r=await T.run(f.calls[0][0],{now:()=>f.time,load:()=>({}),alerts:()=>[],onDesk:()=>true,snap:()=> 'same',desk:s=>{sent=s;return 'OK'}});
 assert.equal(r.ok,true);assert.equal(JSON.stringify(sent.list),JSON.stringify(grid17.list.slice(2)));
});
test('a replacement handoff arriving during execution stops older actions without consuming the new request',async()=>{
 const f=await carriedSteps([line17,save17('private')],{market:'gold',frame:'15m'});
 const next=JSON.stringify({at:f.time,steps:[mark17]});
 const r=await f.execute({desk:s=>{f.actions.push(s.do);f.raw=next;return 'OK'}});
 assert.match(r.text,/new chart handoff/);assert.deepEqual(f.actions,['level']);assert.equal(f.raw,next);
});
test('line continuation verifies its own original chart and interval before drawing',async()=>{
 for(const frame of ['15m','1h']){
  const f=await carriedSteps([{...line17,continuation:{market:'xau',frame:'15m'}}],{market:'gold',frame});
  const r=await f.execute();assert.equal(r.ok,frame==='15m');assert.deepEqual(f.actions,frame==='15m'?['level']:[]);
 }
});
test('explicit market match does not allow switching between identical panels before a save',async()=>{
 const shown={market:'gold',frame:'15m',layout:2,activeChart:1};
 const f=await carriedSteps([{do:'chart',market:'xau',frame:'15m'},line17,save17('private')],shown);
 const r=await f.execute({chart:()=> 'OK',desk:s=>{f.actions.push(s.do);shown.activeChart=2;return 'OK'}});
 assert.match(r.text,/active chart changed/);assert.deepEqual(f.actions,['level']);
});

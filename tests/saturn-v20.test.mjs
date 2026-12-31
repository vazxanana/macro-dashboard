import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {runInNewContext} from 'node:vm';
const src20=readFileSync(new URL('../assets/global-companion.js',import.meta.url),'utf8');
function review20(){
 const runs=[],ui={summary:'Gold 1h',now:0,busy:false,disposed:false,identityReady:true,chartPage:true,buttons:{},shortcuts:{append(b){ui.buttons[b.label]=b}},ask(q){ui.asked=q},reviewControls:{append(b){ui.buttons[b.label]=b}},element:(tag,cls,label)=>({label,setAttribute(){}}),reviewFacts:{},status:{},panel:{hidden:false},document:{body:null,activeElement:null},reviewBox:{append(){},contains(){return false}},input:{value:'',focus(){}},approveBacktest:{focus(){}},cancelBacktest:{},working(v){ui.busy=v},message(){},moods:null,lastTask:'',Date:{now:()=>ui.now},window:{AureumPageCompanion:{prepareBacktest(){const summary=ui.summary;return {summary,run(){runs.push(summary);return 'Done'}}}}},runs};
 runInNewContext(src20.slice(src20.indexOf(' const refreshBacktest='),src20.indexOf(' function chartReport(q)'))+'\nstageBacktest();this.notes=reviewNotes;this.clear=clearBacktest;this.refresh=refreshBacktest.onclick;this.run=approveBacktest.onclick;',ui);
 return ui;
}
test('Refresh reads updated setup without launching',()=>{const u=review20();u.summary='Silver 4h';u.refresh();assert.equal(u.reviewFacts.textContent,u.summary);assert.deepEqual(u.runs,[])});
test('Changed chart requires another review before launch',async()=>{const u=review20();u.summary='Oil 1d';await u.run();assert.deepEqual(u.runs,[]);assert.match(u.status.textContent,/changed/);await u.run();assert.deepEqual(u.runs,['Oil 1d'])});
test('Old approval expires and can be reviewed again',async()=>{const u=review20();u.now=300000;await u.run();assert.match(u.status.textContent,/expired/);assert.deepEqual(u.runs,[]);await u.run();assert.equal(u.runs.length,1)});
test('Unsent correction prevents backtest and stays intact',async()=>{const u=review20();u.input.value='use 4h';await u.run();assert.equal(u.input.value,'use 4h');assert.deepEqual(u.runs,[]);u.input.value='';await u.run();assert.equal(u.runs.length,1)});
test('Incomplete chart setup invalidates previous review',async()=>{const u=review20();u.summary=' ';await u.run();assert.equal(u.reviewBox.hidden,true);assert.equal(u.reviewFacts.textContent,'');u.summary='Gold 1h';await u.run();assert.deepEqual(u.runs,[])});
function delayed20(){
 const u=review20();u.messages=[];u.message=(_,v)=>u.messages.push(v);
 u.window.AureumPageCompanion.prepareBacktest=()=>({summary:u.summary,run:()=>new Promise((resolve,reject)=>{u.resolve=resolve;u.reject=reject})});u.refresh();return u;
}
test('Late success and error stay out of a restored page',async()=>{for(const key of ['resolve','reject']){const u=delayed20(),p=u.run();u.clear();u.status.textContent='Restored';u[key]('old');await p;assert.equal(u.status.textContent,'Restored');assert.deepEqual(u.messages,[]);assert.equal(u.busy,false)}});
test('Replaced chart connection cannot present stale results',async()=>{const u=delayed20(),p=u.run();u.window.AureumPageCompanion={};u.resolve('old');await p;assert.deepEqual(u.messages,[]);assert.match(u.status.textContent,/connection changed/)});
test('Blank results guide recovery without retrying',async()=>{const u=delayed20(),p=u.run();u.resolve('  ');await p;assert.match(u.lastTask,/Check the last/);assert.match(u.status.textContent,/not completed/)});
test('Completion identifies reviewed setup after movement',async()=>{const u=delayed20(),p=u.run();u.summary='Oil';u.resolve('done');await p;assert.match(u.status.textContent,/Gold 1h/)});
test('Chart focus survives asynchronous completion',async()=>{const u=delayed20(),p=u.run();let focused=false;u.input.focus=()=>focused=true;u.document.activeElement={id:'chart'};u.resolve('done');await p;assert.equal(focused,false)});
test('Escape cancels review in place, respecting composition',async()=>{const u=review20();let stopped=false;const key={key:'Escape',isComposing:true,preventDefault(){},stopPropagation(){stopped=true}};u.reviewBox.onkeydown(key);assert.equal(u.reviewBox.hidden,false);key.isComposing=false;u.reviewBox.onkeydown(key);assert.ok(stopped);await u.run();assert.deepEqual(u.runs,[]);assert.match(u.status.textContent,/cancelled/)});
function reports20(){
 const u=review20();u.calls=[];u.window.AureumPageCompanion.readReport=topic=>{u.calls.push(topic);return topic==='candles'?'350 bars':'Prior run on Oil'};
 u.click=label=>u.buttons[label].onclick();return u;
}
test('Review can inspect current coverage without approving or resetting expiry',async()=>{const u=reports20();u.now=299999;u.click('Check candle coverage');assert.match(u.notes.get('candles').textContent,/350 bars/);u.now++;await u.run();assert.deepEqual(u.runs,[]);assert.match(u.status.textContent,/expired/)});
test('Prior result stays separate from current setup and coverage',()=>{const u=reports20();u.click('Check candle coverage');u.click('Inspect last result');assert.match(u.notes.get('backtest').textContent,/Prior run on Oil/);assert.match(u.notes.get('candles').textContent,/350 bars/);assert.equal(u.reviewFacts.textContent,'Gold 1h');assert.deepEqual(u.runs,[])});
test('Clear reports preserves the reviewed setup and draft',async()=>{const u=reports20();u.click('Inspect last result');u.input.value='later';u.click('Clear review reports');assert.equal(u.notes.get('backtest').textContent,'');assert.equal(u.input.value,'later');u.input.value='';await u.run();assert.equal(u.runs.length,1)});
test('Review shortcut protects typed chart instructions',()=>{const u=reports20();u.input.value='switch to 4h';u.click('Review chart backtest');assert.equal(u.asked,undefined);assert.equal(u.input.value,'switch to 4h');u.input.value='';u.click('Review chart backtest');assert.equal(u.asked,'Review chart backtest setup')});
test('Reports cannot cross changed setups or retain failed reads',()=>{const u=reports20();u.click('Inspect last result');u.summary='Oil';u.click('Check candle coverage');assert.deepEqual(u.calls,['backtest']);assert.equal(u.notes.get('backtest').textContent,'');u.window.AureumPageCompanion.readReport=()=>{throw Error('remote')};u.click('Inspect last result');assert.match(u.notes.get('backtest').textContent,/unavailable/);u.clear();assert.equal(u.notes.get('backtest').textContent,'')});
import {createRequire} from 'node:module';
const T20=createRequire(import.meta.url)('../assets/pet-tasks.js');
async function select20(target,base='compare gold 15m and 1h vs silver 1h and 4h',tail=''){
 const calls=[],steps=T20.plan(base+' then keep panels '+target+tail);
 const result=await T20.run(steps,{now:()=>1000,load:()=>({}),alerts:()=>[],onDesk:()=>true,snap:()=> 'fixed',desk:s=>{calls.push(s);return 'OK'},ask:s=>{calls.push(s);return 'Reading available'}});
 return {calls,result,steps};
}
for(const [target,expected] of [
 ['at intervals shared by all markets',['xau:1h','xag:1h']],
 ['at unshared intervals',['xau:15m','xag:4h']],
 ['at the shortest interval per market',['xau:15m','xag:1h']],
 ['at the longest interval per market',['xau:1h','xag:4h']],
 ['for multi-interval markets',['xau:15m','xau:1h']]
])test('Keep panels '+target,async()=>{
 const u=await select20(target,target.startsWith('for')?'compare gold 15m and 1h vs silver 1h vs oil 4h':undefined,' then show trend for panel 2');
 assert.equal(u.result.ok,true,JSON.stringify(u));assert.deepEqual(u.calls[1].list.map(x=>x.k+':'+x.tf),expected);assert.equal(u.calls[2].market,expected[1].split(':')[0]);
});
test('No shared interval stops before opening any panels',async()=>{const u=await select20('at intervals shared by all markets','compare gold 1h vs oil 4h vs silver 1h');assert.equal(u.result.ok,false);assert.deepEqual(u.calls,[])});
async function transform20(action,base='compare gold 15m and 1h vs silver 1h'){
 const calls=[],steps=T20.plan(base+' then '+action+' then show trend for panel 2');
 const result=await T20.run(steps,{now:()=>1000,load:()=>({}),alerts:()=>[],onDesk:()=>true,snap:()=> 'fixed',desk:s=>{calls.push(s);return 'OK'},ask:s=>{calls.push(s);return 'Reading available'}});
 return {calls,result,steps};
}
for(const [action,base,expected] of [
 ['fill missing market interval pairs',undefined,['xau:15m','xau:1h','xag:1h','xag:15m']],
 ['align each market to panel 1',undefined,['xau:15m','xag:15m']],
 ['mirror panel 1 market intervals for silver','compare gold 15m and 1h',['xau:15m','xau:1h','xag:15m','xag:1h']],
 ['swap intervals of panels 1 and 2','compare gold 15m vs silver 1h',['xau:1h','xag:15m']],
 ['expand panel 2 across displayed intervals','compare gold 15m vs silver 1h',['xau:15m','xag:1h','xag:15m']]
])test(action,async()=>{
 const u=await transform20(action,base);assert.equal(u.result.ok,true,JSON.stringify(u));assert.deepEqual(u.calls[1].list.map(x=>x.k+':'+x.tf),expected);assert.equal(u.calls[2].market,expected[1].split(':')[0]);
});
test('Reject unsafe or impossible transformations before page changes',async()=>{
 for(const [action,base] of [['fill missing market interval pairs','compare gold 15m vs silver 1h vs oil 4h'],['align each market to panel 5'],['mirror panel 1 market intervals for silver'],['swap intervals of panels 1 and 3'],['expand panel 1 across displayed intervals'],['mirror panel 1 market intervals for oil and buy gold']]){
 const u=await transform20(action,base);assert.equal(u.result.ok,false,action);assert.deepEqual(u.calls,[]);}
});
const base20='compare gold 15m vs silver 1h vs oil 4h vs gold 1h';
for(const [action,expected] of [
 ['keep panels 3 and 1 then isolate panel 1 then undo grid change',['wtico:4h','xau:15m']],
 ['keep panels 3 and 1 then undo grid change then redo grid change',['wtico:4h','xau:15m']],
 ['show price for panels 4 and 1 then keep recently read panels',['xau:1h','xau:15m']],
 ['show trend for panels 1 and 3 then exclude recently read panels',['xag:1h','xau:1h']],
 ['show levels for panels 3 and 2 then prioritize recently read panels',['wtico:4h','xag:1h','xau:15m','xau:1h']]
])test(action,async()=>{
 const u=await transform20(action,base20);assert.equal(u.result.ok,true,JSON.stringify(u));assert.deepEqual(u.calls.at(-2).list.map(x=>x.k+':'+x.tf),expected);assert.equal(u.calls.at(-1).market,expected[1].split(':')[0]);
});
test('Reject stale selections and invalid redo branches before execution',async()=>{
 for(const a of ['undo grid change','keep panels 1 and 2 then undo grid change then keep panels 2 and 3 then redo grid change','show price for panel 2 then keep panels 2 and 3 then keep recently read panels','show price for each market then exclude recently read panels','isolate panel 1 with RSI 14 then undo grid change']){
 const u=await transform20(a,base20);assert.equal(u.result.ok,false,a);assert.deepEqual(u.calls,[]);}
});
async function study20(rule,base='gold 1h and 15m vs silver 4h and 1h'){
 const calls=[],env={now:()=>1000,load:()=>({}),alerts:()=>[],onDesk:()=>true,snap:()=>JSON.stringify(calls),desk:s=>{calls.push(s);return 'OK'}};
 const run=q=>T20.run(T20.plan(q),env);
 const preview=await run('preview comparison studies: '+base+' using '+rule);
 assert.deepEqual(calls,[]);return {calls,run,preview};
}
for(const [rule,lengths] of [
 ['EMA spanning 24 nominal hours',[24,96,6,24]],
 ['EMA 9/20 by market order',[9,9,20,20]],
 ['EMA 9/20 by interval rank per market',[20,9,20,9]],
 ['EMA 9 for panels between 15m and 1h plus EMA 20 for remaining charts',[9,9,20,9]],
 ['EMA 9 for panels with same market as panel 3 plus EMA 20 for remaining charts',[20,20,9,9]],
 ['EMA 9 for panels with same interval as panel 1 plus EMA 20 for remaining charts',[9,20,20,9]],
 ['EMA 9 for panels at intervals shared by all markets plus EMA 20 for remaining charts',[9,20,20,9]]
])test(rule,async()=>{
 const u=await study20(rule);assert.ok(u.preview.ok,u.preview.text);
 for(let i=0;i<4;i++)assert.ok((await u.run('apply next chart step')).ok);
 assert.deepEqual(u.calls.filter(x=>x.do==='ind').map(x=>x.list[0].n),lengths);
});
test('Reject partial bars, oversized periods, unbalanced groups and missing references',async()=>{
 for(const rule of ['EMA spanning 5 nominal hours','EMA spanning 500 nominal hours','EMA 9/20/30 by market order','EMA 9/20/30 by interval rank per market','EMA 9 for panels with same market as panel 5'])assert.equal((await study20(rule)).preview.ok,false,rule);
});

function reminder20(extra=true,skip=false){
 const mem=new Map(),store=()=>({getItem:k=>mem.get(k),setItem:(k,v)=>mem.set(k,v),removeItem:k=>mem.delete(k)});
 const f={now:new Date(2026,10,1,12).getTime(),calls:[]},b=T20.brain('local',store,store,()=>f.now);
 const env={now:()=>f.now,load:()=>({}),alerts:()=>[],onDesk:()=>true,snap:()=>JSON.stringify(f.calls),desk:s=>{f.calls.push(s);return 'OK'}};
 const open=()=>b.observe([{do:'chart',market:'xau',frame:'1h'}],{ok:true});
 f.ask=q=>b.respond(q);f.run=q=>T20.run(f.ask(q)?.steps||T20.plan(q),env);
 for(const q of ['learn my habits','enable chart mistake reminders','when I rush, remind me to check my checklist','add goal private target','link chart for goal 1 to gold 1h','add goal other','link chart for goal 2 to gold 4h'])f.ask(q);
 open();f.now+=31*86400000;
 for(let i=0;i<4;i++){if(skip&&i===2)f.now+=3*86400000;open();if(extra&&i!==1)b.observe([{do:'chart',market:'xau',frame:'4h'}]);f.ask('log mistake rush');if(i%2===0)f.ask('worked on goal 1');f.now+=86400000;}
 assert.match(open(),/review chart reminder/);return f;
}
test('Reminder spacing reflects calendar gaps privately',()=>{
 const r=reminder20(true,true).ask('review chart reminder spacing');assert.ok(r.private);assert.match(r.text,/run lasted 2 days.*spacing was 4 calendar days.*match was 1 day ago/);assert.doesNotMatch(r.text,/rush|private|checklist/);
});
for(const [kind,days] of [['longest run',[2,1]],['largest gap',[6,2]],['interval contrast 4h',[6,1]],['progress contrast for goal 1',[2,1]]])test('Replay reminder '+kind,async()=>{
 const f=reminder20(true,true);assert.ok((await f.run('preview chart reminder '+kind)).ok);assert.deepEqual(f.calls,[]);
 for(let i=0;i<2;i++)assert.ok((await f.run('apply next replay')).ok);
 assert.deepEqual(f.calls.filter(s=>s.do==='replay'&&!s.off).map(s=>s.days),days);assert.doesNotMatch(JSON.stringify(f.calls),/rush|private|checklist/);
});
test('Contrasts need evidence and current permission',async()=>{
 const f=reminder20(false);for(const q of ['largest gap','interval contrast 4h','progress contrast for goal 2'])assert.equal(f.ask('preview chart reminder '+q).steps,undefined);
 assert.ok((await f.run('preview chart reminder progress contrast for goal 1')).ok);f.ask('unlink chart for goal 1');assert.equal((await f.run('apply next replay')).ok,false);assert.deepEqual(f.calls,[]);
});
async function panelHint20(both=false,mode=''){
 const mem=new Map(),store=()=>({getItem:k=>mem.get(k),setItem:(k,v)=>mem.set(k,v),removeItem:k=>mem.delete(k)});
 const f={now:new Date(2026,11,1,12).getTime(),calls:[]},b=T20.brain('local',store,store,()=>f.now);
 const env={now:()=>f.now,load:()=>({}),alerts:()=>[],onDesk:()=>true,snap:()=>JSON.stringify(f.calls),desk:s=>{f.calls.push(s);return 'OK'}};
 f.ask=q=>b.respond(q);f.run=q=>T20.run(f.ask(q)?.steps||T20.plan(q),env);
 for(const q of ['learn my habits','enable chart mistake reminders','when I rush, remind me to check my checklist'])f.ask(q);
 const steps=T20.plan('compare silver 4h vs gold 1h');
 for(let i=0;i<4;i++){b.observe(both?steps:[{do:'chart',market:'xau',frame:'1h'}],{ok:true});f.ask('log mistake rush');f.now+=86400000;}
 if(mode)f.ask(mode);
 f.open=async()=>b.observe(steps,await T20.run(steps,env));f.hint=await f.open();return f;
}
test('Direct comparison offers one private hint only for a newly eligible chart',async()=>{
 const f=await panelHint20();assert.match(f.hint,/review chart reminder/);assert.doesNotMatch(f.hint,/gold|rush|checklist/i);assert.match(f.ask('explain chart reminder').text,/Gold 1h/);assert.equal(await f.open(),undefined);
 assert.equal((await panelHint20(true,'skip chart mistake reminders today')).hint,undefined);
});
test('Multiple reminders offer a private list without defaulting to one',async()=>{
 const f=await panelHint20(true);assert.match(f.hint,/list panel reminders/);assert.doesNotMatch(f.ask('review chart reminder').text,/checklist/);
 const r=f.ask('list panel reminders');assert.ok(r.private);assert.match(r.text,/Panel 1.*4h\nPanel 2.*1h/);assert.doesNotMatch(r.text,/rush|checklist/);
});
test('Panel selection binds follow-ups and preserves original deadline',async()=>{
 const f=await panelHint20(true);f.now+=119999;assert.doesNotMatch(f.ask('review reminder for panel 3').text,/checklist/);assert.match(f.ask('review reminder for panel 2').text,/checklist/);assert.match(f.ask('explain chart reminder').text,/Gold 1h/);
 f.now++;assert.doesNotMatch(f.ask('review reminder for panel 1').text,/checklist/);
});
test('Bulk dismissal closes panel choices and blocks staged replay',async()=>{
 const f=await panelHint20(true);f.ask('review reminder for panel 2');assert.ok((await f.run('preview chart reminder replays')).ok);
 f.ask('dismiss panel reminders');assert.match(f.ask('list panel reminders').text,/No current/);assert.equal((await f.run('apply next replay')).ok,false);assert.equal(f.calls.length,1);
});
test('Compare evidence without disclosing labels or selecting a reminder',async()=>{
 const f=await panelHint20(true),r=f.ask('compare panel reminder evidence');assert.ok(r.private);assert.match(r.text,/Panel 1.*4 of 4.*\nPanel 2.*4 of 4.*\n.*: 4/);assert.doesNotMatch(r.text,/checklist|rush/);assert.doesNotMatch(f.ask('review chart reminder').text,/checklist/);
});
test('Panel goals use exact market and interval without titles',async()=>{
 const f=await panelHint20(true);f.ask('add goal private target');f.ask('link chart for goal 1 to gold 1h');
 const r=f.ask('review panel reminder goals');assert.ok(r.private);assert.match(r.text,/Panel 1.*no linked goals\nPanel 2.*linked goals 1/);assert.doesNotMatch(r.text,/private|target|rush/);
});
test('Next reminder skips reviewed panels and stops at end',async()=>{
 const f=await panelHint20(true);f.ask('review reminder for panel 2');assert.match(f.ask('review next panel reminder').text,/Panel 1/);assert.match(f.ask('review next panel reminder').text,/All current/);
});
test('Dismiss just one panel and leave the other available',async()=>{
 const f=await panelHint20(true);f.ask('dismiss reminder for panel 1');assert.doesNotMatch(f.ask('list panel reminders').text,/Panel 1/);assert.match(f.ask('review next panel reminder').text,/Panel 2/);
});
test('Replay latest shared date in panel order with per-step validation',async()=>{
 const f=await panelHint20(true),q='preview shared panel reminder replay';
 assert.doesNotMatch(JSON.stringify(f.ask(q).steps),/checklist|rush/);assert.ok((await f.run(q)).ok);assert.equal(f.calls.length,1);
 for(let i=0;i<2;i++)assert.ok((await f.run('apply next replay')).ok);
 assert.deepEqual(f.calls.filter(x=>x.do==='replay'&&!x.off).map(x=>[x.market,x.days]),[['xag',1],['xau',1]]);
 const g=await panelHint20(true);assert.ok((await g.run(q)).ok);g.ask('dismiss reminder for panel 1');assert.equal((await g.run('apply next replay')).ok,false);assert.equal(g.calls.length,1);
});

function notes20(){
 const data=new Map(),disk={getItem:k=>data.get(k),setItem:(k,v)=>data.set(k,v),removeItem:k=>data.delete(k)};
 const f={now:new Date(2026,11,1,12).getTime(),calls:[],allowed:true};
 const b=T20.brain('local',()=>disk,()=>disk,()=>f.now);
 f.say=q=>b.respond(q);f.record=(market='xau',frame='1h')=>b.observe([{do:'chart',market,frame}],{ok:true});
 f.say('learn my habits');f.compare=()=>b.observe(T20.plan('compare silver 4h vs gold 1h'),{ok:true});
 const reader=T20.sourceReader({clock:()=>f.now,storage:()=>disk,allowed:()=>f.allowed,resolve:q=>b.referenceSubject(q),paint:v=>f.view=v,
 lookup:async req=>{f.calls.push(req.prompt);if(f.fail)throw Error('offline');return {references:[{file:'Synthetic',excerpt:req.prompt+' synthetic.',offset:0}]};}});
 f.command=async q=>{assert.ok(reader.handle(q));await new Promise(r=>setImmediate(r));return f.view};
 f.edit=async q=>{assert.ok(reader.handle(q+' in my notes search'));await new Promise(r=>setImmediate(r));return f.view};
 f.ask=async q=>{assert.ok(reader.handle('check my notes for '+q));await new Promise(r=>setImmediate(r));};
 return f;
}
function panelNotes20(){
 const f=notes20();f.say('enable chart mistake reminders');f.say('when I rush, remind me to check my checklist');
 for(let i=0;i<3;i++){f.compare();f.say('log mistake rush');f.now+=86400000;}
 f.compare();return f;
}
test('Library uses one panel without opening the saved response',async()=>{
 const f=panelNotes20();await f.ask('trend on reminder panel 2');f.say('dismiss reminder for panel 2');await f.ask('trend on reminder panel 2');assert.deepEqual(f.calls,['gold 1h trend']);
});
test('Library combines eligible reminder charts without personal labels and respects expiry',async()=>{
 const f=panelNotes20();await f.ask('levels on all reminder panels');f.now+=120000;await f.ask('levels on all reminder panels');assert.deepEqual(f.calls,['silver 4h and gold 1h levels']);
});
test('Search prior calendar day only when unique',async()=>{
 const f=notes20();f.record();f.now+=86400000;f.say('log mistake private lapse');await f.ask('chart the day before mistake 1');f.say('pause learning');await f.ask('chart the day before mistake 1');assert.deepEqual(f.calls,['gold 1h']);
});
test('Require repeated next-day chart after private goal progress',async()=>{
 const f=notes20();f.say('add goal private target');for(let i=0;i<2;i++){f.say('worked on goal 1');f.now+=86400000;f.record();await f.ask('chart after progress for goal 1');}assert.deepEqual(f.calls,['gold 1h']);
});
test('Linked chart companion needs repeated co-occurrence and no tie',async()=>{
 const f=notes20();f.say('add goal private target');f.say('link chart for goal 1 to gold 1h');
 for(let i=0;i<2;i++){f.compare();f.now+=86400000;}await f.ask('news on companion chart for goal 1');f.say('unlink chart for goal 1');await f.ask('news on companion chart for goal 1');assert.deepEqual(f.calls,['silver 4h news']);
});
test('Group lookup cannot replace a single chart filter',async()=>{
 const f=panelNotes20();await f.ask('gold 1h trend');await f.edit('use all reminder panels');assert.deepEqual(f.calls,['gold 1h trend']);
});
for(const [action,expected] of [
 ['set chart 3 to interval of chart 1','gold 15m and gold 1h and silver 15m'],
 ['align markets to chart 1','gold 15m and silver 15m'],
 ['mirror chart 3 intervals for eurusd','gold 15m and gold 1h and silver 1h and eurusd 1h'],
 ['fill missing chart pairs','gold 15m and gold 1h and silver 1h and silver 15m'],
 ['keep shared intervals','gold 1h and silver 1h'],
 ['keep shortest chart per market','gold 15m and silver 1h'],
 ['keep longest chart per market','gold 1h and silver 1h']
])test('Private search edit and undo '+action,async()=>{
 const f=notes20(),base='london gold 15m and gold 1h and silver 1h trend';
 await f.ask(base);await f.edit(action);assert.equal(f.calls[1],'london '+expected+' trend');await f.edit('undo edit');assert.equal(f.calls.at(-1),base);
});
test('Reject duplicate, oversized and unknown source edits before lookup',async()=>{
 const f=notes20();await f.ask('gold 15m and gold 1h and silver 4h trend');
 for(const q of ['fill missing chart pairs','keep shared intervals','align markets to chart 9','set chart 1 to interval of chart 2','mirror chart 1 intervals for silver','mirror chart 3 intervals for unsupported'])await f.edit(q);
 assert.equal(f.calls.length,1);
});

async function evidence20(query,wrong,right){
 let view;
 const reader=T20.sourceReader({clock:Date.now,storage:()=>({getItem:()=>null}),allowed:()=>true,paint:v=>view=v,
 lookup:async()=>({references:[{file:'Swapped',excerpt:wrong,offset:0},{file:'Matched',excerpt:right,offset:0}]})});
 assert.ok(reader.handle('check my notes for '+query));await new Promise(r=>setImmediate(r));
 assert.equal(view.rows?.length,1,JSON.stringify(view));assert.match(JSON.stringify(view.rows),/Matched/);
}
test('Energy chart comparison edits keep Brent separate from WTI',async()=>{
 const f=notes20();await f.ask('Brent crude oil 1h and natural gas 4h trend');await f.edit('mirror chart 1 intervals for oil');assert.equal(f.calls[1],'brent 1h and natgas 4h and oil 1h trend');
 await evidence20('WTI oil 1h and Brent 4h','Brent crude oil 1h and WTI 4h','Brent 4h and WTICO 1h');
});
test('Regional index chart filters support multiword references',async()=>{
 const f=notes20();await f.ask('Dow Jones 1h and DAX 4h and Nikkei 225 1h trend');await f.edit('align markets to chart 2');assert.equal(f.calls[1],'us30 4h and de40 4h and jp225 4h trend');
 await evidence20('Dow 1h and DAX 4h','US30 4h and GER40 1h','DE40 4h and US30 1h');
});
for(const [a,b] of [['EMA 9 crosses above EMA 20','EMA 9 crosses below EMA 20'],['price above SMA 50','price below SMA 50'],['price from 10 to 11','price from 11 to 10']]){
 test('Keep chart-specific evidence for '+a,async()=>evidence20('gold 1h '+a+' and silver 4h '+b,'gold 1h '+b+' and silver 4h '+a,'silver 4h '+b+' and gold 1h '+a));
}
for(const [a,b] of [
 ['before 09:30 UTC','after 10:30 UTC'],
 ['before London open','after New York close'],
 ['RSI between 40 and 50','RSI between 50 and 60'],
 ['gap of 5 points','gap of 10 ticks'],
 ['not bullish','not bearish']
])test('Bind Library clause to chart for '+a,async()=>evidence20('gold 1h '+a+' and silver 4h '+b,'gold 1h '+b+' and silver 4h '+a,'silver 4h '+b+' and gold 1h '+a));
test('Keep explicit time zone offsets attached to panels',async()=>evidence20('gold 1h at 09:30 UTC+1 and silver 4h at 09:30 UTC+2','gold 1h at 09:30 UTC+2 and silver 4h at 09:30 UTC+1','silver 4h at 09:30 UTC+2 and gold 1h at 09:30 UTC+1'));

function site20(here='/pro'){
 const src=readFileSync(new URL('../assets/global-companion.js',import.meta.url),'utf8');
 const code=src.slice(src.indexOf('const pages='),src.indexOf('function displayContext('))+src.slice(src.indexOf(' let pendingDeparture='),src.indexOf(' async function doSteps('));
 const f={visits:[],timers:[],links:[],status:{}};
 f.link=(pathname,blocked='')=>f.links.push({origin:'local',pathname,closest:q=>blocked&&q.includes(blocked)?{}:null,getClientRects:()=>[{}]});
 f.link('/pro');f.link('/markets');f.link('/toolbox');
 const ctx={disposed:false,identityReady:true,busy:false,document:{querySelectorAll:()=>f.links,hidden:false},getComputedStyle:()=>({visibility:'visible'}),
 location:{origin:'local',href:'local'+here,pathname:here,assign:t=>f.visits.push(t)},setTimeout:fn=>f.timers.push(fn),
 element:(tag,c,textContent)=>({textContent,remove(){}}),feedback:{append(){}},clearRecovery:()=>{},input:{value:''},status:f.status,petWorld:{canGo:path=>path!==f.denied}};
 f.choose=runInNewContext(code+'\nsiteChoices',ctx);return f;
}
test('Ordered site links skip unavailable neighbors without wrapping',()=>{
 for(const [way,target] of [['next','/markets'],['previous','/toolbox']]){
 const f=site20();assert.ok(f.choose('open '+way+' available site link in toolbox, live, charts, chronos and markets'));f.timers[0]();assert.deepEqual(f.visits,[target]);}
 const f=site20();f.choose('open next available site link in markets and charts');assert.deepEqual(f.timers,[]);
});
test('Ordered preview handles route aliases and an emerging closer destination cancels departure',()=>{
 const f=site20('/charts-pro.html');const q=' next available site link in charts, live and markets';
 f.choose('preview'+q);assert.match(f.status.textContent,/markets/);assert.deepEqual(f.timers,[]);
 f.choose('open'+q);f.link('/live');f.timers[0]();assert.deepEqual(f.visits,[]);
});
test('Other page selection recognizes legacy chart paths',()=>{
 const f=site20('/charts');f.choose('open first other available site link from charts and toolbox');f.timers[0]();assert.deepEqual(f.visits,['/toolbox']);
});
test('Require one companion route and recheck when last option disappears',()=>{
 const f=site20();f.choose('open site link markets if available with any of live and toolbox');f.denied='/toolbox';f.timers[0]();assert.deepEqual(f.visits,[]);
 const g=site20();g.choose('open site link markets if available with any of live and toolbox');g.timers[0]();assert.deepEqual(g.visits,['/markets']);
});
test('Fallback requires all named alternatives to remain unavailable',()=>{
 const f=site20();f.choose('open site link toolbox only if live and chronos are unavailable');f.link('/live');f.timers[0]();assert.deepEqual(f.visits,[]);
});
test('Check prerequisite availability without scheduling a departure',()=>{
 const f=site20();f.choose('preview site link markets if available with toolbox');assert.match(f.status.textContent,/markets/);assert.deepEqual(f.timers,[]);
});

function departure20(hidden=false){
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
 f.doc=doc;f.emit=(type,event={})=>(['pagehide','hashchange','popstate','beforeprint'].includes(type)?win:doc).handlers.get(type)?.(event);
 f.finish=()=>{f.timers[0]();assert.equal(doc.handlers.size+win.handlers.size,0)};
 return f;
}
test('Native validation failure leaves the invalid form visible',()=>{
 const f=departure20();f.emit('invalid',{isTrusted:true,get target(){throw Error('private')}});f.finish();assert.deepEqual(f.visits,[]);assert.match(f.status.textContent,/correct/);
});
test('Print preview cancels even a held departure',()=>{
 const f=departure20();f.buttons[0].onclick();f.emit('beforeprint');f.buttons[0].onclick();f.finish();assert.deepEqual(f.visits,[]);assert.equal(f.raw,null);
});
test('Fullscreen transitions override pending navigation',()=>{
 const f=departure20();f.emit('fullscreenchange');f.finish();assert.deepEqual(f.visits,[]);assert.match(f.status.textContent,/fullscreen/);
});
test('Entering an editor pauses without reading its value or moving focus',()=>{
 const f=departure20();f.emit('focusin',{isTrusted:true,target:{isContentEditable:true,get value(){throw Error('private')}}});f.timers[0]();assert.deepEqual(f.visits,[]);assert.match(f.buttons[0].textContent,/Continue/);f.buttons[0].onclick();f.finish();assert.deepEqual(f.visits,['/pro']);
});
test('Starting a chart drag holds navigation until explicitly continued',()=>{
 const f=departure20();f.emit('pointerdown',{button:0,isTrusted:true,composedPath:()=>[{matches:q=>q==='canvas'}]});f.timers[0]();assert.deepEqual(f.visits,[]);f.buttons[0].onclick();f.finish();assert.deepEqual(f.visits,['/pro']);
});
test('File picker label cancels pending departure without reading file names',()=>{
 const f=departure20();f.emit('click',{button:0,isTrusted:true,target:{closest:q=>q==='label'?{control:{type:'file',get files(){throw Error('private')}}}:null}});f.finish();assert.deepEqual(f.visits,[]);assert.match(f.status.textContent,/choose files/);
});
async function picks20(){
 const f={time:new Date(2026,11,26,12).getTime(),allowed:['/#journal','/#profile']};
 const env={now:()=>f.time,load:()=>({}),alerts:()=>[],onDesk:()=>true,snap:()=> 'grid',desk:()=> 'OK',canGo:k=>f.allowed.includes(k)};
 f.run=q=>T20.run(T20.plan(q),env);
 await f.run('number available pages from journal and profile');await f.run('preview first available page pick 1 and 2');return f;
}
test('Promote a numbered destination and recheck before departure',async()=>{
 const f=await picks20();assert.equal((await f.run('promote page pick 2 in preview')).go,null);
 const r=await f.run('open previewed page pick');assert.equal(r.go,'/#profile');f.allowed.pop();assert.equal(r.departureReady(),false);
});
test('Remove a preferred destination without renumbering picks',async()=>{
 const f=await picks20();assert.match((await f.run('remove page pick 1 from preview')).text,/2. profile/);assert.equal((await f.run('open previewed page pick')).go,'/#profile');
});
test('Append a fallback and check changed priority at confirmation',async()=>{
 const f=await picks20();await f.run('preview first available page pick 1');f.allowed.shift();assert.match((await f.run('append page pick 2 to preview')).text,/First available • profile/);f.allowed.unshift('/#journal');assert.equal((await f.run('open previewed page pick')).go,null);
});
test('Undo and redo preserve chart protection after edits',async()=>{
 const f=await picks20();await f.run('promote page pick 2 in preview');await f.run('protect previewed page pick');
 assert.match((await f.run('undo page pick edits')).text,/First available • journal/);assert.match((await f.run('redo page pick edits')).text,/First available • profile/);
 await f.run('preview chart setup: add RSI 14');assert.equal((await f.run('open previewed page pick')).go,null);
});
test('Reset priority in one reversible edit without extending deadline',async()=>{
 const f=await picks20();await f.run('promote page pick 2 in preview');await f.run('remove page pick 1 from preview');f.time+=119999;
 assert.match((await f.run('reset page pick edits')).text,/1. journal, 2. profile/);assert.match((await f.run('undo page pick edits')).text,/First available • profile/);
 f.time++;assert.equal((await f.run('open previewed page pick')).go,null);
});
test('Invalid removal cannot leave a previous destination armed',async()=>{
 const f=await picks20();await f.run('remove page pick 2 from preview');assert.equal((await f.run('remove page pick 1 from preview')).ok,false);assert.equal((await f.run('open previewed page pick')).go,null);
});
test('Refresh changed priority keeps original deadline and guard',async()=>{
 const f=await picks20();await f.run('protect previewed page pick');f.allowed.shift();f.time+=119999;
 assert.match((await f.run('refresh page pick preview')).text,/profile/);await f.run('preview chart setup: add RSI 14');assert.equal((await f.run('open previewed page pick')).go,null);
 f.time++;assert.equal((await f.run('refresh page pick preview')).ok,false);
});
test('Readiness checks blocked priority and remaining time without navigating',async()=>{
 const f=await picks20();f.allowed.shift();f.time+=35000;const r=await f.run('check page pick readiness');assert.equal(r.go,null);assert.match(r.text,/85 seconds left\nBlocked.*Refresh/);
});
test('Forget history keeps priority as new reset baseline',async()=>{
 const f=await picks20();await f.run('promote page pick 2 in preview');await f.run('forget page pick edits');assert.equal((await f.run('undo page pick edits')).ok,false);
 await f.run('remove page pick 2 from preview');assert.match((await f.run('reset page pick edits')).text,/First available • profile/);
});
test('Keep available choices freezes narrowed list with undo',async()=>{
 const f=await picks20();f.allowed.pop();await f.run('keep available page picks in preview');f.allowed.push('/#profile');
 assert.doesNotMatch((await f.run('review page pick priority')).text,/profile/);assert.match((await f.run('undo page pick edits')).text,/profile/);
});
test('Named prerequisite survives edits and late access loss',async()=>{
 const f=await picks20();await f.run('require page pick 2 before leaving');await f.run('remove page pick 2 from preview');
 const r=await f.run('open previewed page pick');assert.equal(r.go,'/#journal');assert.equal(r.departureReady(),true);f.allowed.pop();assert.equal(r.departureReady(),false);
});
test('Fallback minimum blocks confirmation until access returns',async()=>{
 const f=await picks20();await f.run('require 1 available fallback before leaving');f.allowed.pop();assert.equal((await f.run('open previewed page pick')).go,null);
 f.allowed.push('/#profile');const r=await f.run('open previewed page pick');assert.equal(r.go,'/#journal');f.allowed.pop();assert.equal(r.departureReady(),false);
});
test('Require multiple numbered pages through final departure',async()=>{
 const f=await picks20();await f.run('require page picks 1 and 2 before leaving');const r=await f.run('open previewed page pick');assert.equal(r.departureReady(),true);f.allowed.pop();assert.equal(r.departureReady(),false);
});
test('Clear route requirements leaves chart protection in place',async()=>{
 const f=await picks20();await f.run('protect previewed page pick');await f.run('require page pick 2 before leaving');f.allowed.pop();assert.match((await f.run('clear page pick requirements')).text,/Ready for confirmation/);await f.run('preview chart setup: add RSI 14');assert.equal((await f.run('open previewed page pick')).go,null);
});
test('Compare priority order with original without executing',async()=>{
 const f=await picks20();await f.run('remove page pick 1 from preview');const r=await f.run('compare page pick edits');assert.equal(r.go,null);assert.match(r.text,/journal • removed\nprofile • moved from 2 to 1/);
});
test('Simulate unavailable preferred route with guard without changing actual selection',async()=>{
 const f=await picks20();await f.run('require 1 available fallback before leaving');assert.match((await f.run('simulate page pick 1 unavailable')).text,/profile.*blocked/);assert.equal((await f.run('open previewed page pick')).go,'/#journal');
});
test('Lock catches a lost lower priority fallback even with unchanged destination',async()=>{
 const f=await picks20();await f.run('lock page pick availability');f.allowed.pop();assert.equal((await f.run('open previewed page pick')).go,null);f.allowed.push('/#profile');const r=await f.run('open previewed page pick');assert.ok(r.departureReady());f.allowed.pop();assert.equal(r.departureReady(),false);
});
test('Replace a priority slot atomically with an unused numbered choice',async()=>{
 const f=await picks20();await f.run('preview first available page pick 1');assert.match((await f.run('replace page pick 1 with 2 in preview')).text,/First available • profile/);await f.run('undo page pick edits');assert.equal((await f.run('open previewed page pick')).go,'/#journal');
});

import {test} from 'node:test';
import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
const T=createRequire(import.meta.url)('../assets/pet-tasks.js');
function coach(){
 let time=new Date(2026,10,10,12).getTime();
 const data=new Map(),store=()=>({getItem:k=>data.get(k),setItem:(k,v)=>data.set(k,v),removeItem:k=>data.delete(k)});
 const open=()=>T.brain('owner',store,store,()=>time);
 const b=open(),ask=q=>{const out=b.respond(q);assert.equal(out?.private,true,q);return out.text;};
 return {ask,open,b,advance:(minutes=1440)=>time+=minutes*60000};
}
test('repeat feedback uses distinct days and shows the last log after a gap',()=>{
 const {ask,advance}=coach();assert.doesNotMatch(ask('log mistake Rush'),/distinct days/);
 assert.match(ask('log mistake rush'),/Already/);advance(4320);
 assert.match(ask('my mistake was rush'),/2 distinct days.*Previous log: 2026-11-10/);
});
test('consecutive logging distinguishes a current run from total days',()=>{
 const {ask,advance}=coach();ask('log mistake rush');advance(4320);ask('log mistake rush');advance();
 assert.match(ask('log mistake rush'),/3 distinct days.*2 consecutive/);
});
test('one follow-up teaches a lasting response without retyping the mistake',()=>{
 const {ask,advance,open}=coach();ask('log mistake rush');ask('next time, remind me to Read my checklist');
 advance();assert.match(open().respond('log mistake rush').text,/Your reminder.*Read my checklist/);
});
test('a paused rule is never overwritten or reactivated by a short follow-up',()=>{
 const {ask,advance}=coach();ask('when I rush, remind me to wait');ask('pause response 1');ask('log mistake rush');
 assert.match(ask('next time remind me to slow down'),/already saved/);advance();assert.doesNotMatch(ask('log mistake rush'),/slow down|wait/);
});
test('undo affects the just-logged day only and refuses a later edit from another tab',()=>{
 const {ask,advance,open}=coach();ask('log mistake rush');advance();ask('log mistake rush');ask('undo that mistake log');
 assert.match(ask('show mistakes'),/No recurring/);ask('log mistake rush');open().respond('log mistake late');
 assert.match(ask('undo that mistake log'),/changed/);assert.match(ask('show mistakes'),/late/);
});
test('contextual relabel recalculates recurrence without duplicating another log',()=>{
 const {ask,advance}=coach();ask('log mistake rush');advance();ask('log mistake rushed');
 assert.match(ask('correct that mistake to rush'),/2 consecutive/);ask('log mistake early');
 assert.match(ask('correct that mistake to rush'),/unchanged/);assert.match(ask('show mistakes'),/early/);
});
test('expiry and unrelated questions release the short-lived reference',()=>{
 const {ask,advance}=coach();ask('log mistake rush');advance(2);assert.match(ask('undo that mistake log'),/first/);
 ask('log mistake late');ask('show goals');assert.match(ask('correct that mistake to early'),/first/);
});
test('contextual feedback applies to the shown response and corrects same-day votes',()=>{
 const {ask}=coach();ask('when I rush, remind me to wait');ask('log mistake rush');
 ask('that reminder helped');ask('that reminder did not help');
 assert.match(ask('which responses helped'),/0 of 1 rated days helpful/);
});
test('a rejected reminder can be replaced immediately without carrying ratings forward',()=>{
 const {ask,advance}=coach();ask('when I rush, remind me to wait');ask('log mistake rush');
 ask('that reminder did not help');ask('change that reminder to Read my plan');
 assert.match(ask('which responses helped'),/no ratings/);advance();assert.match(ask('log mistake rush'),/Read my plan/);
});
test('contextual pausing preserves the response and the log',()=>{
 const {ask,advance}=coach();ask('when I rush, remind me to wait');ask('log mistake rush');ask('pause that mistake reminder');
 assert.match(ask('show responses'),/paused/);advance();assert.match(ask('log mistake rush'),/2 consecutive/);
});
test('two unhelpful days trigger review instead of repeating the same advice in the recap and log',()=>{
 const {ask,advance}=coach();ask('when I rush, remind me to wait');
 for(let i=0;i<2;i++){ask('log mistake rush');ask('that reminder did not help');advance();}
 assert.match(ask('review my progress'),/unhelpful/);const prompt=ask('log mistake rush');
 assert.match(prompt,/unhelpful/);assert.doesNotMatch(prompt,/wait/);
 ask('that reminder helped');advance();assert.match(ask('log mistake rush'),/wait/);
});
test('a different tab changing the reminder invalidates the old feedback target',()=>{
 const {ask,open}=coach();ask('when I rush, remind me to wait');ask('log mistake rush');
 open().respond('when I rush, remind me to breathe');assert.match(ask('that reminder helped'),/No matching/);
 assert.match(ask('which responses helped'),/no ratings/);
});
function overlaps(activity,prepare=()=>{}){
 const f=coach();f.ask('learn my habits');prepare(f);let last;
 for(let i=0;i<3;i++){
  if(i)f.advance();activity(f,i);last=f.ask('log mistake early');
  if(i<2)assert.doesNotMatch(last,/overlap/);
 }
 return {...f,last};
}
test('chart pattern counts days, not repeated requests, and respects exclusions',()=>{
 const activity=({b})=>b.observe(Array(4).fill({do:'chart',market:'xau',frame:'15m'}));
 assert.match(overlaps(activity).last,/Requested Gold 15m on 3 of those 3 days/);
 assert.doesNotMatch(overlaps(activity,f=>f.ask('exclude gold from chart learning')).last,/Requested/);
});
test('trade count overlap requires a real crossing today',()=>{
 assert.match(overlaps(({b})=>b.overLimit(4,3)).last,/Trade count above your limit/);
 assert.doesNotMatch(overlaps(({b},i)=>b.overLimit(i===2?3:4,3)).last,/overlap/);
});
test('feelings come from enabled self-reports only',()=>{
 const activity=f=>f.ask('check-in rushed');
 assert.match(overlaps(activity,f=>f.ask('enable check-ins')).last,/Self-reported feeling.*rushed/);
 assert.doesNotMatch(overlaps(activity).last,/Self-reported/);
});
test('overlap explanation lists actual dates and allows a follow-up reminder',()=>{
 const f=overlaps(({b})=>b.overLimit(6,5));
 assert.match(f.ask('which days overlapped?'),/2026-11-10, 2026-11-11, 2026-11-12/);
 assert.match(f.ask('next time remind me to check first'),/check first/);
});
test('paused learning suppresses automatic overlap feedback',()=>{
 const f=overlaps(({b,ask},i)=>{b.overLimit(4,3);if(i===2)ask('pause learning');});
 assert.doesNotMatch(f.last,/overlap/);
});
test('irrelevant overlap feedback persists by label and category while allowing other evidence',()=>{
 const f=overlaps(({b})=>{b.overLimit(5,3);b.observe([{do:'chart',market:'xag',frame:'1h'}]);});
 assert.match(f.ask('that overlap is irrelevant'),/Paused limit/);
 f.advance();const b=f.open();b.overLimit(5,3);b.observe([{do:'chart',market:'xag',frame:'1h'}]);
 assert.match(b.respond('log mistake early').text,/Requested Silver/);
});
test('restoring a dismissed overlap re-enables evidence without rewriting the log',()=>{
 const f=overlaps(({b})=>b.overLimit(5,3));
 f.ask('that overlap is irrelevant');assert.match(f.ask('which days overlapped'),/No eligible/);
 f.ask('restore overlaps for that mistake');assert.match(f.ask('which days overlapped'),/Trade count/);
});
function baseline(other){
 const f=coach();f.ask('learn my habits');let last;
 for(let i=0;i<6;i++){
  if(i)f.advance();f.b.observe([{do:'chart',market:i<3?other[i]:'xau',frame:'1h'}]);
  if(i>=3)last=f.ask('log mistake early');
 }
 return {...f,last};
}
test('ubiquitous chart use is suppressed when equally common on other recorded days',()=>{
 assert.doesNotMatch(baseline(['xau','xau','xau']).last,/Requested/);
});
test('overlap evidence reports only the baseline of other observed days',()=>{
 assert.match(baseline(['xau','xag','xag']).ask('which days overlapped'),/1 of 3 other recorded chart days/);
});
function linked(f){
 const calls=[];let view;
 const reader=T.sourceReader({clock:Date.now,storage:()=>({getItem:()=>JSON.stringify({pairs:[['or','wrong expansion']]})}),allowed:()=>true,paint:data=>view=data,
 lookup:async req=>{calls.push(req);return {references:[{file:'Practice',offset:0,excerpt:'OR example.'}]};}});
 f.ask('log mistake private label');
 const link=f.b.respond('link that mistake to library topic OR');reader.offerTopic(link.reading);
 return {reader,calls,view:()=>view,link};
}
test('linking a mistake offers only the explicit topic with no automatic lookup',async()=>{
 const f=coach(),l=linked(f);assert.equal(l.link.private,true);assert.equal(l.calls.length,0);
 await l.view().controls[0].run();assert.deepEqual(l.calls,[{action:'companionEvidence',prompt:'or'}]);
});
test('same label on another day offers the saved reading until the source log expires',()=>{
 const f=coach();linked(f);f.advance();assert.ok(f.open().respond('log mistake Private label').reading);
 f.advance(29*1440);assert.ok(!f.open().respond('log mistake private label').reading);
});
test('unlinking cancels a displayed action and preserves the mistake',async()=>{
 const f=coach(),l=linked(f);const act=l.view().controls[0].run;
 assert.equal(l.reader.handle('unlink that mistake from my Library'),false);
 f.ask('unlink that mistake from my Library');await act();assert.equal(l.calls.length,0);
 assert.match(f.ask('show mistakes'),/private label/);f.advance();assert.ok(!f.open().respond('log mistake private label').reading);
});
test('topic actions expire and cannot be used after another tab clears the journal',async()=>{
 for(const mode of ['expire','clear']){
  const f=coach(),l=linked(f);if(mode==='expire')f.advance(2);else f.open().respond('forget mistakes');
  await l.view().controls[0].run();assert.equal(l.calls.length,0);
 }
});
test('correcting the label immediately offers the correct reminder and targets feedback',()=>{
 const f=coach();f.ask('when I rush, remind me to wait');f.ask('log mistake rushed');
 assert.match(f.ask('correct that mistake to rush'),/Your reminder.*wait/);
 f.ask('that reminder helped');assert.match(f.ask('which responses helped'),/1 of 1/);
});
test('a corrected label picks up its own retained topic and invalidates the original action',async()=>{
 const f=coach();const l=linked(f);f.advance();f.ask('log mistake typo');
 const result=f.b.respond('correct that mistake to private label');
 assert.equal(result.reading.topic,'OR');assert.ok(result.reading.valid());assert.equal(l.link.reading.valid(),false);
});
test('capitalization alone preserves the attached topic',()=>{
 const f=coach();linked(f);const result=f.b.respond('correct that mistake to Private Label');
 assert.equal(result.reading.topic,'OR');assert.ok(result.reading.valid());
});
test('an unusable topic cannot replace the retained link and can be corrected immediately',()=>{
 const f=coach();linked(f);
 assert.match(f.ask('link that mistake to library topic '+Array.from({length:17},(_,i)=>'a'+i).join(' ')),/unchanged/);
 assert.match(f.ask('link that mistake to library topic a\u202eb'),/unchanged/);
 assert.equal(f.b.respond('link that mistake to Library topic plan').reading.topic,'plan');
});
test('a newly saved goal becomes the conversation subject without changing priority',()=>{
 const {ask}=coach();ask('add goal Review');ask('my goal is Journal');assert.match(ask('which goal are we discussing'),/Goal 2.*Journal/);assert.match(ask('show goals'),/1\. Review/);
});
test('relative edits follow a reordered goal and leave its neighbors unchanged',()=>{
 const {ask}=coach();ask('add goal Journal');ask('add goal Read');ask('prioritize goal 2');
 ask('its next step is Write one page');assert.match(ask('what is its next step'),/Read.*Write one page/);
 ask('discuss goal Journal');assert.doesNotMatch(ask('what is its next step'),/Write/);
});
test('relative deadlines use the local day and reject impossible calendar dates',()=>{
 const {ask}=coach();ask('add goal Journal');ask('this goal is due tomorrow');assert.match(ask('when is it due'),/2026-11-11/);
 assert.match(ask('this goal is due 2026-02-30'),/valid/);assert.match(ask('when is it due'),/2026-11-11/);
});
test('renaming the discussed goal keeps progress and focus and rejects collisions',()=>{
 const {ask}=coach();ask('add goal Review');ask('add goal Journal');ask('worked on goal 2');
 assert.match(ask('rename this goal to Log entries'),/1 active day/);assert.match(ask('rename this goal to Review'),/already exists/);
 assert.match(ask('which goal are we discussing'),/Log entries/);
});
test('short progress follow-ups record one day and can reverse today only within focus lifetime',()=>{
 const {ask,advance}=coach();ask('add goal Journal');ask('I worked on it today');assert.match(ask('I worked on it today'),/1 active day/);
 assert.match(ask('undo progress for this goal'),/0 active/);advance(15);assert.match(ask('I worked on it today'),/Choose a goal/);
});
test('next step can use an unfinished milestone when no step is saved',()=>{
 const {ask}=coach();ask('add goal Journal');ask('add milestone Review');ask('add milestone Write');ask('finish milestone 1');
 assert.match(ask('what is its next step'),/milestone.*Write/);
});
function roadmap(){
 const f=coach();for(const q of ['add goal Study','add milestone Draft','add milestone Review','its next step is Draft'])f.ask(q);return f;
}
test('blocked explicit step explains why and suggests a ready alternative until unblocked',()=>{
 const {ask}=roadmap();ask('block milestone 1 because waiting on data');
 assert.match(ask('what is its next step'),/blocked.*waiting on data.*\n.*Review/);
 assert.doesNotMatch(ask('review my progress'),/Next step .*Draft/);ask('unblock milestone 1');
 assert.match(ask('what is its next step'),/Study .*Draft/);
});
test('a finished explicit step is identified and no longer repeated in the recap',()=>{
 const {ask}=roadmap();ask('finish milestone 1');
 assert.match(ask('review my progress'),/already completed.*Draft\nNext milestone .*Review/);
});
test('planning a blocked or already completed saved step does not create an actionable task',()=>{
 for(const q of ['block milestone 1 because waiting','finish milestone 1']){
  const {ask}=roadmap();ask(q);assert.match(ask('plan the next step for goal 1'),/before planning/);
  assert.match(ask('memory inventory'),/plans .*0/);
 }
});
test('due work moves ahead of undated fallback items but respects a saved next step',()=>{
 const {ask}=roadmap();ask('schedule milestone 2 for today');assert.match(ask('what is its next step'),/Draft/);
 ask('clear next step for goal 1');assert.match(ask('what is its next step'),/Review.*2026-11-10/);
});
test('deadline conflict surfaces during either scheduling direction without silently moving dates',()=>{
 const {ask}=roadmap();ask('this goal is due today');assert.match(ask('schedule milestone 2 for tomorrow'),/After the goal deadline.*Review/);
 assert.match(ask('this goal is due today'),/After the goal deadline/);assert.doesNotMatch(ask('this goal is due tomorrow'),/After the goal deadline/);
});
test('goal reading is opt-in, sends only the approved topic and survives reopening',async()=>{
 const f=roadmap();f.ask('link this goal to Library topic Evidence review');
 const offer=f.open().respond('discuss goal 1').reading;assert.equal(offer.kind,'goal');
 let view;const calls=[];
 const r=T.sourceReader({allowed:()=>true,clock:Date.now,storage:()=>null,paint:v=>view=v,lookup:async req=>{calls.push(req);return {references:[]};}});
 r.offerTopic(offer);assert.equal(calls.length,0);await view.controls[0].run();
 assert.deepEqual(calls,[{action:'companionEvidence',prompt:'evidence review'}]);
});
test('milestone reading follows the active step when it is blocked, reopened or finished',()=>{
 const f=roadmap(),next=()=>f.b.respond('what is its next step').reading.topic;
 f.ask('link this goal to Library topic Background');f.ask('link milestone 1 to Library topic Drafting');
 f.ask('link milestone 2 to Library topic Revision');assert.equal(next(),'Drafting');
 f.ask('block milestone 1 because waiting');assert.equal(next(),'Revision');
 f.ask('unblock milestone 1');assert.equal(next(),'Drafting');f.ask('finish milestone 1');assert.equal(next(),'Revision');
 f.ask('finish milestone 2');assert.equal(next(),'Background');
});
test('unlinking step and goal independently preserves milestones and invalidates stale offers',()=>{
 const f=roadmap();f.ask('link this goal to Library topic Background');
 const old=f.b.respond('link milestone 1 to Library topic Drafting').reading;
 assert.equal(f.b.respond('unlink milestone 1 from my library').reading.topic,'Background');
 assert.equal(old.valid(),false);f.ask('unlink this goal from my library');
 assert.equal(f.b.respond('what is its next step').reading,null);assert.match(f.ask('show milestones'),/Draft/);
});
test('other-tab completion, expiry and topic replacement cancel stale reading offers',()=>{
 for(const mode of ['complete','expire','replace']){
  const f=roadmap();const offer=f.b.respond('link this goal to Library topic practice').reading;
  const other=f.open();other.respond('discuss goal 1');
  if(mode==='complete')other.respond('complete goal 1');
  if(mode==='expire')f.advance(2);
  if(mode==='replace')other.respond('link this goal to Library topic review');
  assert.equal(offer.valid(),false);
 }
});
function simulatedCharts(){
 const actions=[];
 const env={load:()=>({}),alerts:()=>[],now:Date.now,onDesk:()=>true,snap:()=>JSON.stringify(actions),desk:async s=>{actions.push(s);return 'OK';}};
 return {actions,run:q=>T.run(T.plan(q),env)};
}
test('an explicit two-by-two comparison opens all four panels before studies and layout save',async()=>{
 const f=simulatedCharts();const r=await f.run('compare gold and silver each on 15m and 1h then add RSI then save layout as Morning');
 assert.ok(r.ok);assert.deepEqual(f.actions.map(s=>s.do),['charts','ind','layout']);
 assert.deepEqual(f.actions[0].list.map(t=>t.k+t.tf),['xau15m','xau1h','xag15m','xag1h']);
 assert.equal(f.actions[2].name,'Morning');
});
test('shared intervals on separately specified instruments stay in their original positions',async()=>{
 const f=simulatedCharts();await f.run('compare gold 15m, silver 15m and EURUSD 1h');
 assert.deepEqual(f.actions[0].list.map(t=>t.k+t.tf),['xau15m','xag15m','eurusd1h']);
});
test('oversized comparisons stop dependent edits without silently dropping panels',async()=>{
 const f=simulatedCharts();const r=await f.run('compare gold and silver each on 1m, 5m and 1h then add RSI');
 assert.equal(r.ok,false);assert.match(r.text,/four charts/);assert.equal(f.actions.length,0);
});
test('duplicate panels and ambiguous intervals stop the entire page request',async()=>{
 for(const q of ['compare gold 15m and gold 15m','compare gold 15m and silver 2h','compare gold 15m, silver and EURUSD 1h']){
  const f=simulatedCharts();const r=await f.run(q+' then save layout as London');assert.equal(r.ok,false,q);assert.equal(f.actions.length,0);
 }
});
function failingPage(fail){
 const calls=[];
 function act(s){calls.push(s.do);if(fail===s.do)throw Error('offline');return 'OK';}
 const env={load:()=>({}),alerts:()=>[],now:Date.now,onDesk:()=>true,snap:()=>JSON.stringify(calls),chart:()=>act({do:'chart'}),desk:act};
 return {calls,run:q=>T.run(T.plan(q),env)};
}
test('failed chart selection protects the previously active panel',async()=>{
 const f=failingPage('chart');const r=await f.run('open gold 15m then add RSI then mark yesterday');
 assert.deepEqual(f.calls,['chart']);assert.match(r.text,/0 of 3 done/);assert.equal(r.ok,false);
});
test('a failed grid or missing saved layout blocks replay and saving',async()=>{
 for(const [command,kind] of [['compare gold 15m and silver 1h','charts'],['load layout London','layout']]){
  const f=failingPage(kind);const r=await f.run(command+' then start replay then save layout as Backup');
  assert.deepEqual(f.calls,[kind]);assert.match(r.text,/Skipped layout save/);assert.match(r.text,/Skipped replay/);
 }
});
test('failed studies allow independent marks but protect saved layouts',async()=>{
 const f=failingPage('ind');const r=await f.run('add RSI then mark yesterday then save layout as London');
 assert.deepEqual(f.calls,['ind','mark']);assert.match(r.text,/1 of 3 done/);
});
test('a fresh successful chart selection resumes chart actions after failure',async()=>{
 const f=failingPage('charts');const r=await f.run('compare gold 15m and silver 1h then add RSI then open gold 5m then mark yesterday then save layout as London');
 assert.deepEqual(f.calls,['charts','chart','mark','layout']);assert.match(r.text,/3 of 5 done/);
});
test('unknown setup steps prevent partial grid or layout changes',async()=>{
 for(const q of ['compare gold 15m and silver 1h then add mystery then mark yesterday','add RSI then add mystery then save layout as London']){
  const f=simulatedCharts();const r=await f.run(q);assert.equal(r.ok,false,q);assert.match(r.text,/mystery/);assert.deepEqual(f.actions,[]);
 }
});
test('respectively pairs two ordered lists and rejects unequal lists',async()=>{
 const f=simulatedCharts();await f.run('compare gold, silver and EURUSD on 15m, 1h and 4h respectively');
 assert.deepEqual(f.actions[0].list.map(t=>t.k+t.tf),['xau15m','xag1h','eurusd4h']);
 assert.equal((await f.run('compare gold and silver on 15m, 1h and 4h respectively')).ok,false);
 assert.equal(f.actions.length,1);
});
test('uneven groups keep extra timeframes attached to their own markets',async()=>{
 const f=simulatedCharts();await f.run('compare gold on 5m and 15m vs silver on 1h and 4h');
 assert.deepEqual(f.actions[0].list.map(t=>t.k+t.tf),['xau5m','xau15m','xag1h','xag4h']);
});
test('spelled intervals work in mixed panel comparisons',async()=>{
 const f=simulatedCharts();await f.run('compare gold 15 minutes and silver 1 hour');
 assert.deepEqual(f.actions[0].list.map(t=>t.k+t.tf),['xau15m','xag1h']);
});
test('implicit grids cannot silently discard panels',async()=>{
 for(const q of ['gold on 1m, 5m, 15m, 30m and 1h','compare gold on 1m, 5m, 15m, 30m and 1h']){
  const f=simulatedCharts();assert.match((await f.run(q)).text,/four charts/);assert.equal(f.actions.length,0);
 }
});
test('unresolved comparison targets block dependent edits even if no interval is supported',async()=>{
 for(const q of ['compare gold and unknown on 1h','compare gold 2h and silver 6h','compare gold 15m and silver','compare gold, silver and EURUSD both on 1h']){
  const f=simulatedCharts();assert.equal((await f.run(q+' then add RSI')).ok,false,q);assert.equal(f.actions.length,0);
 }
});
function undoPage(){
 const f={mem:{},alerts:[],chart:'start'};
 const env={load:()=>structuredClone(f.mem),alerts:()=>structuredClone(f.alerts),save:m=>{f.mem=m},saveAlerts:a=>{f.alerts=a},
 now:Date.now,onDesk:()=>true,snap:()=>f.chart,desk:s=>{f.chart=s.do;return 'OK'},undesk:v=>{f.chart=v}};
 return Object.assign(f,{env,run:q=>T.run(T.plan(q),env)});
}
test('chart undo never rewrites unrelated notes or price alerts',async()=>{
 const f=undoPage();await f.run('add RSI');f.mem.notes=['later'];f.alerts=[{id:7}];
 assert.ok((await f.run('undo')).ok);assert.equal(f.chart,'start');assert.deepEqual(f.mem.notes,['later']);assert.equal(f.alerts[0].id,7);
});
test('newer manual chart edits protect the entire mixed task from stale undo',async()=>{
 const f=undoPage();await f.run('add RSI then remind me in 10 minutes to look');f.chart='manual';
 assert.equal((await f.run('undo')).ok,false);assert.equal(f.chart,'manual');assert.equal(f.mem.reminders.length,1);
});
test('later changes to saved reminders are preserved across stale undo',async()=>{
 const f=undoPage();await f.run('remind me in 10 minutes to look');f.mem.reminders.push({text:'new'});
 assert.equal((await f.run('undo')).ok,false);assert.equal(f.mem.reminders.length,2);
});
test('separate active pages have independent repeat and undo histories',async()=>{
 const a=undoPage(),b=undoPage();await a.run('add RSI');await b.run('mark yesterday');
 await a.run('again');assert.equal(a.chart,'ind');await b.run('undo');await a.run('undo');assert.equal(a.chart,'start');assert.equal(b.chart,'start');
});
test('a silent restore failure is reported and undo can be retried',async()=>{
 const f=undoPage();await f.run('add RSI');const restore=f.env.undesk;f.env.undesk=()=>{};
 assert.equal((await f.run('undo')).ok,false);f.env.undesk=restore;assert.ok((await f.run('undo')).ok);assert.equal(f.chart,'start');
});
test('snapshot loss after a chart action returns a warning instead of aborting the reply',async()=>{
 const f=undoPage();f.env.snap=()=>{if(f.chart!=='start')throw Error();return f.chart};
 const r=await f.run('add RSI');assert.equal(r.ok,false);assert.match(r.text,/undo is unavailable/);
});
test('select a named market and interval before applying a bundle of studies',async()=>{
 const f=simulatedCharts();await f.run('add EMA 50 and 200 to gold 15m then mark yesterday');
 assert.deepEqual(f.actions.map(a=>a.do),['charts','ind','mark']);
 assert.deepEqual(f.actions[0].list,[{k:'xau',tf:'15m'}]);assert.deepEqual(f.actions[1].list.map(a=>a.n),[50,200]);
});
test('targeted removal selects the requested chart before removing the study',async()=>{
 const f=simulatedCharts();await f.run('remove RSI 14 from silver');
 assert.deepEqual(f.actions[0].list,[{k:'xag',tf:null}]);assert.equal(f.actions[1].do,'unind');assert.equal(f.actions[1].list[0].n,14);
});
test('an interval-only study request keeps the current instrument',async()=>{
 const f=simulatedCharts();await f.run('add RSI on 4h');
 assert.deepEqual(f.actions[0].list,[{k:null,tf:'4h'}]);assert.equal(f.actions[1].do,'ind');
});
test('slash period ladders work on either side of a study',async()=>{
 for(const q of ['add 20/50/200 EMA','add EMA 20/50/200']){
  const f=simulatedCharts();await f.run(q);assert.deepEqual(f.actions[0].list.map(x=>x.n),[20,50,200]);
 }
});
test('exact duplicates collapse without dropping different lengths',async()=>{
 const f=simulatedCharts();await f.run('add EMA 20 and EMA 20 and EMA 50');
 assert.deepEqual(f.actions[0].list.map(x=>x.n),[20,50]);
});
test('zero period blocks the entire setup before chart mutation',async()=>{
 const f=simulatedCharts();const r=await f.run('mark yesterday then add RSI 0 then save layout as NY');
 assert.match(r.text,/positive/);assert.deepEqual(f.actions,[]);
});
test('unresolved indicator destinations never fall back to the active panel',async()=>{
 for(const q of ['add RSI to gold 2h','add RSI to gold and silver','remove RSI from unknown']){
  const f=simulatedCharts();const r=await f.run('mark yesterday then '+q);assert.equal(r.ok,false);assert.deepEqual(f.actions,[]);
 }
});
test('price ladders switch chart once and retain decimal precision',async()=>{
 const f=simulatedCharts();await f.run('draw levels at 1.0234, 1.0350 and 1.0450 on EURUSD 15m then add RSI');
 assert.deepEqual(f.actions.map(x=>x.do),['charts','level','level','level','ind']);
 assert.deepEqual(f.actions[0].list,[{k:'eurusd',tf:'15m'}]);
 assert.deepEqual(f.actions.slice(1,4).map(x=>x.price),[1.0234,1.035,1.045]);
});
test('equivalent level prices are drawn only once',async()=>{
 const f=simulatedCharts();await f.run('draw lines at $3,600 and 3.6k and 3650');
 assert.deepEqual(f.actions.map(x=>x.price),[3600,3650]);
});
test('single lines and period marks honor explicit chart intervals',async()=>{
 for(const q of ['draw a line on gold 1h at 3600','mark yesterday on gold 1h']){
  const f=simulatedCharts();await f.run(q);assert.deepEqual(f.actions[0].list,[{k:'xau',tf:'1h'}]);
 }
});
test('bad annotation targets never change an unrelated market',async()=>{
 for(const q of ['mark yesterday on unknown','draw a line at 3600 on gold 2h','draw levels at 300 and 400 on gold and silver']){
  const f=simulatedCharts();assert.equal((await f.run(q+' then add RSI')).ok,false);assert.equal(f.actions.length,0);
 }
});
test('invalid or zero prices stop the entire ladder before edits',async()=>{
 for(const q of ['draw levels at 3500 and bad','draw a line at 0','draw levels at 100 and 0']){
  const f=simulatedCharts();assert.equal((await f.run('add RSI then '+q)).ok,false);assert.equal(f.actions.length,0);
 }
});
test('oversized expanded tasks never execute a truncated ladder',async()=>{
 const f=simulatedCharts();const r=await f.run('draw levels at '+Array.from({length:16},(_,i)=>i+1).join(', ')+' then save layout as London');
 assert.match(r.text,/16 steps/);assert.deepEqual(f.actions,[]);
});
test('single levels retain decimal comma and thousands parsing',()=>{
 assert.equal(T.plan('draw a line at 3,5')[0].price,3.5);
 assert.equal(T.plan('draw a line at 3,600')[0].price,3600);
});
test('chart preview shows the expanded setup without touching the desk or repeat history',async()=>{
 const f=undoPage();await f.run('mark yesterday');
 const r=await f.run('preview chart setup: compare gold and silver each on 15m and 1h then add RSI 14 then save layout as Morning');
 assert.match(r.text,/Gold 15m.*Gold 1h.*Silver 15m.*Silver 1h/);assert.match(r.text,/2\. Add RSI 14\n3\. Save layout Morning/);
 assert.equal(f.chart,'mark');await f.run('again');assert.equal(f.chart,'mark');
});
test('review retrieves the same pending steps only on their original page',async()=>{
 const a=simulatedCharts(),b=simulatedCharts();const r=await a.run('preview chart setup: draw levels at 100 and 200 then add EMA 50');
 assert.match(r.text,/1\. Draw level 100\n2\. Draw level 200/);
 assert.equal((await a.run('review chart setup')).text,r.text);
 assert.equal((await b.run('apply chart setup')).ok,false);assert.deepEqual(b.actions,[]);
});
test('apply executes exactly once, with the whole setup covered by undo',async()=>{
 const f=undoPage();await f.run('preview chart setup: add RSI then mark yesterday');
 assert.equal(f.chart,'start');assert.ok((await f.run('apply chart setup')).ok);assert.equal(f.chart,'mark');
 assert.equal((await f.run('apply chart setup')).ok,false);await f.run('undo');assert.equal(f.chart,'start');
});
test('cancellation and rejected replacement discard pending setups',async()=>{
 for(const command of ['cancel chart setup','preview chart setup: add RSI then buy gold','preview chart setup: add RSI 0','preview chart setup: remind me in 5 minutes to look']){
  const f=simulatedCharts();await f.run('preview chart setup: remove all indicators');await f.run(command);
  assert.equal((await f.run('apply chart setup')).ok,false);assert.deepEqual(f.actions,[]);
 }
});
test('expired and changed chart previews cannot run and review does not extend the clock',async()=>{
 for(const change of [true,false]){
  const f=undoPage();let time=1;f.env.now=()=>time;
  await f.run('preview chart setup: remove all indicators');time+=119999;assert.ok((await f.run('review chart setup')).ok);
  if(change)f.chart='manual';else time++;
  assert.equal((await f.run('apply chart setup')).ok,false);assert.equal(f.chart,change?'manual':'start');
 }
});
test('excess commands never silently replace a preview with a shorter setup',async()=>{
 const f=simulatedCharts();await f.run('preview chart setup: remove all indicators');
 assert.equal((await f.run('preview chart setup: '+Array(11).fill('add RSI').join(' then '))).ok,false);
 assert.equal((await f.run('apply chart setup')).ok,false);assert.deepEqual(f.actions,[]);
});
test('replace one preview step with a different study without editing the live chart',async()=>{
 const f=simulatedCharts();await f.run('preview chart setup: add RSI then mark yesterday');
 const r=await f.run('edit chart setup: replace step 1 with add EMA 20/50');
 assert.match(r.text,/1\. Add EMA 20, EMA 50/);assert.deepEqual(f.actions,[]);
 await f.run('apply chart setup');assert.deepEqual(f.actions.map(x=>x.do),['ind','mark']);assert.equal(f.actions[0].list[0].t,'ema');
});
test('insert steps before a pending save and renumber the expanded setup',async()=>{
 const f=simulatedCharts();await f.run('preview chart setup: add RSI then save layout as NY');
 const r=await f.run('edit chart setup: insert before step 2: draw levels at 3500 and 3550');
 assert.match(r.text,/4\. Save layout NY/);await f.run('apply chart setup');
 assert.deepEqual(f.actions.map(x=>x.do),['ind','level','level','layout']);
});
test('append a chain to a pending setup without restarting the expiration clock',async()=>{
 const f=undoPage();let time=100;f.env.now=()=>time;
 await f.run('preview chart setup: add RSI');time+=119999;
 const r=await f.run('edit chart setup: append mark yesterday then save layout as NY');
 assert.match(r.text,/3\. Save layout NY/);time++;assert.equal((await f.run('apply chart setup')).ok,false);assert.equal(f.chart,'start');
});
test('remove a preview step and cancel automatically when none remain',async()=>{
 const f=simulatedCharts();await f.run('preview chart setup: add RSI then mark yesterday');
 const r=await f.run('edit chart setup: remove step 1');assert.match(r.text,/1\. Mark/);
 await f.run('edit chart setup: remove step 1');assert.equal((await f.run('apply chart setup')).ok,false);assert.deepEqual(f.actions,[]);
});
test('undo a preview edit independently from undoing an actual chart change',async()=>{
 const f=undoPage();await f.run('mark yesterday');await f.run('preview chart setup: add RSI');
 await f.run('edit chart setup: append remove all indicators');const r=await f.run('edit chart setup: undo');
 assert.match(r.text,/Add RSI/);assert.doesNotMatch(r.text,/Remove all/);assert.equal(f.chart,'mark');
 await f.run('undo');assert.equal(f.chart,'start');
});
test('invalid edits cannot queue non-chart actions or execute stale instructions',async()=>{
 for(const edit of ['remove step 0','replace step 2 with add RSI','append buy gold','append add RSI 0','append remind me in 10 minutes to look','append apply chart setup']){
  const f=simulatedCharts();await f.run('preview chart setup: mark yesterday');
  assert.equal((await f.run('edit chart setup: '+edit)).ok,false,edit);
  assert.equal((await f.run('apply chart setup')).ok,false);assert.deepEqual(f.actions,[]);
 }
});
test('editing the first targeted level keeps subsequent levels on their original chart',async()=>{
 const f=simulatedCharts();await f.run('preview chart setup: draw levels at 3500 and 3550 on gold 15m');
 const r=await f.run('edit chart setup: replace step 1 with add RSI to silver 1h');
 assert.match(r.text,/3550 on Gold 15m/);await f.run('apply chart setup');
 assert.deepEqual(f.actions.filter(x=>x.do==='charts').map(x=>x.list[0].k),['xag','xau']);
 assert.equal(f.actions.at(-1).price,3550);
});
function replayPage(){
 const f=undoPage();f.actions=[];f.env.desk=s=>{f.actions.push(s);return 'OK';};
 f.env.now=()=>new Date(2026,11,26,10).getTime();return f;
}
test('replay from a local calendar date selects market and interval first',async()=>{
 const f=replayPage();await f.run('start replay on gold 15m from 2026-12-20 then add RSI');
 assert.deepEqual(f.actions.map(s=>s.do),['charts','replay','ind']);assert.equal(f.actions[1].days,6);
 assert.deepEqual(f.actions[0].list,[{k:'xau',tf:'15m'}]);
});
test('last weekday resolves to the previous occurrence including a full week back',async()=>{
 const f=replayPage();await f.run('replay last Saturday on silver 1h');await f.run('start replay from last Monday');
 assert.deepEqual(f.actions.filter(s=>s.do==='replay').map(s=>s.days),[7,5]);
});
test('spoken replay durations do not silently default to yesterday',async()=>{
 const f=replayPage();await f.run('start a replay from three weeks ago');await f.run('replay five days ago');
 assert.deepEqual(f.actions.map(s=>s.days),[21,5]);
});
test('invalid replay dates, conflicting starts and excessive durations block earlier edits',async()=>{
 for(const start of ['2026-02-30','2027-01-01','yesterday and today','1000 days ago','2 hours ago','-2 days ago']){
  const f=replayPage();const r=await f.run('add RSI then start replay from '+start);
  assert.equal(r.ok,false,start);assert.deepEqual(f.actions,[]);
 }
});
test('ambiguous replay markets and unsupported intervals cannot start a replay',async()=>{
 for(const q of ['replay gold and silver yesterday','replay unknown today','start replay on gold 2h from yesterday']){
  const f=replayPage();assert.equal((await f.run(q)).ok,false,q);assert.deepEqual(f.actions,[]);
 }
});
test('midnight invalidates a replay preview even within two minutes',async()=>{
 const f=replayPage();let now=new Date(2026,11,26,23,59,50).getTime();f.env.now=()=>now;
 assert.ok((await f.run('preview chart setup: start replay from today')).ok);
 now+=20000;assert.equal((await f.run('apply chart setup')).ok,false);assert.deepEqual(f.actions,[]);
});
test('copy a routine as an independent variant',async()=>{
 const f=undoPage();await f.run('save routine london: add RSI');
 assert.ok((await f.run('copy routine london as afternoon')).ok);
 await f.run('replace routine afternoon: mark yesterday');
 assert.deepEqual(f.mem.routines,{london:'add RSI',afternoon:'mark yesterday'});
});
test('rename a routine without overwriting another, with undo',async()=>{
 const f=undoPage();await f.run('save routine london: add RSI');await f.run('save routine other: add EMA');
 assert.equal((await f.run('rename routine london to other')).ok,false);
 await f.run('rename routine london to morning');assert.equal(f.mem.routines.morning,'add RSI');assert.ok(!f.mem.routines.london);
 await f.run('undo');assert.equal(f.mem.routines.london,'add RSI');
});
test('reusing a name requires explicit replacement',async()=>{
 const f=undoPage();await f.run('save routine london: add RSI');
 assert.equal((await f.run('save routine london: mark yesterday')).ok,false);assert.equal(f.mem.routines.london,'add RSI');
 assert.ok((await f.run('replace routine london: mark yesterday')).ok);assert.equal(f.mem.routines.london,'mark yesterday');
 assert.equal((await f.run('replace routine absent: add EMA')).ok,false);
});
test('preview a chart routine, edit this run only, and keep the original',async()=>{
 const f=undoPage();await f.run('save routine london: add RSI then mark yesterday');
 const r=await f.run('preview chart setup: run london routine');assert.match(r.text,/1\. Add RSI/);assert.equal(f.chart,'start');
 await f.run('edit chart setup: remove step 2');await f.run('apply chart setup');assert.equal(f.chart,'ind');
 await f.run('run london routine');assert.equal(f.chart,'mark');
});
test('refuse oversized and forbidden saved routines and report expanded level counts',async()=>{
 const f=undoPage();
 for(const body of ['buy gold','undo','add RSI then buy gold',Array(11).fill('add RSI').join(' then '),'draw levels at '+Array.from({length:17},(_,i)=>i+1).join(', ')]){
  assert.equal((await f.run('save routine bad: '+body)).ok,false,body);
 }
 assert.match((await f.run('save routine good: draw levels at 100 and 200 then add RSI')).text,/3 steps/);
});
test('a missing or outdated routine blocks dependent chart changes',async()=>{
 const f=undoPage();f.mem.routines={old:'buy gold'};
 for(const key of ['missing','old']){
  const r=await f.run('run '+key+' routine then mark yesterday');assert.equal(r.ok,false);assert.equal(f.chart,'start');
 }
});
test('a malformed routine definition never executes its trailing commands',async()=>{
 for(const body of ['x'.repeat(290),'name with too many words to fit into thirty characters']){
  const f=simulatedCharts();const r=await f.run('save routine '+body+': add EMA then add RSI then mark yesterday');
  assert.equal(r.ok,false);assert.deepEqual(f.actions,[]);
 }
});
test('reject competing navigation destinations before changing or queuing anything',async()=>{
 const f=undoPage();f.env.canGo=()=>true;
 assert.equal((await f.run('open journal then open settings')).go,null);
 f.env.onDesk=()=>false;let queued=false;f.env.carry=()=>{queued=true;return true;};
 const r=await f.run('add RSI then open journal');assert.equal(r.ok,false);assert.equal(r.go,null);assert.equal(queued,false);
});
test('check account access before changing the chart for a restricted destination',async()=>{
 const f=undoPage();f.env.canGo=route=>route!=='/#users';
 const r=await f.run('mark yesterday then open users');assert.equal(r.ok,false);assert.equal(f.chart,'start');assert.equal(r.go,null);
});
test('do not edit the current chart when asked to leave it first',async()=>{
 const f=undoPage();f.env.canGo=()=>true;const r=await f.run('open journal then add RSI');
 assert.equal(r.ok,false);assert.equal(f.chart,'start');assert.equal(r.go,null);
});
test('stay to inspect failed chart tasks and leave after successful edits',async()=>{
 const f=undoPage();f.env.canGo=()=>true;const desk=f.env.desk;f.env.desk=()=>{throw Error()};
 const r=await f.run('add RSI then open journal');assert.equal(r.go,null);assert.match(r.text,/Stayed here/);
 f.env.desk=desk;assert.equal((await f.run('add RSI then open journal')).go,'/#journal');
});
test('a failed handoff cancels navigation even with a market-specific chart URL',async()=>{
 const f=undoPage();f.env.onDesk=()=>false;f.env.chart=()=>null;f.env.carry=()=>false;
 const r=await f.run('open gold 15m then add RSI');assert.equal(r.ok,false);assert.equal(r.go,null);assert.doesNotMatch(r.text,/Opening the/);
});
test('unknown markets never default to the active chart in a single-panel request',async()=>{
 const f=undoPage();f.env.chart=()=>{f.chart='wrong';return 'OK'};
 assert.match((await f.run('open unknown 15m then add RSI')).text,/identify/);assert.equal(f.chart,'start');
 assert.equal(T.plan('switch to 1h')[0].do,'chart');
});
test('unsupported single-chart intervals stop dependent edits and list valid options',async()=>{
 const f=undoPage();const r=await f.run('open gold 2h then add RSI');assert.equal(r.ok,false);assert.match(r.text,/1h, 4h/);assert.equal(f.chart,'start');
});

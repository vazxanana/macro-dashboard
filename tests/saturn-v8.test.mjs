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

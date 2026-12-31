import {test} from 'node:test';
import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
const T=createRequire(import.meta.url)('../assets/pet-tasks.js');
function setup(){
 const data=new Map(),storage={getItem:k=>data.get(k),setItem:(k,v)=>data.set(k,v),removeItem:k=>data.delete(k)};
 let time=new Date(2026,11,12,12).getTime();
 const say=q=>T.brain('owner',()=>storage,()=>storage,()=>time).respond(q);
 for(const q of ['add goal Journal','add goal Review','add goal Read','next step for goal 2 Study notes','set deadline for goal 1 2026-12-21','set deadline for goal 2 2026-12-24','worked on goal 1','worked on goal 2'])say(q);
 time=new Date(2026,11,22,12).getTime();say('worked on goal 2');
 return say;
}
const cases=[
 ['What is due next?',/^2\. Review/,/Journal/],
 ['Which goals need a deadline?',/^3\. Read/,/Journal/],
 ['Which goals need a next step?',/1\. Journal.*\n3\. Read/,/2\. Review/],
 ['What goals have I neglected?',/^1\. Journal/,/2\. Review|3\. Read/],
 ['Which goals have I never started?',/30 days.*\n3\. Read/,/Journal/],
 ['What goals did I work on today?',/^2\. Review/,/Journal/],
 ['Show goals by deadline',/^1\. Journal.*\n2\. Review.*\n3\. Read/],
 ['Which goal got the most attention?',/^2\. Review.*2 active days/,/Journal/],
 ['Find goal study',/^2\. Review/,/Journal/],
 ['Compare goals 1 and 2',/both in the last 30 days — 1/],
 ['How long until goal 2?',/2 days left/],
 ['How long since I worked on goal 1?',/effort — 10/],
 ['What is blocking goal 1?',/no next step, past deadline/],
 ['Move goal 1 to position 3',/^1\. Review.*\n2\. Read.*\n3\. Journal/],
 ['Extend goal 2 by 7 days',/2026-12-31/],
 ['Plan the next step for goal 2',/Study notes/]
];
for(const [q,expected,exclude] of cases)test(q,()=>{
 const say=setup(),r=say(q);assert.equal(r.private,true);assert.match(r.text,expected);
 if(exclude)assert.doesNotMatch(r.text,exclude);
 if(q.startsWith('Move'))assert.match(say('show goals').text,/3\. Journal/);
 if(q.startsWith('Extend'))assert.match(say('goal dashboard').text,/2026-12-31/);
 if(q.startsWith('Plan')){assert.match(say('show daily plan').text,/Study notes/);assert.match(say(q).text,/Already planned/);}
});
function timedPlan(){
 const say=setup();
 for(const [i,name,n] of [[1,'Read',18],[2,'Write',15],[3,'Review',10],[4,'Walk',5]]){
   say('plan today '+name);say('estimate task '+i+' at '+n+' minutes');
 }
 say('finish task 4');say('plan today Stretch');
 return q=>{const r=say(q);assert.ok(r?.private);return r.text;};
}
test('save and validate daily estimates',()=>{
 const say=timedPlan();assert.match(say('estimate task 1 at 0 minutes'),/1440/);
 assert.match(say('estimate task 2 at 12 minutes'),/Write — 12 min/);
 assert.match(say('how much work is left'),/40 estimated/);
});
test('remove one estimate without deleting the task',()=>{
 const say=timedPlan();say('clear estimate for task 1');assert.match(say('which tasks need estimates'),/Read — unestimated/);
});
test('find missing estimates by original task number',()=>assert.equal(timedPlan()('which tasks need estimates'),'5. Stretch — unestimated'));
test('remaining work excludes finished tasks and reports uncertainty',()=>assert.match(timedPlan()('how much work is left'),/43 estimated.*estimates — 1/));
test('shortest first leaves source order intact',()=>{
 const say=timedPlan();assert.match(say('shortest task first'),/^3\. Review.*\n2\. Write.*\n1\. Read.*\n5\. Stretch/);
 assert.match(say('show daily plan'),/^1\. ○ Read/);
});
test('individual time filter excludes finished and unknown tasks',()=>assert.equal(timedPlan()('which tasks fit in 12 minutes'),'3. Review — 10 min'));
test('time block chooses a better fit than greedy checklist order',()=>{
 const r=timedPlan()('plan a 25 minute block');assert.match(r,/Write.*\n3\. Review.*\n25 min planned, 0 min free/);assert.doesNotMatch(r,/Read|Walk/);
});
test('local deadline feasibility handles missing estimates, past deadlines and shortfalls',()=>{
 const say=timedPlan();assert.match(say('can I finish by 13:00?'),/Estimate/);
 say('estimate task 5 at 7 minutes');assert.match(say('can I finish by 13:00?'),/10 minutes to spare/);
 assert.match(say('can I finish by 12:30?'),/short by 20/);
 assert.match(say('can I finish by 11:30?'),/passed today/);
});
test('actual durations need completion and reopening invalidates the total',()=>{
 const say=timedPlan();
 assert.match(say('task 1 took 10 minutes'),/Finish/);
 assert.match(say('task 4 took 8 minutes'),/Difference from estimate — \+3/);
 say('reopen task 4');say('finish task 4');
 assert.match(say('where did my time go'),/0 recorded/);
});
test('remove a duration without altering the completed task',()=>{
 const say=timedPlan();say('task 4 took 4 minutes');say('forget actual time for task 4');
 assert.match(say('which finished tasks need times'),/Walk — 5 min/);
});
test('duration gaps exclude pending and already timed tasks',()=>{
 const say=timedPlan();say('finish task 2');say('task 4 took 1 minute');
 assert.equal(say('which finished tasks need times'),'2. Write — 15 min');
});
test('time breakdown ranks recorded totals without double counting corrections',()=>{
 const say=timedPlan();say('finish task 1');say('task 1 took 25 minutes');say('task 1 took 15 minutes');say('task 4 took 5 minutes');
 assert.match(say('where did my time go'),/20 recorded minutes.*\n1\. Read — 15 min \(75%\)\n4\. Walk — 5 min \(25%\)/);
});
test('signed bias and absolute error use only paired estimates and totals',()=>{
 const say=timedPlan();say('finish task 1');say('task 1 took 15 minutes');say('task 4 took 8 minutes');say('finish task 5');say('task 5 took 35 minutes');
 assert.match(say('how accurate are my estimates'),/2 paired tasks.*— 0 min.*absolute error — 3 min/);
});
test('prior exact task median excludes unrelated tasks and leaves today unchanged',()=>{
 const data=new Map(),store={getItem:k=>data.get(k),setItem:(k,v)=>data.set(k,v)};
 let day=1;
 const ask=q=>T.brain('owner',()=>store,()=>store,()=>new Date(2026,11,day,12).getTime()).respond(q).text;
 for(const n of [10,21,120]){ask('plan today Walk');ask('finish task 1');ask('task 1 took '+n+' minutes');day++;}
 ask('plan today walk');ask('plan today Walk dog');
 assert.match(ask('suggest an estimate for task 1'),/21 min/);
 assert.match(ask('suggest an estimate for task 2'),/at least two/);
 assert.match(ask('which tasks need estimates'),/1. walk/);
 day=35;ask('plan today Walk');assert.match(ask('suggest an estimate for task 1'),/at least two/);
});
function templateSetup(){
 const say=timedPlan();say('save daily template');return say;
}
test('template append leaves the current plan intact and blocks case duplicates',()=>{
 const say=templateSetup();assert.match(say('add to daily template Rest'),/6\. Rest/);
 assert.match(say('add to daily template REST'),/Already/);assert.doesNotMatch(say('show daily plan'),/Rest/);
});
test('rename template item preserves duration and rejects duplicates',()=>{
 const say=templateSetup();assert.match(say('rename template item 1 to Walk'),/Already/);
 say('rename template item 1 to Study');assert.match(say('show daily template'),/Study • 18 min/);
});
test('remove a template row independently of the plan',()=>{
 const say=templateSetup();say('remove template item 1');
 assert.doesNotMatch(say('show daily template'),/Read/);assert.match(say('show daily plan'),/Read/);
});
test('template reorder persists and checks bounds',()=>{
 const say=templateSetup();say('move template item 1 to position 3');say('move template item 2 to position 12');
 assert.match(say('show daily template'),/^1\. Write.*\n2\. Review.*\n3\. Read/);
});
test('template budget is independent from existing daily estimates',()=>{
 const say=templateSetup();say('budget 30 minutes for template item 1');
 assert.match(say('show daily template'),/Read • 30 min/);assert.match(say('how much work is left'),/^43 /);
});
test('template forecast reports unknown durations',()=>{
 assert.match(templateSetup()('how long is my daily template'),/^48 estimated minutes.*— 1/);
});
test('preview detects capacity issues without writing any tasks',()=>{
 const say=templateSetup();say('clear daily plan');
 for(let i=0;i<7;i++)say('plan today Other '+i);
 const before=say('show daily plan');assert.match(say('preview daily template'),/Over capacity by 2.*Would add 5/);
 assert.equal(say('show daily plan'),before);
});
test('single template item import resets completion and ignores duplicate requests',()=>{
 const say=templateSetup();say('clear daily plan');say('use template item 4');
 assert.equal(say('use template item 4'),'Already planned.');assert.match(say('show daily plan'),/^1\. ○ Walk$/);
});
test('whole template preserves estimates but not recorded time',()=>{
 const say=timedPlan();say('task 4 took 10 minutes');say('save daily template');say('clear daily plan');say('use daily template');
 assert.match(say('how much work is left'),/^48 /);say('finish task 4');assert.match(say('which finished tasks need times'),/Walk/);
});
test('yesterday carryover keeps estimates on unfinished tasks',()=>{
 const data=new Map(),store={getItem:k=>data.get(k),setItem:(k,v)=>data.set(k,v)};
 let day=1;const ask=q=>T.brain('owner',()=>store,()=>store,()=>new Date(2026,11,day,12).getTime()).respond(q).text;
 ask('plan today Study');ask('estimate task 1 at 37 minutes');day++;ask('carry unfinished tasks');
 assert.match(ask('how much work is left'),/^37 /);
});
function reflections(){
 const data=new Map(),store={getItem:k=>data.get(k),setItem:(k,v)=>data.set(k,v)};
 let day=10;
 const ask=q=>{const r=T.brain('owner',()=>store,()=>store,()=>new Date(2026,11,day,12).getTime()).respond(q);assert.ok(r?.private);return r.text;};
 ask('log challenge Distractions');ask('log lesson Close extra tabs');
 day++;ask('log lesson Review');
 day++;ask('log challenge distractions');ask('log gratitude Time');
 return ask;
}
test('complete older reflections accessible through bounded pages',()=>{
 const ask=reflections();for(let i=0;i<12;i++)ask('log win Entry '+i);
 assert.match(ask('show reflections'),/Page 1 of 2/);
 assert.match(ask('show reflections page 2'),/1\. .*Distractions/);
 assert.match(ask('show reflections page 3'),/Choose a page/);
});
test('daily reflection numbers correspond to edit targets across dates',()=>{
 const ask=reflections();assert.match(ask('daily reflection'),/5\. .*Time/);
 ask('edit reflection 5 Peace');assert.match(ask('daily reflection'),/5\. .*Peace/);
});
test('specific date lookup validates calendar and retention',()=>{
 const ask=reflections();assert.match(ask('reflections on 2026-12-11'),/^3\. .*Review$/);
 assert.match(ask('reflections on 2026-11-31'),/valid calendar/);
 assert.match(ask('reflections on 2026-10-20'),/last 30/);
});
test('correct category in place and preserve the date',()=>{
 const ask=reflections();ask('classify reflection 1 as win');
 assert.match(ask('review wins'),/2026-12-10 • win — Distractions/);
});
test('promote a reflection to a goal once',()=>{
 const ask=reflections();ask('turn reflection 2 into a goal');assert.match(ask('show goals'),/Close extra tabs/);
 assert.match(ask('turn reflection 2 into a goal'),/Already/);assert.match(ask('show reflections'),/Close extra tabs/);
});
test('convert a lesson to a daily task without duplicates',()=>{
 const ask=reflections();ask('turn reflection 3 into a task');assert.match(ask('show daily plan'),/Review/);
 assert.match(ask('turn reflection 3 into a task'),/Already/);
});
test('recurring challenges counted by calendar day',()=>assert.match(reflections()('which challenges keep coming back'),/Distractions • 2 days • last 2026-12-12/));
test('lessons on challenge days exclude unrelated dates',()=>{
 const r=reflections()('what did I learn on difficult days?');assert.match(r,/Close extra tabs/);assert.doesNotMatch(r,/Review/);
});
test('unfilled daily reflection categories are local to today',()=>assert.match(reflections()('what have I not reflected on today?'),/win, lesson, reflection$/));
test('editing cannot inflate category counts through duplicates',()=>{
 const ask=reflections();ask('log gratitude Friends');assert.match(ask('edit reflection 6 TIME'),/Already/);assert.match(ask('daily reflection'),/Friends/);
});
function responseHistory(){
 const data=new Map(),store={getItem:k=>data.get(k),setItem:(k,v)=>data.set(k,v)};
 let day=10;
 const ask=q=>{const r=T.brain('owner',()=>store,()=>store,()=>new Date(2026,11,day,12).getTime()).respond(q);assert.ok(r?.private);return r.text;};
 ask('when I rush, remind me to slow down');ask('log mistake rush');
 day=17;ask('log mistake rushed');ask('log mistake rush');
 day=18;ask('log mistake rushed');day=19;
 return {ask,next:n=>day+=n};
}
test('pause and resume one response without losing the rule',()=>{
 const {ask,next}=responseHistory();ask('pause response 1');assert.doesNotMatch(ask('log mistake rush'),/slow down/);
 next(1);ask('resume response 1');assert.match(ask('log mistake rush'),/slow down/);
});
test('practice is separate from observations',()=>{
 const {ask}=responseHistory(),before=ask('mistake history');assert.match(ask('practice response 1'),/slow down/);assert.equal(ask('mistake history'),before);
});
test('response can become a single pending task',()=>{
 const {ask}=responseHistory();ask('plan response 1');assert.match(ask('show daily plan'),/slow down/);assert.match(ask('plan response 1'),/Already/);
});
test('latest daily feedback replaces earlier ratings for that day',()=>{
 const {ask}=responseHistory();ask('response 1 helped');ask('response 1 did not help');assert.match(ask('which responses helped'),/0 of 1/);
});
test('helpfulness report respects the 30-day window and rule changes',()=>{
 const {ask,next}=responseHistory();ask('response 1 helped');next(1);ask('response 1 did not help');assert.match(ask('which responses helped'),/1 of 2/);
 next(29);assert.match(ask('which responses helped'),/0 of 1/);ask('when I rush, remind me to rest');assert.match(ask('which responses helped'),/no ratings/);
});
test('forget only the feedback',()=>{
 const {ask}=responseHistory();ask('response 1 helped');ask('forget feedback for response 1');assert.match(ask('which responses helped'),/no ratings/);assert.match(ask('show responses'),/slow down/);
});
test('review exact mistake links dates and response',()=>{
 const {ask}=responseHistory();assert.match(ask('review mistake 1'),/2 logged days.*\n.*2026-12-10.*2026-12-17\n.*— 2\n.*slow down/);
});
test('non-overlapping seven-day counts per label',()=>{
 const {ask}=responseHistory();assert.match(ask('compare mistake weeks'),/rushed • 0 → 2.*\n.*rush • 1 → 1/);
});
test('co-occurrence requires same local date',()=>{
 const {ask}=responseHistory();assert.match(ask('what else happened with mistake 1?'),/rushed • 2026-12-17$/);
});
test('merge variants counts each day once and preserves saved rules',()=>{
 const {ask}=responseHistory();ask('merge mistake 2 into 1');assert.match(ask('review mistake 1'),/3 logged days/);assert.doesNotMatch(ask('mistake history'),/rushed/);assert.match(ask('show responses'),/slow down/);
});
test('backdate a self-report, replace rather than duplicate and reject impossible dates',()=>{
 const say=setup();say('record check-in on 2026-12-20 calm');say('record check-in on 2026-12-20 tired');
 assert.match(say('record check-in on 2026-11-31 calm').text,/valid date/);
 assert.doesNotMatch(say('check-in timeline').text,/calm/);
});
test('specific day recall works after reload',()=>{
 const say=setup();say('check-in unsure');assert.equal(say('show check-in on 2026-12-22').text,'2026-12-22 — unsure');
});
test('selective historical removal leaves today alone',()=>{
 const say=setup();say('check-in calm');say('record check-in on 2026-12-21 tired');say('remove check-in on 2026-12-21');
 assert.equal(say('check-in timeline').text,'2026-12-22 — calm');
});
test('timeline sorts by date rather than insertion',()=>{
 const say=setup();say('check-in rushed');say('record check-in on 2026-12-12 calm');
 assert.match(say('check-in timeline').text,/rushed\n2026-12-12 — calm/);
});
test('seven-day gaps exclude recorded dates',()=>{
 const say=setup();say('check-in calm');const r=say('which check-ins are missing?').text;
 assert.match(r,/2026-12-16/);assert.doesNotMatch(r,/12-22|12-15/);
});
test('weekly self-report counts respect window boundaries',()=>{
 const say=setup();for(const d of [8,9,15,16])say('record check-in on 2026-12-'+String(d).padStart(2,'0')+' calm');
 assert.match(say('compare check-in weeks').text,/calm — 2 → 1/);
});
test('feeling lookup includes only matching journal dates',()=>{
 const say=setup();say('check-in calm');say('log win Patient');
 assert.match(say('what did I log when I felt calm?').text,/Patient/);assert.doesNotMatch(say('what did I log when I felt rushed?').text,/Patient/);
});
test('check-in snooze leaves manual check-ins and other coaching available',()=>{
 const say=setup();say('learn my habits');say('enable check-ins');say('snooze check-ins for 2 days');
 assert.match(say('coaching status').text,/Available/);assert.match(say('check-in calm').text,/calm/);
});
test('explain simultaneous check-in restrictions',()=>{
 const say=setup();assert.match(say('why are check-ins quiet?').text,/off.*paused/);
});
test('erase reports while preserving check-in consent',()=>{
 const say=setup();say('learn my habits');say('enable check-ins');say('check-in calm');say('clear feeling history');
 assert.match(say('show check-ins').text,/— on.*\nNo feelings/);
});
test('changing check-in length no longer silently cancels a snooze',()=>{
 const say=setup();say('learn my habits');say('enable check-ins');say('snooze check-ins for 2 days');say('shorter check-ins');
 assert.match(say('why are check-ins quiet?').text,/2880 minutes/);
});
function chartDays(){
 const data=new Map(),store={getItem:k=>data.get(k),setItem:(k,v)=>data.set(k,v)};
 let day=10;
 const open=()=>T.brain('owner',()=>store,()=>store,()=>new Date(2026,11,day,12).getTime());
 const ask=q=>open().respond(q);
 const observe=(market,frame)=>open().observe([{do:'chart',market,frame}]);
 ask('learn my habits');
 for(day=10;day<=12;day++)observe('xau','15m');
 day=19;observe('xag','1h');day=20;observe('xau','1h');
 return {ask,observe,setDay:n=>day=n};
}
test('page through long chart history with stable record identifiers',()=>{
 const {ask,observe,setDay}=chartDays();
 for(let i=21;i<=27;i++){setDay(i);for(const tf of ['1m','5m','15m','1h'])observe('xau',tf);}
 assert.match(ask('show chart history page 2').text,/1\. 2026-12-10 • Gold 15m/);
});
test('filter chart history by market and keep original ids',()=>{
 const {ask}=chartDays();assert.equal(ask('chart history for silver').text,'4. 2026-12-19 • Silver 1h');
});
test('market exclusion blocks future observations until explicitly restored',()=>{
 const {ask,observe}=chartDays();ask('exclude gold from chart learning');observe('xau','5m');
 assert.doesNotMatch(ask('show chart history').text,/Gold 5m/);
 ask('include gold in chart learning');observe('xau','5m');assert.match(ask('show chart history').text,/Gold 5m/);
});
test('erase one market without clearing others or the preference',()=>{
 const {ask}=chartDays();ask('remember gold 15m');ask('forget gold from chart learning');
 assert.match(ask('show chart history').text,/Silver/);assert.doesNotMatch(ask('show chart history').text,/Gold/);
 assert.match(ask('show memory').text,/Gold 15m/);
});
test('exclusion list survives clearing chart observations',()=>{
 const {ask}=chartDays();ask('exclude gold from chart learning');ask('forget habits');assert.equal(ask('show chart exclusions').text,'Gold');
});
test('reopen chart by observation through ordinary local task path',()=>{
 const {ask}=chartDays();assert.deepEqual(ask('reopen chart record 4').steps,T.plan('open silver 1h'));assert.equal(ask('reopen chart record 99').steps,undefined);
});
test('most frequent timeframe counts separate days per market',()=>{
 const {ask}=chartDays();assert.match(ask('what timeframe do I use for gold?').text,/15m • 3 distinct/);
});
test('compare chart weeks counts exact pairs separately',()=>{
 const {ask}=chartDays();assert.match(ask('compare chart weeks').text,/Gold 15m • 3 → 0/);
});
test('faded habits require three observations and seven days away',()=>{
 const {ask,observe}=chartDays();assert.match(ask('which chart habits have faded').text,/Gold 15m/);observe('xau','15m');assert.equal(ask('which chart habits have faded').text,'None yet.');
});
test('usual chart comparison never replaces explicit preference',()=>{
 const {ask}=chartDays();ask('remember silver 1h');assert.match(ask('does my usual chart match my habits').text,/Most recorded — Gold 15m/);
 assert.deepEqual(ask('open my usual chart').steps,T.plan('open silver 1h'));
});
function memoryBook(){
 const data=new Map(),store={getItem:k=>data.get(k),setItem:(k,v)=>data.set(k,v)};
 let day=10;
 const ask=q=>{const r=T.brain('owner',()=>store,()=>store,()=>new Date(2026,11,day,12).getTime()).respond(q);assert.ok(r?.private);return r.text;};
 ask('remember about me I prefer lists');ask('remember about me I like short calls');ask('remember about me I write at dawn');
 ask('tag memory 1 as Format');ask('tag memory 3 as routine');
 return {ask,advance:n=>day+=n};
}
test('one tag per memory with safe validation',()=>{
 const {ask}=memoryBook();ask('tag memory 1 as short-form');ask('tag memory 1 as invalid tag');
 assert.match(ask('memory details 1'),/Tag — short-form/);
});
test('clear tag without removing a memory',()=>{
 const {ask}=memoryBook();ask('untag memory 1');assert.match(ask('recall memory 1'),/prefer lists/);assert.doesNotMatch(ask('show memory tags'),/format/);
});
test('filtered memory ids refer to original records',()=>assert.equal(memoryBook().ask('memories tagged ROUTINE'),'3. I write at dawn'));
test('locate memories waiting for a tag',()=>assert.equal(memoryBook().ask('show untagged memories'),'2. I like short calls'));
test('count memories per tag',()=>{
 const {ask}=memoryBook();ask('tag memory 2 as format');assert.equal(ask('show memory tags'),'format • 2\nroutine • 1');
});
test('rename a tag across records and prevent implicit merges',()=>{
 const {ask}=memoryBook();ask('tag memory 2 as format');ask('rename memory tag format to routine');assert.match(ask('show memory tags'),/format • 2/);
 ask('rename memory tag format to style');assert.match(ask('show memory tags'),/style • 2/);
});
test('review intervals use local calendar dates and validate the range',()=>{
 const {ask}=memoryBook();assert.match(ask('review memory 1 every 25 days'),/2027-01-04/);
 ask('review memory 1 every 366 days');assert.match(ask('memory details 1'),/2027-01-04/);
});
test('due list excludes unscheduled memories and respects the exact date',()=>{
 const {ask,advance}=memoryBook();ask('review memory 3 every 7 days');advance(6);assert.match(ask('memories due for review'),/No matching/);
 advance(1);assert.equal(ask('memories due for review'),'3. I write at dawn');
});
test('confirming advances the next review without rewriting saved text',()=>{
 const {ask,advance}=memoryBook();ask('review memory 1 every 1 day');advance(2);assert.match(ask('confirm memory 1'),/2026-12-13/);
 assert.match(ask('recall memory 1'),/saved 2026-12-10/);
});
test('cancel a review independently of pinning',()=>{
 const {ask,advance}=memoryBook();ask('pin memory 1');ask('review memory 1 every 1 day');advance(2);ask('stop reviewing memory 1');
 assert.match(ask('memories due for review'),/No matching/);assert.match(ask('show pinned memory'),/prefer lists/);
});
test('memory details distinguish edits from confirmed statements',()=>{
 const {ask}=memoryBook();ask('confirm memory 1');assert.match(ask('memory details 1'),/Last confirmed — 2026-12-10/);
 ask('edit memory 1 I prefer diagrams');assert.match(ask('memory details 1'),/unconfirmed/);
});
test('due views preserve actual goal numbers',()=>{
 const say=setup();say('set deadline for goal 3 2026-12-22');assert.match(say('goals due today').text,/^3\. Read/);
 say('move goal 1 to position 2');assert.match(say('overdue goals').text,/^2\. Journal/);
});
test('win and lesson views keep original journal numbers',()=>{
 const ask=reflections();assert.match(ask('review lessons'),/^3\. .*Review\n2\. .*Close/);
 ask('log win Focus');assert.match(ask('review wins'),/^6\. /);
});
test('mistake history provides whole entries beyond the original display limit',()=>{
 const say=setup();for(let i=1;i<=22;i++)say('log mistake item '+i);
 assert.match(say('mistake history page 2').text,/^21\. .*item 21\n22\. .*item 22/);
});
test('search pages preserve original ids of older journal matches',()=>{
 const ask=reflections();for(let i=0;i<16;i++)ask('log lesson Note '+i);
 assert.match(ask('find reflection Note page 2'),/^6\. .*Note 0\nPage 2 of 2/);
});
test('overdue pinned text is withheld until confirmed',()=>{
 const {ask,advance}=memoryBook();ask('pin memory 1');ask('review memory 1 every 1 day');advance(1);
 assert.doesNotMatch(ask('review my progress'),/prefer lists/);ask('confirm memory 1');assert.match(ask('review my progress'),/prefer lists/);
});
test('next seven days of reviews sorted by due date',()=>{
 const {ask}=memoryBook();ask('review memory 1 every 7 days');ask('review memory 2 every 8 days');ask('review memory 3 every 3 days');
 assert.match(ask('upcoming memory reviews'),/^3\. 2026-12-13.*\n1\. 2026-12-17.*lists$/);
});
test('future deadline collisions report original ids and skip overdue goals',()=>{
 const say=setup();say('set deadline for goal 3 2026-12-24');
 assert.equal(say('which deadlines overlap').text,'2026-12-24 • 2. Review / 3. Read');
});
test('same next step and planned task appears once in recap',()=>{
 const say=setup();say('prioritize goal 2');say('plan the next step for goal 1');
 assert.equal(say('review my progress').text.match(/Study notes/g).length,1);
});

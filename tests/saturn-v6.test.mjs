import {test} from 'node:test';
import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
const T=createRequire(import.meta.url)('../assets/pet-tasks.js');
function goals(){
 const data=new Map(),storage={getItem:k=>data.get(k),setItem:(k,v)=>data.set(k,v),removeItem:k=>data.delete(k)};
 let time=new Date(2026,11,10,12).getTime();
 const advance=min=>time+=min*60000;
 const tab={getItem:k=>storage.getItem('tab:'+k),setItem:(k,v)=>storage.setItem('tab:'+k,v),removeItem:k=>storage.removeItem('tab:'+k)};
 const open=()=>T.brain('owner',()=>storage,()=>tab,()=>time);
 const brain=open();
 const ask=q=>{const r=brain.respond(q);assert.ok(r?.private,q);return r.text;};
 ask('add goal Journal daily');ask('add goal Journal weekly');ask('add goal Read');
 ask('next step for goal 1 Write a line');ask('set deadline for goal 1 2026-12-30');
 ask('worked on goal 1');advance(8*1440);ask('worked on goal 1');advance(1440);ask('worked on goal 1');
 ask('discuss goal 1');
 return {ask,advance,open,brain};
}
test('conversational goal selection accepts unique partial names and disambiguates collisions',()=>{
 const {ask}=goals();assert.match(ask('discuss goal weekly'),/2\. Journal weekly/);
 assert.match(ask('discuss goal journal'),/Which goal/);assert.match(ask('when is it due?'),/Choose a goal/);
});
test('focus follows reordered goals without changing priorities',()=>{
 const {ask}=goals();ask('prioritize goal 3');assert.match(ask('which goal are we discussing?'),/Goal 2 — Journal daily/);
});
test('relative navigation respects both ends of the goal list',()=>{
 const {ask}=goals();assert.match(ask('discuss the previous goal'),/No more/);
 assert.match(ask('discuss the next goal'),/Journal weekly/);assert.match(ask('discuss the previous goal'),/Journal daily/);
});
test('goal discussion can be dismissed separately from saved data',()=>{
 const {ask}=goals();ask('leave goal discussion');assert.match(ask('when is it due'),/Choose a goal/);assert.match(ask('show goals'),/Journal daily/);
});
test('contextual next step only uses the selected goal',()=>{
 const {ask}=goals();assert.match(ask('what is its next step?'),/Write a line/);ask('discuss goal Read');assert.match(ask('what is its next step?'),/No next step/);
});
test('contextual deadline expires and stays out of other tabs',()=>{
 const {ask,open,advance}=goals();assert.match(ask('when is it due?'),/2026-12-30/);
 assert.match(open().respond('when is it due?').text,/Choose/);advance(15);assert.match(ask('when is it due?'),/Choose/);
});
test('weekly consistency counts unique local days',()=>{
 const {ask}=goals();ask('worked on goal 1');assert.match(ask('how consistent have I been with it?'),/2 of the last 7 calendar days \(29%\)/);
});
test('gap list avoids assuming missing records are failures',()=>{
 const {ask}=goals();const r=ask('which days did I miss on this goal?');assert.match(r,/No effort logged.*12-13.*12-17/);assert.doesNotMatch(r,/12-18/);
});
test('previous and current effort windows do not overlap',()=>{
 assert.match(goals().ask('what changed for this goal?'),/previous seven days 1, latest seven 2.*\+1/);
});
test('best run includes the date range after the current streak ends',()=>{
 const {ask,advance}=goals();advance(1440);ask('discuss goal 1');assert.match(ask('how long is my best streak for it?'),/2 days, 2026-12-18 through 2026-12-19/);
});
function weekly(){
 const {ask}=goals();ask('aim for 3 days a week on this goal');return ask;
}
test('weekly goals persist and reject impossible frequencies',()=>{
 const {ask,open}=goals();ask('aim for 4 days a week on this goal');ask('aim for 8 days a week on this goal');
 assert.match(open().respond('weekly target dashboard').text,/2\/4 days/);
});
test('dashboard uses goal numbers and local Monday boundaries',()=>{
 const ask=weekly();ask('discuss goal 3');ask('aim for 2 days a week on this goal');
 assert.equal(ask('weekly target dashboard'),'1. Journal daily — 2/3 days\n3. Read — 0/2 days');
});
test('attention separates required today from impossible targets',()=>{
 const ask=weekly();ask('discuss goal 3');ask('aim for 2 days a week on this goal');
 assert.match(ask('which weekly targets need attention'),/Read — today needed/);
 ask('aim for 3 days a week on this goal');assert.match(ask('which weekly targets need attention'),/Read — too few/);
});
test('removing target preserves effort',()=>{
 const ask=weekly();ask('remove its weekly target');assert.match(ask('weekly target dashboard'),/No weekly/);assert.match(ask('progress for goal 1'),/2026-12-19/);
});
test('remaining capacity does not double count today',()=>assert.match(weekly()('how many days do I still need?'),/1 more day needed by 2026-12-20.*1/));
test('skip forecast distinguishes flexible and necessary days',()=>{
 const ask=weekly();ask('discuss goal 3');ask('aim for 1 day a week on this goal');
 assert.match(ask('can I skip today on this goal?'),/can skip/);
 ask('aim for 2 days a week on this goal');assert.match(ask('can I skip today on this goal?'),/needed/);
});
test('history excludes partial weeks at retention boundary',()=>{
 const r=weekly()('show its weekly history');assert.match(r,/2026-12-07 to 2026-12-13 — 1\/3/);assert.doesNotMatch(r,/2026-11-16|2026-12-14/);
});
test('date suggestion avoids days already logged',()=>assert.match(weekly()('when should I work on it?'),/created — 2026-12-20$/));
test('last week uses current target and prior Monday to Sunday',()=>assert.match(weekly()('did I meet my target last week?'),/1\/3 days last week/));
test('what-if leaves recorded effort unchanged',()=>{
 const ask=weekly();ask('discuss goal 3');ask('aim for 1 day a week on this goal');
 assert.match(ask('what if I work on it today?'),/Preview only.*1\/1/);assert.match(ask('weekly target dashboard'),/Read — 0\/1/);
});
test('batch catch-up validates all dates before writing and deduplicates days',()=>{
 const {ask}=goals();ask('record effort on 2026-12-12, 2026-12-20');assert.doesNotMatch(ask('progress for goal 1'),/12-12/);
 ask('record effort on 2026-12-12 and yesterday');assert.match(ask('progress for goal 1'),/12-10, 2026-12-12, 2026-12-18, 2026-12-19/);
});
test('remove only a selected historical effort day',()=>{
 const {ask}=goals();ask('remove effort on yesterday');assert.doesNotMatch(ask('progress for goal 1'),/12-18/);
 assert.match(ask('progress for goal 1'),/12-19/);
});
test('move a dated entry atomically and reject occupied dates',()=>{
 const {ask}=goals();assert.match(ask('move effort from yesterday to today'),/already/);
 ask('move effort from yesterday to 2026-12-17');assert.match(ask('progress for goal 1'),/12-17, 2026-12-19/);
});
test('single day lookup distinguishes missing evidence from missed effort',()=>{
 const {ask}=goals();assert.match(ask('did I work on it on 2026-12-11?'),/no entry/);assert.match(ask('did I work on it on yesterday?'),/effort recorded/);
});
test('bounded effort interval checks start and end dates inclusively',()=>{
 const {ask}=goals();assert.match(ask('show effort from 2026-12-18 to today'),/2 of 2/);
 assert.match(ask('show effort from today to yesterday'),/earlier/);
});
test('calendar marks missing and recorded dates across month boundary',()=>{
 const {ask}=goals();assert.match(ask('show its effort calendar'),/2026-11-20 to 2026-12-19.*\nMon.*[\s\S]*17· 18✓ 19✓/);
});
test('weekday profile counts separate logged dates',()=>assert.match(goals().ask('which weekdays do I work on it?'),/Thu • 1\nFri • 1\nSat • 1\nSun • 0/));
test('median gaps exclude both logged endpoints',()=>assert.match(goals().ask('what is my usual gap between sessions?'),/3\.5/));
test('returns after unlogged days exclude first record',()=>assert.match(goals().ask('how often do I restart this goal?'),/— 1\./));
test('weekday and weekend comparison uses real calendar denominators',()=>assert.match(goals().ask('compare weekdays and weekends for this goal'),/Weekdays 2\/21 • weekends 1\/9/));
test('Monday calendar includes the opening Sunday of a six-row window',()=>{
 const {ask,advance}=goals();advance(2880);ask('discuss goal 1');ask('record effort on 2026-11-22');
 assert.match(ask('show its effort calendar'),/22✓/);
});
function milestones(){
 const env=goals();
 env.ask('add milestone Draft outline');env.ask('add milestone Review draft');
 return env;
}
test('milestones require a selected goal and reject duplicate labels',()=>{
 const {ask,open}=milestones();assert.match(ask('add milestone draft outline'),/already exists/);
 assert.match(open().respond('add milestone Extra').text,/Choose a goal/);
});
test('milestone list stays with the goal after rename and reload',()=>{
 const {ask,open}=milestones();ask('rename goal 1 Daily notes');const b=open();b.respond('discuss goal Daily notes');
 assert.match(b.respond('show milestones').text,/Daily notes\n1. ○ Draft outline/);
});
test('editing preserves completion date and avoids merging entries',()=>{
 const {ask}=milestones();ask('finish milestone 1');ask('edit milestone 1 First draft');
 assert.match(ask('show milestones'),/✓ First draft • 2026-12-19/);assert.match(ask('edit milestone 2 First draft'),/already exists/);
});
test('move milestone changes only the selected goal sequence',()=>{
 const {ask}=milestones();ask('move milestone 2 to position 1');assert.match(ask('show milestones'),/1. ○ Review draft/);
 ask('discuss goal 2');assert.doesNotMatch(ask('show milestones'),/Review draft/);
});
test('remove milestone keeps other entries and saved goal',()=>{
 const {ask}=milestones();ask('remove milestone 1');assert.match(ask('show milestones'),/Journal daily\n1. ○ Review draft/);
});
test('completion date survives repeat completion and does not complete the goal',()=>{
 const {ask,advance}=milestones();ask('finish milestone 1');advance(1440);ask('discuss goal 1');
 assert.match(ask('finish milestone 1'),/2026-12-19/);assert.match(ask('show goals'),/Journal daily/);
});
test('reopening a milestone removes the previous completion date',()=>{
 const {ask}=milestones();ask('finish milestone 1');ask('reopen milestone 1');assert.doesNotMatch(ask('show milestones'),/2026-12-19/);
});
test('next milestone skips completed items and handles exhausted plans',()=>{
 const {ask}=milestones();ask('finish milestone 1');assert.equal(ask('next milestone'),'2. Review draft');
 ask('finish milestone 2');assert.match(ask('next milestone'),/All milestones finished/);
});
test('daily copy is independent and protected against duplicate planning',()=>{
 const {ask}=milestones();ask('finish milestone 1');ask('plan next milestone');assert.match(ask('plan milestone 2'),/Already planned/);
 ask('finish task 1');assert.match(ask('show milestones'),/○ Review draft/);
});
test('milestone progress measures completion separately from logged days',()=>{
 const {ask}=milestones();ask('finish milestone 2');assert.match(ask('milestone progress'),/1 of 2 complete \(50%\)/);
});
test('milestone dashboard covers goals in priority order',()=>{
 const {ask}=milestones();ask('discuss goal 3');ask('add milestone Pick book');ask('prioritize goal 3');
 assert.match(ask('milestone dashboard'),/1. Read — 0\/1 complete\n2. Journal daily — 0\/2/);
});
test('reopening an archived goal restores its milestone status',()=>{
 const {ask}=milestones();ask('finish milestone 1');ask('complete goal 1');ask('reopen goal 1');ask('discuss goal Journal daily');
 assert.match(ask('show milestones'),/✓ Draft outline • 2026-12-19/);
});
test('blockers retain reasons and prevent direct planning',()=>{
 const {ask}=milestones();ask('block milestone 1 because Waiting for notes');
 assert.match(ask('plan milestone 1'),/Blocked — Waiting for notes/);
});
test('unblocking restores eligibility without losing order',()=>{
 const {ask}=milestones();ask('block milestone 1 because Busy');ask('unblock milestone 1');
 assert.match(ask('next milestone'),/^1. Draft/);
});
test('next planning bypasses blockers and explains an entirely blocked list',()=>{
 const {ask}=milestones();ask('block milestone 1 because Busy');assert.match(ask('plan next milestone'),/Review draft/);
 ask('block milestone 2 because Busy');assert.match(ask('next milestone'),/pending milestones are blocked/);
});
test('blocked items can be reviewed across goals',()=>{
 const {ask}=milestones();ask('block milestone 1 because Pending');ask('discuss goal 2');ask('add milestone Pick topic');ask('block milestone 1 because Research');
 assert.match(ask('blocked milestones'),/Journal daily.*Pending\nJournal weekly.*Research/);
});
test('schedule milestones with validated local dates',()=>{
 const {ask}=milestones();ask('schedule milestone 1 for tomorrow');ask('schedule milestone 1 for 2026-02-30');
 assert.match(ask('show milestones'),/due 2026-12-20/);
});
test('unscheduling leaves the goal deadline intact',()=>{
 const {ask}=milestones();ask('schedule milestone 1 for tomorrow');ask('unschedule milestone 1');
 assert.doesNotMatch(ask('show milestones'),/due/);assert.match(ask('when is it due'),/12-30/);
});
test('current week list excludes next Monday',()=>{
 const {ask}=milestones();ask('schedule milestone 1 for 2026-12-21');ask('schedule milestone 2 for tomorrow');
 assert.equal(ask('milestones due this week'),'Journal daily • 2. Review draft • due 2026-12-20');
});
test('overdue milestones exclude completed work',()=>{
 const {ask,advance}=milestones();ask('schedule milestone 1 for today');ask('schedule milestone 2 for today');ask('finish milestone 2');
 advance(1440);assert.equal(ask('overdue milestones'),'Journal daily • 1. Draft outline • due 2026-12-19');
});
test('flag deadlines after a parent goal deadline',()=>{
 const {ask}=milestones();ask('schedule milestone 1 for 2026-12-31');assert.match(ask('milestone deadline conflicts'),/Draft outline/);
 ask('extend goal 1 by 1 day');assert.match(ask('milestone deadline conflicts'),/No matching/);
});
test('milestone estimates copied to daily work independently',()=>{
 const {ask}=milestones();ask('estimate milestone 1 at 35 minutes');ask('plan milestone 1');ask('estimate milestone 1 at 50 minutes');
 assert.match(ask('how much work is left'),/^35 /);
});
test('separate ready and blocked workload with unknowns',()=>{
 const {ask}=milestones();ask('estimate milestone 1 at 30 minutes');ask('estimate milestone 2 at 25 minutes');ask('block milestone 2 because Wait');ask('add milestone Publish');
 assert.equal(ask('milestone workload'),'Ready — 30 min. Blocked — 25 min. Unestimated — 1.');
});
test('session recap surfaces earliest overdue secondary goal without reprioritizing',()=>{
 const {ask,brain}=goals();ask('set deadline for goal 3 2026-12-18');
 assert.match(brain.recap(true),/^Deadline to review — Read.*\nYour focus today — Journal daily/);
 assert.match(ask('show goals'),/^1. Journal daily/);
});
test('recap chooses the first unblocked milestone if no explicit next step exists',()=>{
 const {ask,brain}=milestones();ask('clear next step for goal 1');ask('block milestone 1 because Waiting');ask('plan next milestone');
 assert.match(brain.recap(true),/Next milestone — Review draft/);assert.doesNotMatch(brain.recap(true),/Next task/);
});
test('session recap identifies a required effort day, then stops once logged',()=>{
 const {ask,brain}=goals();ask('prioritize goal 3');ask('discuss goal 1');ask('aim for 2 days a week on this goal');
 assert.match(brain.recap(true),/every remaining day/);ask('worked on goal 1');assert.doesNotMatch(brain.recap(true),/every remaining day/);
});
test('recurring mistake recap uses the saved response unless paused',()=>{
 const {ask,advance,brain}=goals();ask('when I hurry, remind me to slow down');ask('log mistake hurry');advance(1440);ask('log mistake hurry');
 assert.match(brain.recap(true),/slow down/);ask('pause response 1');assert.doesNotMatch(brain.recap(true),/slow down/);
});
test('equally frequent mistakes favor the latest observation',()=>{
 const {ask,advance,brain}=goals();ask('log mistake Old');ask('log mistake New');advance(1440);ask('log mistake Old');advance(1440);ask('log mistake New');
 assert.match(brain.recap(true),/“New”/);assert.doesNotMatch(brain.recap(true),/“Old”/);
});
test('planning-only setting hides personal recap topics even after personality reset',()=>{
 const {ask,open}=goals();ask('remember about me Sensitive detail');ask('pin memory 1');ask('use planning only recaps');ask('reset personality');
 assert.doesNotMatch(open().recap(true),/Sensitive/);assert.match(open().recap(),/Sensitive/);
 ask('include personal recap topics');assert.match(open().recap(true),/Sensitive/);
});
test('skip applies only to automatic recaps until local midnight',()=>{
 const {ask,advance,brain}=goals();ask('skip recaps today');assert.equal(brain.recap(true),'');assert.match(brain.recap(),/Journal/);
 advance(720);assert.match(brain.recap(true),/Journal/);
});
test('preview reproduces automatic recap with current privacy and length settings',()=>{
 const {ask,brain}=goals();ask('brief recaps');assert.equal(ask('preview session recap'),brain.recap(true));
 ask('disable session recap');assert.match(ask('preview session recap'),/No automatic/);
});
test('missing recap diagnostics identify concurrent suppression conditions',()=>{
 const {ask}=goals();ask('skip recaps today');ask('disable session recap');ask('snooze coaching 15 minutes');
 assert.match(ask('why is my recap missing?'),/disabled.*snooze.*Skipped/);
});
function topics(){
 const {brain,advance,open}=goals();
 brain.respond('remember silver 15m');
 brain.remember({market:'xau',intent:'trend',secret:'private'},'gold');
 advance(3);brain.remember({market:'xag',intent:'levels'},'gold');
 advance(2);brain.remember({market:'xag',intent:'price'},'gold');
 return {ask:(q,chart='gold')=>brain.respond(q,chart),brain,advance,open};
}
test('market history shows distinct recent topics without carrying earlier turns across reloads',()=>{
 const {ask,open,brain}=topics();brain.remember({market:'xag',intent:'price'},'gold');
 const r=ask('show recent market topics');assert.ok(r.private);assert.match(r.text,/3\. Gold • trend • 5 min/);assert.doesNotMatch(r.text,/private|4\./);
 assert.doesNotMatch(open().respond('show recent market topics').text,/Gold/);
});
test('clear older market topics independently of the current one',()=>{
 const {ask}=topics();ask('forget earlier market topics');assert.match(ask('show recent market topics').text,/Silver • price/);assert.doesNotMatch(ask('show recent market topics').text,/2\./);
});
test('explain follow-up market precedence',()=>{
 const {ask,brain}=topics();assert.match(ask('which market will you use?').text,/Silver — recent/);
 assert.match(ask('which market will you use?','EUR/USD').text,/active chart/);brain.remember(null);
 assert.match(ask('which market will you use?','').text,/saved chart/);
});
test('topic expiry information is accurate and does not extend retention',()=>{
 const {ask,advance}=topics();advance(28);assert.match(ask('how long will you remember this topic?').text,/2 minutes/);
 assert.doesNotMatch(ask('show recent market topics').text,/Gold/);advance(2);assert.match(ask('show recent market topics').text,/No recent/);
});
test('refresh requests a new local answer without replaying stored text',()=>{
 assert.deepEqual(topics().ask('refresh my last market question').ask,{market:'xag',intent:'price'});
});
test('previous market skips multiple topics for the same symbol',()=>{
 assert.deepEqual(topics().ask('back to the previous market').ask,{market:'xau',intent:'trend'});
});
test('transfer latest intent explicitly to the selected chart or usual preference',()=>{
 const {ask,brain}=topics();brain.remember({market:'eurusd',intent:'levels'});
 assert.deepEqual(ask('same question on this chart').ask,{market:'xau',intent:'levels'});
 assert.deepEqual(ask('same question on my usual market').ask,{market:'xag',intent:'levels'});
 assert.equal(ask('same question on this chart','').ask,undefined);
});
test('numbered revisit rejects stale and out of bounds history references',()=>{
 const {ask,brain}=topics();assert.deepEqual(ask('revisit market topic 2').ask,{market:'xag',intent:'levels'});
 assert.equal(ask('revisit market topic 0').ask,undefined);brain.remember(null);assert.equal(ask('revisit market topic 2').ask,undefined);
});
test('follow-up can change question on a numbered prior symbol',()=>{
 assert.deepEqual(topics().ask('positioning for market topic 3').ask,{market:'xau',intent:'cot'});
});
test('last question by market uses known aliases and never executes free-form requests',()=>{
 const {ask}=topics();assert.deepEqual(ask('resume my last question about XAUUSD').ask,{market:'xau',intent:'trend'});
 assert.equal(ask('resume my last question about buy gold').ask,undefined);
});
test('a bare symbol resolves a requested analysis instead of changing it to price',()=>{
 const {brain,advance}=goals();
 assert.match(brain.respond('support?').text,/Which market/);
 assert.deepEqual(brain.respond('XAUUSD').ask,{market:'xau',intent:'levels'});
 assert.equal(brain.respond('silver'),null);
 brain.respond('trend?');advance(2);assert.equal(brain.respond('gold'),null);
 brain.respond('trend?');brain.respond('show goals');assert.equal(brain.respond('gold'),null);
});
test('pending intent can be inspected without consuming the prompt',()=>{
 const {brain}=goals();brain.respond('positioning?');
 assert.match(brain.respond('what market question is pending?').text,/positioning/);
 assert.deepEqual(brain.respond('silver').ask,{market:'xag',intent:'cot'});
});
test('cancelling a clarification leaves other settings intact',()=>{
 const {brain}=goals();brain.respond('remember silver 15m');brain.respond('trend on this chart');
 brain.respond('cancel market question');assert.equal(brain.respond('gold'),null);
 assert.deepEqual(brain.respond('open my usual chart').steps,T.plan('open silver 15m'));
});
test('pending reference can resolve after switching chart, with retry when unavailable',()=>{
 const {brain}=goals();brain.respond('trend?');assert.match(brain.respond('this chart').text,/unavailable/);
 assert.deepEqual(brain.respond('this chart','EUR/USD').ask,{market:'eurusd',intent:'trend'});
 brain.respond('remember silver 15m');brain.respond('levels on this chart');
 assert.deepEqual(brain.respond('my usual market').ask,{market:'xag',intent:'levels'});
});
test('correct the market without losing the previous question type',()=>{
 const {ask}=topics();assert.deepEqual(ask('No, I meant EUR/USD').ask,{market:'eurusd',intent:'price'});
 assert.equal(ask('I meant buy gold'),null);
});
test('market topic filtering retains original references',()=>{
 const {ask}=topics();assert.equal(ask('market topics for gold').text,'3. Gold • trend');
});
test('chart opening from a prior topic validates both index and timeframe',()=>{
 const {ask}=topics();assert.deepEqual(ask('open market topic 3 on 15m').steps,T.plan('open gold 15m'));
 assert.equal(ask('open market topic 3 on 17m').steps,undefined);assert.equal(ask('open market topic 9 on 1h').steps,undefined);
});
test('selective topic removal promotes only the next valid topic with original expiry',()=>{
 const {ask,advance}=topics();ask('forget market topic 2');assert.equal(ask('forget market topic 1').resetTopic,true);
 assert.deepEqual(ask('refresh my last market question').ask,{market:'xau',intent:'trend'});
 advance(25);assert.equal(ask('refresh my last market question').ask,undefined);
});

import {test} from 'node:test';
import assert from 'node:assert/strict';
import T from '../assets/pet-tasks.js';

function page(){
 const data=new Map(),f={time:new Date(2026,11,1,12).getTime()};
 const store=()=>({getItem:k=>data.get(k),setItem:(k,v)=>{if(f.fail)throw Error('full');data.set(k,v)},removeItem:k=>data.delete(k)});
 let brain;
 f.tab=()=>T.brain('member',store,store,()=>f.time);
 f.reload=()=>{brain=T.brain('member',store,store,()=>f.time)};f.reload();
 f.at=(day,hour=12)=>{f.time=new Date(2026,11,day,hour).getTime()};
 f.ask=q=>brain.respond(q)?.text;
 f.private=q=>{const r=brain.respond(q);assert.equal(r?.private,true,q);return r.text};
 f.snapshot=()=>JSON.stringify([...data]);f.preview=()=>brain.recap(true,true);
 f.recap=()=>brain.recap(true);
 f.ask('learn my habits');return f;
}
function ready(){
 const f=page();f.ask('enable goal coaching');f.ask('my goal is Read');f.ask('my goal is Write');
 f.review=(i=1)=>f.private('review steps for goal '+i);
 f.confirm=(i=1)=>f.private('confirm step change for goal '+i);
 f.edit=(q,i=1)=>{assert.match(f.private(q),/confirm step change/);assert.match(f.confirm(i),/saved/)};
 f.add=(name='Read one page',i=1)=>f.edit('add step for goal '+i+' '+name,i);
 f.enable=()=>f.private('enable step reminders for goal 1');
 return f;
}
const scope=' for step 1 of goal 1';
const enable='enable focus window for goal 1',confirm='confirm focus observation for goal 1',review='review focus window for goal 1',show='show focus observations for goal 1';
function setup(){
 const f=ready();assert.match(f.private(enable),/enabled/);
 f.record=(d,h,state='focused',goal=1)=>{
  f.at(d,h);assert.match(f.private(state+' now for goal '+goal),/confirm focus observation/);
  assert.match(f.private('confirm focus observation for goal '+goal),/saved/);
 };
 f.compare=(a,b)=>{for(let i=0;i<a.length;i++){
  f.record(i+1,9,a[i]?'focused':'distracted');f.record(i+1,14,b[i]?'focused':'distracted');
 }};
 return f;
}
const ask='What should I work on now?',why='why this task now',proof='show task evidence',more='another task now',start='start matching recall',opt='enable practice recommendations';
function two(){
 const f=setup();f.add();f.add('Write outline',2);f.private('enable focus window for goal 2');f.private(opt);
 f.card=(goal=2)=>{f.ask('remember about me A private answer');f.private('preview recall memory 1 for goal '+goal+' cue What was my idea?');f.private('save recall card');f.private('enable recall invitations')};
 return f;
}
function ranked(){
 const f=two();
 for(let n=1;n<4;n++){
  f.record(n,9,'distracted');f.record(n,9,'focused',2);f.record(n,14);f.record(n,14,'distracted',2);
 }
 f.at(4,9);return f;
}
const limit='I only have 8 minutes',pause='pause this suggestion',alternatives='show task alternatives',resume='resume paused task',undo='undo task choice',clear='remove task time limit';
const choose='choose step 1 of goal 2',assume='assume step 1 of goal 2 takes 6 minutes';
function timed(f=ranked(),a=5,b=15){
 for(const [i,title,n] of [[1,'Read one page',a],[2,'Write outline',b]]){
  f.ask('plan today '+title);if(n)f.ask('estimate task '+i+' at '+n+' minutes');
 }
 f.private(ask);return f;
}
const launch='start work session',ok='confirm work session',status='work session status',interrupt='pause work session',go='resume work session',end='end work session',cancel='cancel work session';
const last='review last work session',history='review work feedback'+scope,forget='forget work feedback'+scope;
const report='report work session ',yes='confirm work feedback',no='cancel work feedback',suggest='try suggested duration',scoped='what should I work on now for goal 1';
const short='too long next 3 minutes',long='too short next 8 minutes',correct='correct work feedback on 2026-12-01 ';
function readySessions(){
 const f=two();
 f.begin=(n,i=1)=>{f.at(n,9);f.private(ask.slice(0,-1)+' for goal '+i);assert.match(f.private(launch+' for 5 minutes'),/Private preview/);assert.match(f.private(ok),/Started/)};
 f.done=(n,r,i)=>{f.begin(n,i);f.time+=65000;f.private(end);if(r){assert.match(f.private(report+r),/Private preview/);assert.match(f.private(yes),/saved/)}};
 return f;
}
function learned(){const f=readySessions();f.done(1,short);f.done(2,short);f.at(3,9);return f}
test('tab review separates paused, running and originally approved time',()=>{
 const f=readySessions();f.begin(1);f.time+=60000;f.private(interrupt);f.time+=30000;f.private('shorten work session to 2 minutes left');f.private(end);
 assert.match(f.private(last),/timer 1m 0s.*paused 0m 30s.*original target 5 min/);
});
test('unrated timer and cancelled preview create no work history',()=>{
 const f=readySessions(),before=f.snapshot();f.done(1);assert.match(f.private(report+short),/up to 30 days/);f.private(no);assert.equal(before,f.snapshot());
});
test('report saves preference only after confirmation',()=>{
 const f=readySessions();f.done(1,short);f.reload();assert.match(f.private(history),/12-01 • planned 5 min • too long • next 3 min/);
 assert.doesNotMatch(f.snapshot(),/paused 0m|timer 1m|original target/);
});
test('contradictory preference is rejected and retry stays scoped',()=>{
 const f=readySessions();f.done(1);assert.match(f.private(report+'too long next 9 minutes'),/Nothing saved/);assert.match(f.private(report+long),/next 8 min/);
});
test('today is excluded from learning',()=>{
 const f=readySessions();f.done(1,short);f.done(2,short);assert.match(f.private(history),/Need the latest/);assert.doesNotMatch(f.private(scoped),/Suggested timer/);
});
test('two distinct earlier requests support an opt-in preview only',()=>{
 const f=learned(),before=f.snapshot();assert.match(f.private(scoped),/Suggested timer • 3 min.*12-02.*12-01/);assert.match(f.private(suggest),/Private preview.*3 min/);assert.match(f.private(status),/Preview only/);assert.equal(before,f.snapshot());
});
test('a different latest preference withdraws the older consensus',()=>{
 const f=learned();f.done(3,long);f.at(4);assert.doesNotMatch(f.private(scoped),/Suggested timer/);
});
test('dissenting date shown alongside two matching dates',()=>{
 const f=readySessions();f.done(1,short);f.done(2,long);f.done(3,short);f.at(4);assert.match(f.private(scoped),/Different request • 8 min on 2026-12-02/);
});
test('unsure is visible but supplies no preference',()=>{
 const f=readySessions();f.done(1,'unsure');f.done(2,'just right');f.at(3);assert.match(f.private(history),/just right • next 5 min.*\n.*unsure.*\nNeed the latest/);
});
test('second same-day session never silently replaces first report',()=>{
 const f=readySessions();f.done(1,short);f.done(1);assert.match(f.private(report+long),/One report per day/);
});
test('explicit correction recomputes suggestions',()=>{
 const f=learned();f.private(history);assert.match(f.private(correct+long),/replace too long/);f.private(yes);assert.doesNotMatch(f.private(scoped),/Suggested timer/);
});
test('one date can be erased independently',()=>{
 const f=learned();f.private(history);f.private(correct+'remove');assert.match(f.private(yes),/erased/);const s=f.private(history);assert.match(s,/12-02/);assert.doesNotMatch(s,/12-01/);
});
test('forgetting is reversible until confirmation and scoped to one step',()=>{
 const f=learned();f.done(3,long,2);f.private(forget);f.private(no);assert.match(f.private(history),/12-02/);
 f.private(forget);f.private(yes);assert.doesNotMatch(f.private(history),/12-02/);assert.match(f.private('review work feedback for step 1 of goal 2'),/12-03/);
});
test('forget habits erases work feedback too',()=>{
 const f=learned();f.ask('forget habits');assert.doesNotMatch(f.snapshot(),/workRatings/);
});
test('cross-tab opt out retires approval',()=>{
 const f=readySessions();f.done(1);f.private(report+short);f.tab().respond('disable practice recommendations');assert.doesNotMatch(f.private(yes),/feedback saved/);assert.doesNotMatch(f.snapshot(),/workRatings/);
});
test('expired session and reload cannot revive approval',()=>{
 const f=readySessions();f.done(1);f.time+=120000;assert.match(f.private(last),/fresh/);f.done(2);f.private(report+short);f.reload();assert.match(f.private(yes),/fresh/);
});
test('a requested duration never changes the default daily estimate',()=>{
 const f=learned();f.ask('plan today Read one page');f.ask('estimate task 1 at 9 minutes');f.private(scoped);assert.match(f.private(launch),/9 min/);
});
test('stored feedback expires after 30 days',()=>{
 const f=learned();f.at(33);assert.doesNotMatch(f.private(history),/12-01|12-02|Suggested timer/);
});
test('a recommended duration cannot bypass a tighter time budget',()=>{
 const f=learned();f.ask('plan today Read one page');f.ask('estimate task 1 at 2 minutes');f.private(scoped);
 assert.match(f.private('I only have 2 minutes'),/Above your current limit/);assert.match(f.private(suggest),/1–2 minutes/);
});
test('clearing focus data deletes preferences even after re-enabling',()=>{
 const f=learned();assert.match(f.private('clear focus window for goal 1'),/work feedback/);f.private('confirm focus clear for goal 1');f.private(enable);assert.doesNotMatch(f.private(history),/12-01|12-02/);
});
test('elapsed time alone does not save a rating or mark progress',()=>{
 const f=readySessions(),before=f.snapshot();f.begin(1);f.time+=500000;assert.match(f.private(status),/Time limit reached/);assert.match(f.private(last),/original target/);assert.equal(before,f.snapshot());
});
test('an offered timer still requires separate approval before running',()=>{
 const f=learned();f.private(scoped);f.private(suggest);assert.match(f.private(ok),/Started.*3 min/);
});
test('question cannot delete confirmed preferences',()=>{
 const f=learned();f.private(forget);assert.match(f.private(yes+'?'),/Nothing saved/);assert.match(f.private(history),/Suggested timer/);
});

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
function running(){
 const f=timed();f.private(limit);assert.match(f.private(launch),/Private preview/);assert.match(f.private(ok),/Started • Read one page • 5 min/);
 f.tick=s=>{f.time+=1000*s};return f;
}
test('approval has no effect without fresh recommendation and preview',()=>{
 const f=two();assert.match(f.private(launch),/fresh choice|eligible task/);f.private(ask);assert.match(f.private(ok),/No active timer/);
});
test('preview inherits chosen estimate, leaves storage unchanged and cannot start from question',()=>{
 const f=timed(),before=f.snapshot();assert.match(f.private(launch),/Write outline • 15 min/);f.time+=30000;
 assert.match(f.private(ok+'?'),/clear statement/);assert.match(f.private(status),/Preview only/);assert.equal(before,f.snapshot());
});
test('unknown estimate needs explicit duration and preview can be revised',()=>{
 const f=two();f.private(ask);assert.match(f.private(launch),/Choose 1/);f.private(launch+' for 4 minutes');f.private(launch+' for 6 minutes');assert.match(f.private(ok),/6 min/);
});
test('time limit remains binding and failed revision retires approval',()=>{
 const f=timed();f.private(limit);f.private(launch);assert.match(f.private(launch+' for 9 minutes'),/1–8/);assert.match(f.private(ok),/No active timer/);
});
test('two-minute expiry anchored to recommendation',()=>{
 const f=timed();f.time+=115000;f.private(launch);f.time+=5000;assert.match(f.private(ok),/eligible task/);
});
test('switch before approval requires another preview',()=>{
 const f=timed();f.private(launch);f.private(more);assert.match(f.private(ok),/No active timer/);
});
test('countdown starts only on confirmation and crosses the recommendation lifetime',()=>{
 const f=running();f.tick(137);assert.match(f.private(status),/timer 2m 17s • left 2m 43s/);
});
test('late interruption corrects current running segment',()=>{
 const f=running();f.tick(150);assert.match(f.private('I was interrupted 2 minutes ago'),/Paused.*left 4m 30s/);f.tick(60);
 assert.match(f.private(status),/timer 0m 30s.*paused 3m 0s/);
});
test('repeated pause is idempotent and resume excludes all paused time',()=>{
 const f=running();f.tick(15);f.private(interrupt);f.tick(95);assert.match(f.private(interrupt),/Already paused/);f.private(go);f.tick(20);
 assert.match(f.private(status),/timer 0m 35s.*interruptions 1 • paused 1m 35s/);
});
test('second interruption adds only the second gap',()=>{
 const f=running();for(const n of [10,20]){f.tick(7);f.private(interrupt);f.tick(n);f.private(go)}
 assert.match(f.private(status),/timer 0m 14s.*interruptions 2 • paused 0m 30s/);
});
test('late correction cannot cross an earlier pause',()=>{
 const f=running();f.tick(70);f.private(interrupt);f.tick(20);f.private(go);f.tick(15);
 assert.match(f.private('I was interrupted 1 minute ago'),/segment/);assert.match(f.private(status),/timer 1m 25s/);
});
test('shorten remaining timer while paused without changing daily estimate',()=>{
 const f=running(),before=f.snapshot();f.tick(35);f.private(interrupt);assert.match(f.private('shorten work session to 2 minutes left'),/Paused.*left 2m 0s/);
 assert.match(f.private('shorten work session to 3 minutes left'),/unchanged/);f.private(go);f.tick(60);assert.match(f.private(status),/left 1m 0s/);assert.equal(f.snapshot(),before);
});
test('late check caps time at approved duration without automatic progress',()=>{
 const f=running(),before=f.snapshot();f.tick(700);assert.match(f.private(status),/Time limit reached.*timer 5m 0s.*No completion/);assert.equal(f.snapshot(),before);assert.match(f.private(go),/No active/);
});
test('early end reports active and paused time and retires the timer',()=>{
 const f=running();f.tick(40);f.private(interrupt);f.tick(50);assert.match(f.private(end),/Ended early.*timer 0m 40s.*paused 0m 50s/);assert.match(f.private(status),/No active/);
});
test('active timer resists accidental replacement',()=>{
 const f=running();f.tick(40);f.private(ask);assert.match(f.private(launch),/already open/);assert.match(f.private(ok),/already started/);assert.match(f.private(status),/timer 0m 40s/);
});
test('cancel erases draft or active session without progress',()=>{
 const f=timed(),before=f.snapshot();f.private(launch);f.private(cancel);assert.match(f.private(ok),/No active/);
 f.private(ask);f.private(launch);f.private(ok);f.private(cancel);assert.match(f.private(status),/No active/);assert.equal(f.snapshot(),before);
});
test('session unavailable to another tab or after reload',()=>{
 const f=running();assert.match(f.tab().respond(status).text,/No active/);f.reload();assert.match(f.private(status),/No active/);
});
test('cross-tab opt-out hides title and drops timer',()=>{
 const f=running();f.tab().respond('disable practice recommendations');assert.doesNotMatch(f.private(status),/Read one page/);
 f.private(opt);assert.match(f.private(status),/No active/);
});
test('cross-tab edited step cannot be resumed',()=>{
 const f=running();f.private(interrupt);const tab=f.tab();tab.respond('mark step 1 for goal 1 done');tab.respond('confirm step change for goal 1');assert.doesNotMatch(f.private(go),/Read one page|Resumed/);
});
test('clock rollback closes without leaking step',()=>{
 const f=running();f.tick(60);f.private(status);f.tick(-20);assert.match(f.private(status),/clock changed/);
});
test('local midnight boundary prevents an unusable preview',()=>{
 const f=two();f.at(5,23);f.time+=58*60000;f.private(ask);assert.match(f.private(launch+' for 3 minutes'),/midnight/);
});
test('hidden profile drops paused session without exposing its contents',()=>{
 const f=running();f.private(interrupt);f.tab().respond('hide personal greeting');
 const s=f.private(go);assert.match(s,/unavailable/);assert.doesNotMatch(s,/Read one page|5m/);
});
test('late report can recover remaining time before first check after timeout',()=>{
 const f=running();f.tick(360);assert.match(f.private('I was interrupted 4 minutes ago'),/Paused.*3m 0s/);
 f.private(go);f.tick(15);assert.match(f.private(status),/timer 2m 15s.*paused 4m 0s/);
});
test('near midnight a paused session requires a shorter remaining time',()=>{
 const f=two();f.at(5,23);f.time+=50*60000;f.private(ask);f.private(launch+' for 5 minutes');f.private(ok);f.private(interrupt);
 f.time+=7*60000;assert.match(f.private(go),/Still paused/);f.private('shorten work session to 2 minutes left');assert.match(f.private(go),/Resumed/);
});

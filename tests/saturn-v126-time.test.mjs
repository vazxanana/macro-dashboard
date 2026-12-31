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
const when='When will my work session end?',parts='How much time have I spent on breaks?';
const fit='Can I take a two minute break and still finish this session in six minutes?';
test('immediate interruption pauses with no numeric qualifier',()=>{
 const f=running();f.tick(40);assert.match(f.private('I was interrupted'),/Paused.*4m 20s/);
 f.tick(20);assert.match(f.private(parts),/since start 1m 0s.*timer 0m 40s.*breaks 0m 20s.*Current break/);
});
test('spoken delay is relative only to the current running segment',()=>{
 const f=running();f.tick(130);assert.match(f.private('I was interrupted two minutes ago'),/Paused.*4m 50s/);
 f.private(go);f.tick(12);assert.match(f.private('I was interrupted one minute ago'),/Timer unchanged/);
 assert.match(f.private(parts),/timer 0m 22s.*breaks 2m 0s/);
});
test('running and paused forecasts do not reset the clock',()=>{
 const f=running();f.tick(50);assert.match(f.private(when),/09:05:00 local/);
 f.private(interrupt);f.tick(25);assert.match(f.private(when),/resume now.*09:05:25 local.*Still paused/);
});
test('a possible break is an estimate, never a pause instruction',()=>{
 const f=running(),before=f.snapshot();
 assert.match(f.private(fit),/Short by 1m 0s.*09:07:00.*Still running/);
 f.tick(60);assert.match(f.private(fit),/Fits exactly/);
 f.tick(30);assert.match(f.private(fit),/Fits with 0m 30s spare/);
 assert.match(f.private(status),/interruptions 0/);assert.equal(before,f.snapshot());
});
test('unknown durations cannot reverse time or extend a work timer',()=>{
 const f=running();f.tick(60);
 assert.match(f.private('I was interrupted several minutes ago'),/Timer unchanged/);
 assert.match(f.private(fit.replace('two','9999')),/Timer unchanged/);
 assert.match(f.private(status),/timer 1m 0s.*left 4m 0s/);
});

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
test('time limit replaces a better focus match and shows exact slack',()=>{
 const f=timed(),before=f.snapshot();assert.match(f.private(limit),/Read one page[\s\S]*5 of 8 min • 3 min spare/);assert.equal(before,f.snapshot());
});
test('alternatives explain overrun and preserve source identity',()=>{
 const f=timed();f.private(limit);assert.match(f.private(alternatives),/Step 1 of goal 1 • Read one page • 5 min.*\nStep 1 of goal 2 • Write outline • 7 min over/);
});
test('larger revised budget restores higher ranked exact fit',()=>{
 const f=timed();f.private(limit);assert.match(f.private('make that 15 minutes'),/Write outline[\s\S]*0 min spare/);
});
test('no fit gives smallest achievable budget and later accepts it',()=>{
 const f=timed();assert.match(f.private('I have 3 minutes'),/No verified fit[\s\S]*Smallest estimated fit • 5 min/);assert.match(f.private('I now have 5 minutes'),/Read one page/);
});
test('unknown estimates never treated as zero',()=>{
 const f=timed(ranked(),5,null);f.private(limit);assert.match(f.private(alternatives),/Write outline • no reliable estimate.*\n.*assume step 1 of goal 2/);
});
test('temporary estimate revises choice without changing daily estimates',()=>{
 const f=timed();f.private(limit);const before=f.snapshot();assert.match(f.private(assume),/Write outline[\s\S]*Temporary estimate • 6 of 8/);assert.equal(before,f.snapshot());
 assert.match(f.private(undo),/Read one page/);assert.match(f.private(alternatives),/7 min over/);
});
test('cannot do this now pauses just one recommendation',()=>{
 const f=timed();assert.match(f.private("I can't do that now"),/Read one page[\s\S]*Paused Step 1 of goal 2/);
 assert.match(f.private(alternatives),/Write outline • paused here/);assert.match(f.private(resume),/Write outline/);
});
test('pause survives budget changes and clearing time limit',()=>{
 const f=timed();f.private(pause);f.private(limit);assert.match(f.private(clear),/Read one page/);assert.match(f.private(alternatives),/paused here/);
});
test('multiple pauses unwind individually even with no choices left',()=>{
 const f=timed();f.private(pause);assert.match(f.private(pause),/No verified fit/);
 assert.match(f.private(resume),/Read one page/);assert.match(f.private(resume),/Write outline/);
});
test('specific eligible step can be chosen and undone',()=>{
 const f=timed();assert.match(f.private('choose step 1 of goal 1'),/Read one page/);assert.match(f.private(why),/Read one page/);assert.match(f.private(undo),/Write outline/);
});
test('explicit selection cannot bypass pause or limit',()=>{
 const f=timed();f.private(limit);assert.match(f.private(choose),/outside the limit/);f.private(clear);f.private(pause);assert.match(f.private(choose),/paused/);
});
test('unknown tasks and invalid budgets preserve previous selection',()=>{
 const f=timed();f.private(limit);assert.match(f.private('I have 0 minutes'),/1–1440/);assert.match(f.private('choose step 9 of goal 1'),/eligible/);assert.match(f.private(why),/Read one page/);
});
test('goal scope never widens when nothing fits',()=>{
 const f=timed();f.private('what should I work on now for goal 2');assert.doesNotMatch(f.private(limit),/Read one page/);assert.match(f.private(clear),/Write outline/);
});
test('a newly selected task cannot launch the earlier goal card',()=>{
 const f=ranked();f.card(2);timed(f);f.private(limit);assert.match(f.private(start),/No eligible due card/);
});
test('no fit disables old recall and undo restores choice',()=>{
 const f=ranked();f.card(2);timed(f);f.private('I have 1 minute');assert.doesNotMatch(f.private(start),/What was my idea/);f.private(undo);assert.match(f.private(start),/What was my idea/);
});
test('daily estimate changes in another tab invalidate followup',()=>{
 const f=timed();f.tab().respond('estimate task 1 at 20 minutes');assert.match(f.private(limit),/fresh/);
});
test('new request clears temporary constraints without completion',()=>{
 const f=timed(),before=f.snapshot();f.private(pause);f.private(limit);f.private(assume);assert.match(f.private(ask),/Write outline/);assert.equal(before,f.snapshot());
});
test('two steps sharing a title do not inherit one duration',()=>{
 const f=ranked();f.add('Write outline');timed(f);f.private(limit);assert.equal(f.private(alternatives).match(/no reliable estimate/g)?.length,2);
});
test('single goal cannot borrow the same title from a different goal',()=>{
 const f=ranked();f.add('Write outline');timed(f);f.private('what should I work on now for goal 2');
 assert.match(f.private('I have 20 minutes'),/no reliable estimate/);
});
test('selection hint uses original goal and step numbers after filtering',()=>{
 const f=timed(ranked(),12,6);f.private(limit);const s=f.private(alternatives);
 assert.match(s,/choose step 1 of goal 2/);assert.doesNotMatch(s,/choose step 1 of goal 1/);
});

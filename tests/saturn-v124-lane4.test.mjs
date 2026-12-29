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
test('practice and focus consent required together',()=>{
 const f=ready();f.add();assert.match(f.private(ask),/enable practice recommendations/);f.private(opt);assert.match(f.private(ask),/No eligible/);
});
test('local block changes the recommended open task, without writing',()=>{
 const f=ranked(),before=f.snapshot();assert.match(f.private(ask),/Write outline.*08:00.*\nFocused on 3\/3/);
 f.at(4,14);assert.match(f.private(ask),/Read one page.*12:00/);assert.equal(before,f.snapshot());
});
test('sparse evidence cannot beat stable order',()=>{
 const f=two();f.record(1,9,'focused',2);f.at(2,9);assert.match(f.private(ask),/Read one page/);
 assert.match(f.private(more),/1\/1.*Fewer than three/);
});
test('today is excluded from historical support',()=>{
 const f=ranked();f.record(4,9,'distracted',2);assert.match(f.private(ask),/3\/3/);
});
test('why includes runner up and honest limits',()=>{
 const f=ranked();f.private(ask);assert.match(f.private(why),/cannot predict performance.*\nAnother goal • Read • focused 0\/3/);
});
test('scoped request suggests a short start in a distracted block',()=>{
 const f=ranked();assert.match(f.private('what should I work on now for goal 1'),/Read one page.*\n.*first minute/);
});
test('detail gives exact correction preview and only matching timestamps',()=>{
 const f=ranked();f.private(ask);const s=f.private(proof);assert.match(s,/correct focus observation 2026-12-03 09:00 for goal 2 to distracted/);assert.doesNotMatch(s,/14:00/);
});
test('temporary date omission reranks and restores without changing data',()=>{
 const f=two();for(let i=1;i<=3;i++)f.record(i,9,'focused',2);f.at(4,9);const before=f.snapshot();
 assert.match(f.private(ask),/Write outline/);assert.match(f.private('ignore focus date 2026-12-02'),/Read one page/);assert.match(f.private('restore focus dates'),/Write outline/);assert.equal(f.snapshot(),before);
});
test('real corrections affect fresh ranking',()=>{
 const f=ranked();for(const n of [1,2]){f.private('correct focus observation 2026-12-0'+n+' 09:00 for goal 2 to distracted');f.private('confirm focus observation for goal 2')}
 assert.match(f.private(ask),/Read one page/);
});
test('due deadline beats timing',()=>{
 const f=ranked();f.ask('set deadline for goal 1 2026-12-04');assert.match(f.private(ask),/Read one page[\s\S]*Deadline 2026-12-04/);
});
test('planned work breaks a tie',()=>{
 const f=two();f.ask('plan today Write outline');assert.match(f.private(ask),/Write outline[\s\S]*Already planned/);
});
test('eligible goal-linked material breaks tie without showing answer',()=>{
 const f=two();f.card();const s=f.private(ask);assert.match(s,/Write outline[\s\S]*Due recall card 1/);assert.doesNotMatch(s,/private answer|What was my idea/);
 assert.match(f.private(proof),/Card 1.*Due/);
});
test('only explicit start opens question, without revealing answer',()=>{
 const f=two();f.card();f.private(ask);const s=f.private(start);assert.match(s,/What was my idea/);assert.doesNotMatch(s,/private answer/);
});
test('paused cards and disabled invitations lose priority',()=>{
 const f=two();f.card();f.private('pause recall card 1');assert.match(f.private(ask),/Read one page/);
 f.private('resume recall card 1');f.private('disable recall invitations');assert.match(f.private(ask),/Read one page/);
});
test('a different goal never borrows the card',()=>{
 const f=ranked();f.card(1);assert.match(f.private(ask),/Write outline[\s\S]*No eligible due card/);assert.match(f.private(start),/No eligible due card/);
});
test('quiet settings hide recommendations',()=>{
 const f=ranked();f.private('skip focus window for goal 2 today');assert.match(f.private(ask),/Read one page/);
 f.ask('hide personal greeting');assert.doesNotMatch(f.private(ask),/Write outline|Read one page/);
});
test('progress and completed steps drop out',()=>{
 const f=ranked();f.ask('worked on goal 2');assert.match(f.private(ask),/Read one page/);f.edit('mark step 1 for goal 1 done');assert.match(f.private(ask),/No eligible/);
});
test('expired or dismissed choice cannot start recall',()=>{
 const f=two();f.card();f.private(ask);f.time+=120000;assert.match(f.private(start),/fresh/);
 f.private(ask);f.private('dismiss task suggestion');assert.match(f.private(start),/fresh/);
});
test('a change of local time block invalidates an otherwise fresh suggestion',()=>{
 const f=two();f.card();f.at(4,12);f.time-=30000;f.private(ask);f.time+=40000;assert.match(f.private(start),/fresh/);
});
test('a card paused in another tab cannot be opened through the old choice',()=>{
 const f=two();f.card();f.private(ask);f.tab().respond('pause recall card 1');assert.match(f.private(start),/fresh/);
});
test('weekly need outranks an attractive block on Friday',()=>{
 const f=ranked();f.ask('discuss goal 1');f.ask('aim for 3 days a week on this goal');assert.match(f.private(ask),/Read one page[\s\S]*weekly target/);
});
test('alternatives preserve source numbers and skip tasks already completed today',()=>{
 const f=two();f.add('Read next page');f.ask('plan today Read one page');f.ask('finish task 1');
 assert.match(f.private(ask),/step 2 • Read next page/);assert.match(f.private(more),/Goal 2/);
});

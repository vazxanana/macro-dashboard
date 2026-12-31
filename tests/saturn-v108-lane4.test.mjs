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
function setup(){
 const f=ready();f.add('Read chapter');
 f.approve=()=>f.private('confirm blocker change'+scope);
 f.change=(op,value='')=>{assert.match(f.private(op+scope+(value?' '+value:'')),/confirm blocker change/);return f.approve()};
 f.block=(n,value='Too noisy')=>{f.at(n);assert.match(f.change('log blocker',value),/saved/)};
 f.history=()=>f.private('review blockers'+scope);
 f.reflect=()=>f.private('reflect on blockers'+scope);
 f.opt=()=>f.change('enable blocker reflections');
 return f;
}
function rated(){
 const f=setup();f.opt();f.block(1);f.change('save recovery','Move upstairs');
 f.vote=s=>f.change('rate recovery',s);
 f.ratings=()=>f.private('review recovery feedback'+scope);
 f.fix=(day,value)=>f.change('correct recovery feedback','2026-12-0'+day+' '+value);
 return f;
}
function pair(){
 const f=rated();f.vote('did not help');f.block(2);f.vote('did not help');
 f.replace=(name='Close door')=>f.private('replace recovery'+scope+' with '+name);
 f.compare=()=>f.private('compare recoveries'+scope);
 f.swap=(name)=>{assert.match(f.replace(name),/confirm blocker change/);assert.match(f.approve(),/saved/)};
 return f;
}
function candidate(){
 const f=pair();f.swap();
 f.choose=(method='current',when='tomorrow')=>f.private('practice '+method+' recovery'+scope+' '+when);
 f.plan=(method,when)=>{f.compare();assert.match(f.choose(method,when),/confirm blocker change/);assert.match(f.approve(),/saved/)};
 f.practice=()=>f.private('review recovery practice'+scope);
 f.report=s=>f.private('report recovery practice'+scope+' '+s);
 return f;
}
function due(f=setup()){
 f.enable();f.private('enable due goal reviews');
 f.next=()=>f.private('review due goal work');
 f.why=()=>f.private('why this due step');
 f.second=()=>{f.add('Draft outline',2);f.private('enable step reminders for goal 2')};
 return f;
}
test('independent review and goal reminder consent',()=>{
 const f=setup();assert.match(f.private('review due goal work'),/enable due/);
 f.private('enable due goal reviews?');assert.match(f.private('review due goal work'),/enable due/);
 f.private('enable due goal reviews');assert.match(f.private('review due goal work'),/No eligible/);
 f.enable();assert.match(f.private('review due goal work'),/Read chapter/);
});
test('one private daily slot, preview read-only, no names or duplicate reminders',()=>{
 const f=due();f.second();f.ask('set deadline for goal 2 2026-12-01');const before=f.snapshot();
 assert.match(f.preview(),/review due goal work/);assert.equal(f.snapshot(),before);
 const msg=f.recap();assert.match(msg,/One private goal step/);assert.doesNotMatch(msg,/\bRead\b|Write|outline|chapter|review steps|next step/i);
 f.reload();assert.doesNotMatch(f.recap(),/review due goal work/);
});
test('earliest due deadline wins, explanation names criteria without editing plans',()=>{
 const f=due();f.second();f.ask('set deadline for goal 1 2026-12-01');f.ask('set deadline for goal 2 2026-11-30');
 const before=f.snapshot();assert.match(f.next(),/Goal 2.*outline[\s\S]*2026-11-30 has passed/);
 assert.match(f.why(),/earliest due deadlines/);assert.equal(f.snapshot(),before);
});
test('scheduled rehearsal has priority over overdue work',()=>{
 const f=due(candidate());f.second();f.plan();f.at(3);f.ask('set deadline for goal 2 2026-12-01');
 assert.match(f.next(),/review recovery practice for step 1 of goal 1.*\n.*2026-12-03/);
 assert.match(f.why(),/clear recovery practice/);f.report('rehearsed');f.approve();assert.match(f.next(),/Goal 2/);
});
test('repeated exact blocker cites dates and uses a saved action only with consent',()=>{
 const f=due(setup());f.block(1);f.block(2);f.change('save recovery','Move upstairs');
 assert.doesNotMatch(f.next(),/noisy|upstairs/);f.opt();
 assert.match(f.next(),/Move upstairs.*\n.*2026-12-01, 2026-12-02.*does not establish/);
 assert.match(f.why(),/correct blocker/);
});
test('negative feedback redirects to reflection rather than the unsuccessful action',()=>{
 const f=due(pair());const msg=f.next();assert.match(msg,/reflect on blockers/);assert.doesNotMatch(msg,/upstairs/);
});
test('old reports stay out of the action and explanation',()=>{
 const f=due(pair());f.at(5);assert.doesNotMatch(f.next(),/noisy|upstairs|reflect on blockers/);
});
test('deferral selects another step without moving dates and expires tomorrow',()=>{
 const f=due();f.add('Second');f.ask('set deadline for goal 1 2026-12-01');f.next();
 assert.match(f.private('defer this due step'),/Deferred/);assert.match(f.next(),/step 2 • Second/);
 f.at(2);assert.match(f.next(),/step 1 • Read chapter[\s\S]*2026-12-01 has passed/);
 assert.doesNotMatch(f.ask('what goals did i work on today'),/Read/);
});
test('suppression persists across reload and supports scoped restore',()=>{
 const f=due();f.second();f.next();f.private('suppress this due step');f.reload();f.at(2);
 assert.match(f.next(),/Goal 2/);f.private('restore due step 1 for goal 1');assert.match(f.next(),/Goal 1/);
});
test('correction uses standard confirmation and undo',()=>{
 const f=due();f.next();f.why();const before=f.snapshot();
 assert.match(f.private('correct this due step to Read introduction'),/confirm step change/);assert.equal(f.snapshot(),before);
 f.confirm();assert.match(f.next(),/Read introduction/);f.private('undo step change for goal 1');assert.match(f.next(),/Read chapter/);
});
test('dismissal, timeout and privacy interruptions invalidate follow-ups',()=>{
 for(const mode of ['dismiss','expire','privacy','edit']){
  const f=due();f.next();const t=f.tab();
  if(mode==='dismiss')f.private('dismiss due review');if(mode==='expire')f.time+=120000;
  if(mode==='privacy'){t.respond('pause learning');t.respond('resume learning')}
  if(mode==='edit')t.respond('worked on goal 1');
  const before=f.snapshot();assert.match(f.private('defer this due step'),/again/);assert.equal(f.snapshot(),before);
 }
});
test('goal progress, quiet settings and paused reminders suppress due work',()=>{
 for(const q of ['pause coaching for goal 1','pause learning','hide personal greeting','skip goal coaching today','worked on goal 1','skip step reminders for goal 1 today','pause step reminders for goal 1']){
  const f=due();f.ask(q);assert.doesNotMatch(f.preview(),/Read chapter|review due goal work/,q);assert.doesNotMatch(f.next(),/Read chapter/,q);
 }
});
test('switching reviews off retains ordinary step reminder settings',()=>{
 const f=due();f.private('disable due goal reviews');assert.match(f.preview(),/review steps for goal 1/);
});
test('storage failure leaves the selected step available',()=>{
 const f=due();f.next();f.fail=true;assert.match(f.private('suppress this due step'),/Could not save/);
 f.fail=false;assert.match(f.next(),/Read chapter/);
});
test('weekly pressure outranks ordinary open work and completed weekly targets stay quiet',()=>{
 const f=due();f.second();f.ask('discuss goal 2');f.ask('aim for 6 days a week on this goal');
 assert.match(f.next(),/Goal 2.*\n.*\n.*weekly target/);f.ask('discuss goal 2');f.ask('aim for 1 day a week on this goal');
 f.ask('worked on goal 2');f.at(2);f.ask('set deadline for goal 2 2026-12-02');
 assert.match(f.next(),/Goal 1/);
});

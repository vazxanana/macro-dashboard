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
function feedback(){
 const f=due();f.add('Review summary');f.second();
 f.draft=(reason='too big',when='tomorrow')=>{f.next();f.private('impractical because '+reason);return f.private('reconsider '+when)};
 f.apply=()=>f.private('confirm due feedback');
 f.saved=()=>f.private('review due feedback for step 1 of goal 1');
 return f;
}
const on='enable weekly follow-through for goal 1',open='review weekly follow-through for goal 1';
function weekly(){
 const f=feedback();assert.match(f.private(on),/on for goal 1/);
 f.week=(prior=false)=>f.private(open+(prior?' last week':''));
 f.dates=()=>f.private('show follow-through dates');
 f.returns=()=>f.private('show reconsideration outcomes');
 f.save=(when='tomorrow')=>{f.draft('too big',when);assert.match(f.apply(),/Saved/)};
 f.link=(day,n,label='Rush',goal=1)=>{
  f.at(day);f.private('log mistake '+label);f.private('preview link mistake '+n+' to goal '+goal);
  assert.match(f.private('apply mistake link'),/Saved/);
 };
 f.links=()=>{f.private('enable mistake practice');f.private('enable mistake goal links')};
 return f;
}
function follow(){
 const f=weekly();
 f.compare=()=>f.private('compare follow-through weeks');f.pairs=()=>f.private('show matched follow-through dates');
 f.openSteps=()=>f.private('revisit open steps');f.pick=n=>f.private('focus on weekly step '+n);f.finish=()=>f.private('finish weekly focus');
 return f;
}
test('partial week matches Monday through today and excludes unmatched progress',()=>{
 const f=follow();f.at(3);f.private('worked on goal 1');f.at(8);f.week();
 const msg=f.compare();assert.match(msg,/2 matching weekdays.*\n.*unfinished[\s\S]*12-07 through 2026-12-08[\s\S]*11-30 through 2026-12-01/);
 assert.doesNotMatch(msg,/12-03/);
});
test('last week compares two completed Monday to Sunday ranges',()=>{
 const f=follow();f.at(14);f.week(true);assert.match(f.compare(),/Two completed[\s\S]*12-07 through 2026-12-13[\s\S]*11-30 through 2026-12-06/);
});
test('matched evidence distinguishes unknown days from logged progress',()=>{
 const f=follow();f.private('worked on goal 1');f.at(8);f.week();const before=f.snapshot();
 assert.match(f.pairs(),/2026-12-08 • unknown \/ 2026-12-01 • progress/);assert.equal(f.snapshot(),before);
});
test('same-step completion after a cutoff never inflates that period',()=>{
 const f=follow();f.save();f.at(7);f.edit('finish step 1 for goal 1');f.at(9);f.week();
 assert.match(f.compare(),/Retained feedback • 1 • return dates reached by cutoff 1 • same steps completed by cutoff 0 • unconfirmed 1/);
});
test('future return date remains outside reached or unconfirmed totals',()=>{
 const f=follow();f.save('2026-12-05');f.at(8);f.week();
 assert.match(f.compare(),/feedback • 1 • return dates reached by cutoff 0 • same steps completed by cutoff 0 • unconfirmed 0 • return dates still ahead 1/);
});
test('matching completion by cutoff counts once alongside other work',()=>{
 const f=follow();f.save();f.at(2);f.edit('finish step 1 for goal 1');f.edit('finish step 2 for goal 1');f.at(9);f.week();
 assert.match(f.compare(),/Completed steps • 2[\s\S]*same steps completed by cutoff 1/);
});
test('repeat intersection needs two matching dates in each week, with numbered sources only',()=>{
 const f=follow();f.links();f.link(1,1);f.link(2,2);f.link(7,3);f.at(9);f.week();
 assert.match(f.compare(),/both periods • 0/);f.link(9,4,'rush');f.week();assert.match(f.compare(),/both periods • 1/);
 const msg=f.pairs();assert.match(msg,/mistake #4 repeated/);assert.doesNotMatch(msg,/rush/i);
});
test('muted practice removes cross-week pattern counts and numbered entries',()=>{
 const f=follow();f.links();f.link(1,1);f.at(8);f.private('disable mistake practice');f.week();
 assert.doesNotMatch(f.compare(),/Labels repeated/);assert.doesNotMatch(f.pairs(),/mistake #/);
});
test('revisit prioritizes reached reconsiderations, keeps checklist numbering',()=>{
 const f=follow();f.save();f.at(2);f.week();const before=f.snapshot();
 assert.match(f.openSteps(),/Step 1 • Read chapter • reconsideration date 2026-12-02 reached[\s\S]*Step 2/);assert.equal(f.snapshot(),before);
});
test('future deferral excludes step even from direct selection',()=>{
 const f=follow();f.save();f.week();assert.doesNotMatch(f.openSteps(),/Read chapter/);
 assert.match(f.pick(1),/Choose an available/);assert.match(f.pick(2),/Review summary/);
});
test('completed goals steps cannot be selected or silently reopened',()=>{
 const f=follow();f.edit('finish step 1 for goal 1');f.edit('finish step 2 for goal 1');f.week();
 assert.match(f.openSteps(),/No available/);assert.match(f.pick(1),/Choose an available/);
});
test('temporary focus can change or be cancelled without changing the plan',()=>{
 const f=follow();f.week();const before=f.snapshot();f.pick(1);assert.match(f.pick(2),/Temporary focus.*Review summary/);
 f.private('cancel weekly focus');assert.match(f.finish(),/Choose an available/);f.confirm();assert.equal(f.snapshot(),before);
});
test('completion requires a separate scoped preview and supports undo',()=>{
 const f=follow();f.week();f.pick(2);const before=f.snapshot();assert.match(f.finish(),/Finish “Review summary”.*confirm step change for goal 1/);
 assert.equal(f.snapshot(),before);f.confirm();assert.match(f.review(),/Review summary • done/);
 f.private('undo step change for goal 1');assert.match(f.review(),/Review summary • open/);
});
test('question, expired focus and changed checklist cannot authorize completion',()=>{
 for(const mode of ['question','expire','edit']){
  const f=follow();f.week();f.pick(1);
  if(mode==='expire')f.time+=120000;
  if(mode==='edit')f.tab().respond('pause step reminders for goal 1');
  const before=f.snapshot();f.private('finish weekly focus'+(mode==='question'?'?':''));f.confirm();assert.equal(f.snapshot(),before);
 }
});
test('goal-specific review cannot select another goal by changing context',()=>{
 const f=follow();f.week();f.pick(1);f.private('enable weekly follow-through for goal 2');f.private('review weekly follow-through for goal 2');
 assert.match(f.finish(),/Choose an available/);assert.match(f.openSteps(),/Draft outline/);assert.doesNotMatch(f.openSteps(),/Read chapter/);
});
test('an excluded previous week stays out of totals and paired dates',()=>{
 const f=follow();f.private('worked on goal 1');f.at(8);
 assert.match(f.private('exclude week of 2026-11-30 in retrospective for goal 1'),/excluded/);
 f.week();assert.match(f.compare(),/earlier week was excluded/);assert.match(f.pairs(),/earlier week was excluded/);
});

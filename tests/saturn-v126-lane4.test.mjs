import {test} from 'node:test';
import assert from 'node:assert/strict';
import T from '../assets/pet-tasks.js';

const enable='enable mistake trends',disable='disable mistake trends',review='review mistake trends across goals',better='which mistakes are improving across goals?',repeat='show persistent mistakes',detail='explain mistake trend 1',omit='preview trend without mistake 1';
function setup(opt=true){
 const data=new Map(),f={time:new Date(2026,11,1,12).getTime()};
 const store=()=>({getItem:k=>data.get(k),setItem:(k,v)=>data.set(k,v),removeItem:k=>data.delete(k)});
 f.tab=()=>T.brain('member',store,store,()=>f.time);
 const b=f.tab();
 f.at=n=>{f.time=new Date(2026,11,n,12).getTime()};
 f.ask=q=>b.respond(q)?.text;
 f.private=q=>{const r=b.respond(q);assert.equal(r?.private,true,q);return r.text};
 f.snapshot=()=>JSON.stringify([...data]);
 for(const q of ['learn my habits','enable goal coaching','enable mistake practice','enable mistake goal links','my goal is Review notes','my goal is Write ideas'])f.ask(q);
 if(opt)assert.match(f.private(enable),/enabled on request/);
 let id=0;
 f.log=(n,g,label='Rush')=>{
  f.at(n);f.ask('log mistake '+label);id++;
  if(g){f.private('preview link mistake '+id+' to goal '+g);assert.match(f.private('apply mistake link'),/Saved/)}
 };
 return f;
}
function sample(a='RRRX',b='RXXX',c='RRXX',e='RRXX',extra){
 const f=setup();
 for(const [start,g,s] of [[1,1,a],[6,2,c],[15,1,b],[20,2,e]]){
  [...s].forEach((ch,j)=>{f.log(start+j,g,ch==='R'?j%2?'rush':'Rush':'Other '+(start+j));if(start+j===2&&extra)f.log(2,extra==='linked'?1:0,'Second report')});
 }
 f.at(29);return f;
}
test('separate opt-in, no unsolicited linkage',()=>{
 const f=setup(false);f.log(1,1);f.log(2,1);f.log(3,2);f.log(4,2);f.at(5);assert.match(f.private(review),/opt in/);
 f.private(enable);assert.match(f.private(review),/Rush/);
});
test('mixed trend uses two goal-specific denominators and closed periods',()=>{
 const f=sample(),before=f.snapshot(),s=f.private(review);assert.match(s,/12-01 to 2026-12-14.*12-15 to 2026-12-28/);
 assert.match(s,/Mixed across goals.*\nGoal 1.*3\/4 → 1\/4.*Possible improvement.*\nGoal 2.*2\/4 → 2\/4.*Persistent/);assert.equal(f.snapshot(),before);
});
test('persistent filter excludes isolated recent repeats',()=>{
 const f=sample('','RR','','RR');assert.match(f.private(review),/Recent repeat only/);assert.match(f.private(repeat),/No matching/);
});
test('improvement filter can find a fall across both goals',()=>{
 const f=sample('RRRX','XXXX','RRRR','RXXX');assert.match(f.private(better),/Possible improvement across repeating goals/);
});
test('a lone link in a second goal never establishes shared recurrence',()=>{
 const f=sample('RRRX','XXXX','R','');assert.doesNotMatch(f.private(review),/Rush/);
});
test('less logging suppresses improvement despite a large decline',()=>{
 const f=sample('RRRRX','XXXX');assert.match(f.private(review),/Logging declined/);assert.match(f.private(better),/No matching/);
});
test('thin coverage blocks positive interpretation',()=>{
 const f=sample('RRR','XXX');assert.match(f.private(review),/Sparse coverage/);
});
test('matching entry today prevents premature improvement',()=>{
 const f=sample();f.log(29,1);assert.match(f.private(review),/3\/4 → 1\/4.*again today/);
 assert.match(f.private(detail),/12-29.*today, outside counts/);
});
test('a falling but still recurring label carries both qualifications',()=>{
 const f=sample('RRRR','RRXX');assert.match(f.private(review),/Possible improvement in reports, still recurring/);
});
test('two links on one goal date count once in coverage',()=>{
 const f=sample('RRRX','RXXX','RRXX','RRXX','linked');assert.match(f.private(review),/Goal 1.*3\/4 → 1\/4/);
});
test('individual source numbers, dates and correction instructions are private',()=>{
 const f=sample();const s=f.private(detail);assert.match(s,/12-06 • goal 2 • mistake 5/);assert.match(s,/preview move mistake 1 to date/);
});
test('omission recalculates both count and denominator without changing memory',()=>{
 const f=sample(),before=f.snapshot();assert.match(f.private(omit),/Without mistake 1.*\nGoal 1.*2\/3 → 1\/4/);assert.equal(before,f.snapshot());assert.match(f.private(better),/Rush/);
});
test('omitting a decisive link shows loss of cross-goal support',()=>{
 const f=sample('RR','','RR','');assert.match(f.private(omit),/Insufficient repeated dates/);
});
test('confirmed unlink and undo change live trend',()=>{
 const f=sample();f.private('preview unlink mistake 1');f.private('apply mistake link');assert.match(f.private(better),/No matching/);
 f.private('undo mistake link');assert.match(f.private(better),/Rush/);
});
test('unlinked reports do not inflate coverage',()=>{
 const f=sample('RRRX','RXX','RRXX','RRXX','unlinked');assert.match(f.private(review),/3\/4 → 1\/3/);
});
test('opt out preserves journal and links across tabs',()=>{
 const f=sample();f.tab().respond(disable);assert.doesNotMatch(f.private(detail),/Rush|Review notes/);f.private(enable);assert.match(f.private(review),/Mixed across goals/);
});
test('paused goal and hidden profile avoid disclosure',()=>{
 const f=sample();f.ask('pause coaching for goal 2');assert.doesNotMatch(f.private(review),/Rush|Write ideas/);
 const g=sample();g.ask('hide personal greeting');assert.doesNotMatch(g.private(omit),/Rush|Review notes/);
});
test('question cannot turn on trend access',()=>{
 const f=setup(false);f.private(enable+'?');assert.match(f.private(review),/opt in/);
});
test('mixed pattern points to prevention options for the still persistent goal',()=>{
 const f=sample();assert.match(f.private(detail),/show prevention options for goal 2/);
});
test('forgetting practice requires fresh trend consent after re-enabling',()=>{
 const f=sample();f.private('forget mistake practice');f.private('enable mistake practice');assert.match(f.private(review),/opt in/);
});
test('skipping practice today suppresses private source detail',()=>{
 const f=sample();f.private('skip practice today');assert.doesNotMatch(f.private(detail),/Review notes|Rush/);
});
test('five repeated labels page without leaking the previous page',()=>{
 const f=setup();for(const n of [1,2,3,4])for(let i=1;i<=5;i++)f.log(n,n<=2?1:2,'Pattern '+i);
 f.at(29);const s=f.private(review+' page 2');assert.match(s,/Pattern 5[\s\S]*Page 2 of 2/);assert.doesNotMatch(s,/Pattern 1/);
});

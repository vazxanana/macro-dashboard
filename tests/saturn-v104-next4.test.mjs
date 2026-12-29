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
 const f=page();
 f.report=(day,s='I am tired',label='Rushing')=>{
  f.at(day);f.private('I keep '+label+(s?' when '+s:''));
  return f.private('confirm mistake');
 };
 f.review=(n=1)=>f.private('show mistake context '+n);
 return f;
}
function setup(){
 const f=ready();f.private('enable mistake practice');
 assert.match(f.private('enable situation reflections'),/reflections on/);
 f.report(1);f.open=()=>f.private('review situation reflection');return f;
}
test('practice and explicit consent are separate gates',()=>{
 const f=ready();assert.match(f.private('enable situation reflections'),/enable mistake practice/);
 f.private('enable mistake practice');f.private('enable situation reflections?');f.report(1);
 assert.doesNotMatch(f.report(2),/Reflect privately/);assert.match(f.private('review situation reflection'),/off or quiet/);
});
test('only confirmed exact pairs on separate dates invite reflection',()=>{
 const f=setup();assert.doesNotMatch(f.report(2,'late'),/Reflect privately/);
 f.at(3);const before=f.snapshot();assert.doesNotMatch(f.private('I keep rushing when I AM TIRED'),/Reflect privately/);
 assert.equal(f.snapshot(),before);assert.match(f.private('confirm mistake'),/Reflect privately.*reflection 3/);
});
test('single and expired situations stay ineligible',()=>{
 const f=setup();assert.match(f.open(),/two distinct/);f.report(31);assert.match(f.open(),/two distinct/);
});
test('numbered reflection selects older pair with complete dated sources',()=>{
 const f=setup();for(let i=2;i<=5;i++)f.report(i);f.report(6,'late');f.report(7,'late');
 assert.match(f.open(),/“late”/);assert.match(f.private('review situation reflection 1'),/I am tired.*cannot establish a cause/);
 const dates=f.private('show reflection dates');assert.match(dates,/12-05 • mistake 5/);assert.match(dates,/12-01 • mistake 1/);
 assert.doesNotMatch(dates,/12-06/);
});
test('other contexts exclude absent evidence and avoid risk claims',()=>{
 const f=setup();f.report(2,'');f.report(3,'late');f.report(4);
 assert.match(f.open(),/1 day lacks/);assert.match(f.private('compare other situations'),/2 matching days. 1 day.*12-03.*risk is unknown/);
});
test('private rehearsal uses the specific response without saving progress',()=>{
 const f=setup();f.ask('when I Rushing, remind me to Wait');f.ask('when I Rushing when I am tired, remind me to Check notes');f.report(2);
 const before=f.snapshot();f.open();assert.match(f.private('rehearse this situation'),/Check notes.*No outcome recorded/);assert.equal(f.snapshot(),before);
});
test('no response gives a question instead of inventing an action',()=>{
 const f=setup();f.report(2);f.open();assert.match(f.private('rehearse this situation'),/What could you notice/);
});
test('dismissal ends private follow-ups with no stored edits',()=>{
 const f=setup();f.report(2);f.open();const before=f.snapshot();f.private('dismiss situation reflection');
 assert.match(f.private('show reflection dates'),/No current/);assert.equal(f.snapshot(),before);
});
test('invitation limit survives reload across labels and resets tomorrow',()=>{
 const f=setup();f.report(1,'late','Skip');f.report(2);f.reload();
 assert.doesNotMatch(f.report(2,'late','Skip'),/Reflect privately/);assert.match(f.report(3),/Reflect privately/);
});
test('prevention prompt takes precedence over invitation',()=>{
 const f=setup();f.ask('when I Rushing, remind me to Wait');f.private('enable prevention prompts');
 const msg=f.report(2);assert.match(msg,/Before next time/);assert.doesNotMatch(msg,/Reflect privately/);
});
test('stale approval cannot revive after opt-out and back in or expiry',()=>{
 for(const action of ['expire','disable situation reflections','pause learning']){
  const f=setup();f.report(2);f.open();const tab=f.tab();
  if(action==='expire')f.time+=120000;else{tab.respond(action);tab.respond(action==='pause learning'?'resume learning':'enable situation reflections')}
  assert.match(f.private('show reflection dates'),/No current/);
 }
});
test('corrections retire the open evidence and recalculate eligibility',()=>{
 const f=setup();f.report(2);f.open();const tab=f.tab();tab.respond('clear mistake context 1');tab.respond('confirm context change');
 assert.match(f.private('show reflection dates'),/No current/);assert.match(f.open(),/No eligible/);
});
test('hidden labels and disabled practice cannot disclose evidence',()=>{
 for(const command of ['hide practice for mistake 1','disable mistake practice','hide personal greeting','pause response 1']){
  const f=setup();f.ask('when I Rushing, remind me to Wait');f.report(2);f.open();f.tab().respond(command);
  assert.doesNotMatch(f.private('rehearse this situation'),/tired|Wait/);assert.doesNotMatch(f.open(),/tired|Rushing/);
 }
});
test('forget practice erases reflection consent, preserving journal',()=>{
 const f=setup();f.report(2);f.private('forget mistake practice');f.private('enable mistake practice');
 assert.match(f.open(),/off or quiet/);assert.match(f.review(),/Repeated situation/);
});

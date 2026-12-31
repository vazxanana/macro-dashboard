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
test('private draft separates mistake from circumstance without storing either',()=>{
 const f=ready(),before=f.snapshot();
 assert.match(f.private('I keep Rushing when I am tired.'),/Log “Rushing”.*\nSituation — “I am tired”/);
 assert.equal(f.snapshot(),before);f.private('cancel mistake');assert.equal(f.snapshot(),before);
});
test('confirmed context survives reload outside the journal label',()=>{
 const f=ready();assert.match(f.report(1),/One report.*cannot establish a cause/);f.reload();
 assert.equal(f.ask('mistake history'),'1. 2026-12-01 • Rushing');
 assert.match(f.review(),/I am tired/);
});
test('draft correction replaces only the situation and requires confirmation',()=>{
 const f=ready();f.private('I keep Rushing when late');const before=f.snapshot();
 assert.match(f.private('change situation to After work'),/Rushing.*\nSituation — “After work”/);
 assert.equal(f.snapshot(),before);f.private('confirm mistake');assert.doesNotMatch(f.review(),/late\b/);
});
test('clear situation before saving keeps the underlying label',()=>{
 const f=ready();f.private('I keep Rushing when late');f.private('clear situation');f.private('confirm mistake');
 assert.match(f.review(),/Rushing\nNo situation recorded/);
});
test('distinct dates count exact pairs and disclose missing context',()=>{
 const f=ready();f.report(1);f.report(2,'');f.report(3,'late');f.report(4,'I am tired','Skipping');
 assert.match(f.report(5,'i AM tired','rushing'),/Repeated situation.*2 of 4.*2026-12-01, 2026-12-05.*1 day lacks context.*cannot establish a cause/);
});
test('same day variation cannot duplicate an entry or replace context',()=>{
 const f=ready();f.report(1);const before=f.snapshot();
 assert.match(f.private('I keep Rushing when late'),/Already logged/);assert.equal(f.snapshot(),before);
});
test('specific response wins over general and does not cross situations',()=>{
 const f=ready();f.ask('when I Rushing, remind me to Pause');f.ask('when I Rushing when late, remind me to Read notes');
 f.report(1,'late');f.report(2,'quiet');const before=f.snapshot();
 assert.match(f.review(),/Situation-specific saved response — Read notes/);assert.match(f.review(2),/General saved response — Pause/);
 assert.equal(f.snapshot(),before);f.ask('pause response 2');assert.doesNotMatch(f.review(),/Read notes|Pause/);
});
test('confirmed numbered correction recomputes recurrence without relabeling',()=>{
 const f=ready();f.report(1);f.report(2,'late');const before=f.snapshot();
 assert.match(f.private('change mistake context 2 to I am tired'),/“late” → “I am tired”/);
 assert.equal(f.snapshot(),before);assert.match(f.private('confirm context change'),/Repeated situation.*2 of 2/);
 assert.match(f.review(),/2 of 2/);
});
test('clear requires confirmation and preserves other entries and responses',()=>{
 const f=ready();f.ask('when I Rushing, remind me to Pause');f.report(1);f.report(2);
 f.private('clear mistake context 1');f.private('cancel context change');assert.match(f.review(),/Repeated/);
 f.private('clear mistake context 1');f.private('confirm context change');f.reload();
 assert.match(f.review(),/No situation recorded.*\nGeneral saved response — Pause/);assert.match(f.review(2),/One report/);
});
test('stale, questioned and cross-tab changes cannot commit edits',()=>{
 for(const mode of ['expire','question','changed','reload']){
  const f=ready();f.report(1);f.private('clear mistake context 1');
  if(mode==='expire')f.time+=120000;if(mode==='changed')f.tab().respond('log mistake Skip');if(mode==='reload')f.reload();
  const before=f.snapshot();f.private('confirm context change'+(mode==='question'?'?':''));
  assert.equal(f.snapshot(),before);assert.match(f.review(),/I am tired/);
 }
});
test('privacy changes block disclosure and pending edits',()=>{
 for(const setting of ['pause learning','disable session recap','hide personal greeting','hide practice for mistake 1']){
  const f=ready();f.ask('enable mistake practice');f.report(1);f.private('clear mistake context 1');f.tab().respond(setting);
  const before=f.snapshot();f.private('confirm context change');assert.equal(f.snapshot(),before);
  assert.match(f.review(),/^Entry unavailable/);
 }
});
test('invalid or incomplete situations do not become labels',()=>{
 for(const s of ['when','when '+'x'.repeat(161),'when \u202etired','when tired?']){
  const f=ready();f.private('I keep rushing '+s);f.private('confirm mistake');assert.equal(f.ask('mistake history'),'None yet.');
 }
});
test('old reports expire and corrected labels do not inherit previous situations',()=>{
 const f=ready();f.report(1);assert.match(f.report(31),/One report.*1 of 1/);
 f.ask('correct mistake 1 Skipping');assert.match(f.review(),/Skipping\nNo situation/);
});

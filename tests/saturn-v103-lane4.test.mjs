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
test('a repeated statement is only a private one-day draft',()=>{
 const f=page(),before=f.snapshot();
 assert.match(f.private('I keep doing Rush'),/“Rush” for today only.*\nNo matching/);
 assert.equal(f.snapshot(),before);
 assert.match(f.private('confirm mistake'),/First matching day/);
 assert.equal(f.ask('mistake history'),'1. 2026-12-01 • Rush');
});
test('ambiguous repetition requires a choice even with one label',()=>{
 const f=page();f.ask('log mistake Rush');f.at(2);
 assert.match(f.private('I did it again'),/1\. Rush • 2026-12-01/);
 assert.match(f.private('confirm mistake'),/Nothing recorded/);
 assert.doesNotMatch(f.ask('mistake history'),/12-02/);
});
test('a numbered choice identifies a distinct dated label and learns recurrence',()=>{
 const f=page();f.ask('log mistake Rush');f.ask('log mistake Skip');f.at(2);f.ask('log mistake skip');f.at(3);
 assert.match(f.private('I did it again'),/1\. skip • 2026-12-02\n2\. Rush/);
 assert.match(f.private('choose mistake 9'),/listed number/);
 assert.match(f.private('choose mistake 1'),/2 \(2026-12-01, 2026-12-02\)/);
 assert.match(f.private('confirm mistake'),/Repeated on 3 separate days/);
});
test('clarification without history and draft revision preserve only final wording',()=>{
 const f=page();f.private('I did it again');f.private('actually it was Chase');
 assert.match(f.private('Actually, it was Skipping review.'),/“Skipping review”/);
 f.private('confirm mistake');assert.equal(f.ask('mistake history'),'1. 2026-12-01 • Skipping review');
});
test('correcting the confirmed entry requires a distinct command and preserves earlier days',()=>{
 const f=page();f.ask('log mistake Rush');f.at(2);f.private('I keep doing Rush');f.private('confirm mistake');
 const before=f.snapshot();
 assert.match(f.private('actually it was Chase'),/Replace today’s “Rush” with “Chase”/);
 assert.match(f.private('confirm mistake'),/confirm mistake correction/);assert.equal(f.snapshot(),before);
 assert.match(f.private('confirm mistake correction'),/Corrected/);
 assert.equal(f.ask('mistake history'),'1. 2026-12-01 • Rush\n2. 2026-12-02 • Chase');
});
test('same-day duplicates cannot replace a different mistake',()=>{
 const f=page();f.ask('log mistake Rush');f.private('I keep chasing');f.private('confirm mistake');
 const before=f.snapshot();assert.match(f.private('actually it was RUSH'),/Already logged/);
 assert.match(f.private('I keep doing rush'),/Already logged/);assert.equal(f.snapshot(),before);
});
test('cancellation, vague assent and questions cannot commit a draft',()=>{
 for(const phrase of ['cancel mistake','yes','confirm mistake?','cancel']){
  const f=page();f.private('I keep chasing');f.private(phrase);f.private('confirm mistake');assert.equal(f.ask('mistake history'),'None yet.');
 }
});
test('expiry, clock reversal, day changes and reload invalidate private drafts',()=>{
 for(const step of [f=>f.time+=120000,f=>f.time--,f=>f.at(2),f=>f.reload()]){
  const f=page();f.private('I keep chasing');step(f);assert.match(f.private('confirm mistake'),/No current draft/);
 }
});
test('other-tab corrections invalidate numbered evidence even at equal length',()=>{
 const f=page();f.ask('log mistake Rush');f.at(2);f.private('I did it again');
 f.tab().respond('correct mistake 1 Chase');assert.match(f.private('choose mistake 1'),/journal changed/);
 assert.equal(f.ask('mistake history'),'1. 2026-12-01 • Chase');
});
test('privacy changes block both disclosure and saving',()=>{
 for(const setting of ['pause learning','disable session recap','hide personal greeting']){
  const f=page();f.ask('log mistake Secret');f.at(2);f.private('I keep doing Secret');f.tab().respond(setting);
  const before=f.snapshot();
  for(const q of ['confirm mistake','I did it again']){const r=f.private(q);assert.match(r,/unavailable/);assert.doesNotMatch(r,/Secret/)}
  assert.equal(f.snapshot(),before);
 }
});
test('failed storage never reports success or allows a phantom correction',()=>{
 const f=page();f.private('I keep chasing');f.fail=true;assert.match(f.private('confirm mistake'),/couldn’t save/);
 f.fail=false;assert.match(f.private('actually it was Rush'),/No current draft/);assert.equal(f.ask('mistake history'),'None yet.');
});
test('existing undo works immediately after natural confirmation',()=>{
 const f=page();f.private('I keep chasing');f.private('confirm mistake');assert.match(f.private('undo that mistake log'),/Removed/);
 assert.equal(f.ask('mistake history'),'None yet.');
});
test('a hidden practice label stays out of choices and evidence',()=>{
 const f=page();f.ask('enable mistake practice');f.ask('log mistake Secret');f.ask('log mistake Rush');
 assert.match(f.ask('hide practice for mistake 1'),/Hidden/);f.at(2);
 const choices=f.private('I did it again');assert.match(choices,/Rush/);assert.doesNotMatch(choices,/Secret/);
 assert.doesNotMatch(f.private('actually it was secret'),/secret|2026-12-01/i);
 f.private('confirm mistake');assert.doesNotMatch(f.ask('mistake history'),/12-02/);
});

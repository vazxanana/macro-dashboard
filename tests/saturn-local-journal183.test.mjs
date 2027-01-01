import test from 'node:test';
import assert from 'node:assert/strict';
import T from '../assets/pet-tasks.js';

function session(){
 const data=new Map(),store=()=>({getItem:k=>data.get(k),setItem:(k,v)=>data.set(k,v),removeItem:k=>data.delete(k)});
 let time,entries=0;
 const at=d=>{time=new Date(2026,11,d,12).getTime();};
 at(1);
 const brain=T.brain('owner',store,store,()=>time);
 const ask=q=>brain.respond(q);
 const privateReply=q=>{const r=ask(q);assert.equal(r?.private,true,q);return r.text;};
 for(const q of ['learn my habits','enable goal coaching','enable mistake goal links','enable mistake practice','my goal is Review notes','my goal is Track ideas'])ask(q);
 function log(day,goal=1){
  at(day);ask('log mistake Rush');entries++;
  if(goal){ask('preview link mistake '+entries+' to goal '+goal);assert.match(privateReply('apply mistake link'),/Saved/);}
 }
 function work(day,goal=1){at(day);ask('worked on goal '+goal);}
 return {at,ask,log,work,privateReply,snapshot:()=>JSON.stringify([...data]),expire:()=>time+=120000};
}
test('journal follow-ups use linked dates, never assign a same-day log or count a later log twice',()=>{
 const s=session(),q=s.privateReply;
 s.log(2);s.work(2);s.log(3);s.work(4);s.log(7,2);s.work(8,2);s.log(10,0);s.log(12);s.at(13);
 const before=s.snapshot();
 q('review repeated mistakes');
 assert.match(q('Which goals did I link to that?'),/4 of 5.*Goal 1.*Goal 2/s);
 assert.match(q('How soon did I get back on track?'),/1 of 3.*repeat.*Still open.*Goal 2.*1 of 1/s);
 const rows=q('show recovery dates');
 assert.match(rows,/12-02 → window ended before repeat.*12-03 → 2026-12-04/s);
 assert.doesNotMatch(q('show recovery for goal 2'),/Review notes/);
 assert.match(q('which ones had no follow-up?'),/12-12 → still open/);
 assert.match(q('why exclude the same day?'),/reliable order/);
 assert.equal(s.snapshot(),before);
 s.expire();assert.match(q('show recovery dates'),/expired/);
});
test('separate mature unknowns from progress logs and compute median from matches only',()=>{
 const s=session(),q=s.privateReply;
 s.log(1);s.work(2);s.log(3);s.work(5);s.log(6);s.work(9);s.log(10);s.work(18);s.at(19);
 q('review repeated mistakes');
 assert.match(q('when did I get back on track?'),/3 of 4.*Median wait among matches was 2 days.*within seven days • 1/s);
 assert.match(q('show missing follow-ups'),/12-10 → no later log/);
 assert.doesNotMatch(q('show recovery for goal 2'),/Track ideas/);
});
test('unlinked entries are not assigned to a goal by topic',()=>{
 const s=session(),q=s.privateReply;
 s.log(2,0);s.log(5,0);q('review repeated mistakes');
 assert.match(q('which goal is that linked to?'),/No visible goal links/);
});

test('compare complete observation windows, trace each entry, change the interval and retain goal order',()=>{
 const s=session(),q=s.privateReply;
 for(const day of [1,8,15]){
  s.log(day,1);s.work(day+1,1);s.log(day+2,2);
  if(day===1)s.work(day+4,2);
 }
 s.at(23);
 const before=s.snapshot();
 q('review repeated mistakes');
 assert.match(q('compare recovery for goals 1 and 2'),/3-day.*Goal 1.*3 of 3.*Goal 2.*1 of 3.*Goal 1 had a higher share/s);
 assert.match(q('which dates counted?'),/12-01 → 2026-12-02.*12-03 → 2026-12-05/s);
 const missing=q('show the unmatched dates');
 assert.match(missing,/12-10 → no log through 2026-12-13/);
 assert.doesNotMatch(missing,/12-03 →/);
 assert.match(q('swap the goals'),/Goal 2.*Goal 1/s);
 assert.match(q('what about one day instead?'),/1-day.*Goal 2.*0 of 3.*Goal 1.*3 of 3/s);
 assert.match(q('what about 7 days?'),/Too few observations/);
 assert.match(q('which dates were excluded?'),/repeat on 2026-12-10.*waiting through 2026-12-24/s);
 assert.match(q('how did you compare them?'),/7 full days.*equal observation time/);
 assert.match(q('finish the comparison'),/closed/);
 assert.match(q('how often did I do it?'),/6 distinct dates/);
 assert.equal(s.snapshot(),before);
});
test('early progress cannot qualify an unfinished interval or an interval interrupted by another repeat',()=>{
 const s=session(),q=s.privateReply;
 s.log(2);s.work(3);s.log(4);s.log(6,2);s.work(7,2);s.at(8);
 q('review repeated mistakes');
 assert.match(q('compare recovery across linked goals'),/Goal 1.*0 of 1.*Excluded 1.*Goal 2.*no complete windows/s);
 assert.match(q('show excluded dates'),/12-02.*repeat on 2026-12-04.*12-06.*waiting through 2026-12-09/s);
 assert.match(q('compare recovery for goals 2 and 2'),/different visible goals/);
 assert.doesNotMatch(q('compare recovery for goals 1 and 9'),/Review notes/);
 q('compare recovery');s.expire();
 assert.match(q('which dates counted?'),/expired/);
});
test('choose a pair after clarification and carry forward the requested observation period',()=>{
 const s=session(),q=s.privateReply;
 s.ask('my goal is Review execution');
 s.log(1);s.log(4,2);s.log(6,3);s.at(16);
 q('review repeated mistakes');
 assert.match(q('compare recovery over seven days'),/Which two linked goals/);
 const pair=q('goals three and one');
 assert.match(pair,/7-day.*Goal 3.*Goal 1/s);
 assert.doesNotMatch(pair,/Track ideas/);
 assert.match(q('try goal two and goal one instead'),/7-day.*Goal 2.*Goal 1/s);
});

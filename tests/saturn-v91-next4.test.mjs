import {test} from 'node:test';
import assert from 'node:assert/strict';
import T from '../assets/pet-tasks.js';

function page(){
 const data=new Map(),f={time:new Date(2026,11,1,12).getTime()};
 const store=()=>({getItem:k=>data.get(k),setItem:(k,v)=>{if(f.fail)throw Error('full');data.set(k,v)},removeItem:k=>data.delete(k)});
 let brain;
 f.reload=()=>{brain=T.brain('member',store,store,()=>f.time)};f.reload();
 f.at=(day,hour=12)=>{f.time=new Date(2026,11,day,hour).getTime()};
 f.ask=q=>brain.respond(q)?.text;
 f.private=q=>{const r=brain.respond(q);assert.equal(r?.private,true,q);return r.text};
 f.snapshot=()=>JSON.stringify([...data]);
 f.ask('learn my habits');f.private('enable mistake practice');
 f.log=(day,label)=>{f.at(day);assert.match(f.ask('log mistake '+label),/Logged/)};
 return f;
}
const review='review mistake patterns',why='explain mistake pattern 1',better='which mistakes are improving?';
function sample(extra=false){
 const f=page();
 for(const [d,label] of [[2,'Rush'],[4,'RUSH'],[5,'Rush'],[15,'Other'],[16,'Rush'],[17,'Late'],[18,'Other'],...(extra?[[19,'Rush']]:[]),[29,'Pause']])f.log(d,label);
 f.at(30);return f;
}
test('distinct dated case variants count once and retain original journal IDs',()=>{
 const f=sample(),before=f.snapshot(),s=f.private(why);
 assert.match(s,/Mistake 5 .*Rush.*repeated on 4 dates.*3 → 1/);
 assert.match(s,/Earlier • 2026-12-02 \(#1\).*2026-12-05 \(#3\)/);
 assert.match(s,/Recent • 2026-12-16 \(#5\)/);assert.equal(f.snapshot(),before);
});
test('isolated labels stay separate and receive no rehearsal recommendation',()=>{
 const f=sample();assert.doesNotMatch(f.private('review repeated mistakes'),/Late|Pause/);
 assert.doesNotMatch(f.private('review isolated mistakes'),/Rush|Other/);
 assert.match(f.private('explain mistake pattern 6'),/No recurring pattern/);
 assert.doesNotMatch(f.private('explain mistake pattern 6'),/preview practice/);
});
test('equal coverage and a two-date drop qualify with uncertainty',()=>{
 const f=sample(),s=f.private(better);
 assert.match(s,/2026-12-02 through 2026-12-15 • 4 vs 2026-12-16 through 2026-12-29 • 4/);
 assert.match(s,/Rush.*possible improvement/);assert.doesNotMatch(s,/Other|Late/);
 assert.match(f.private(why),/opportunity count/);
});
test('today is excluded from counts and a fresh recurrence prevents a positive signal',()=>{
 const f=sample();f.log(30,'Rush');
 assert.match(f.private(why),/3 → 1[\s\S]*Outside the comparison • 2026-12-30.*[\s\S]*Logged again today/);
 assert.match(f.private(better),/No clear decrease/);
});
test('sparse or declining coverage cannot support improvement',()=>{
 const f=sample();f.ask('remove mistake 8');assert.match(f.private(why),/Too little coverage/);
 const g=page();for(const n of [2,3,4,5,6])g.log(n,'Rush');
 for(const n of [16,17,18,19])g.log(n,'Late');g.at(30);
 assert.match(g.private(why),/coverage declined/);assert.match(g.private(better),/No clear decrease/);
});
test('a one-date change is inconclusive and links to a working practice preview',()=>{
 const f=sample(true);const s=f.private(why);
 assert.match(s,/fall by at least two/);assert.match(f.private(s.match(/“(preview practice for mistake \d+)”/)[1]),/start practice plan/);
});
test('corrections, removal and forgetting recompute from stored records',()=>{
 const f=sample();f.ask('correct mistake 1 Different');assert.match(f.private(why),/isolated/);
 assert.match(f.private(better),/No clear decrease/);f.ask('remove mistake 1');f.reload();
 assert.match(f.private(why),/repeated on 3 dates/);f.ask('forget mistakes');assert.match(f.private(review),/No matching/);
});
test('privacy and opt-outs prevent disclosure',()=>{
 for(const q of ['pause learning','disable mistake practice','skip practice today','use planning only recaps','hide practice for mistake 1']){
  const f=sample();f.ask(q);for(const cmd of [review,why,better])assert.doesNotMatch(f.private(cmd),/rush/i,q);
 }
});
test('hidden records do not supply coverage for another label',()=>{
 const f=sample();f.private('hide practice for mistake 6');
 assert.match(f.private(why),/Too little coverage/);assert.match(f.private(better),/No clear decrease/);
});
test('pagination is bounded and keeps original numbers',()=>{
 const f=page();for(let i=1;i<=7;i++)f.log(i,'Entry '+i);
 assert.match(f.private(review),/Page 1 of 2/);assert.match(f.private(review+' page 2'),/Mistake 1 .*Entry 1/);
 assert.match(f.private(review+' page 3'),/Choose a page/);
});
test('paused responses and paused goal links exclude the entire matching label',()=>{
 const f=sample();f.ask('when I Rush, remind me to Check notes');f.ask('pause response 1');
 assert.doesNotMatch(f.private(review),/Rush/);
 const g=sample();for(const q of ['enable goal coaching','enable mistake goal links','my goal is Review','preview link mistake 1 to goal 1','apply mistake link','pause coaching for goal 1'])g.ask(q);
 assert.doesNotMatch(g.private(review),/Rush/);
});
test('oldest retained day is part of recurrence but outside the completed comparison',()=>{
 const f=page();f.log(1,'Rush');f.log(2,'Rush');f.at(30);
 assert.match(f.private(why),/repeated on 2 dates.*1 → 0[\s\S]*Outside the comparison • 2026-12-01/);
 f.at(31);assert.match(f.private(why),/isolated/);
});

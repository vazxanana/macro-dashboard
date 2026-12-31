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
test('a conversational review follows the displayed order, not original journal numbering',()=>{
 const f=sample(),before=f.snapshot();
 assert.match(f.private('What mistakes do I keep making?'),/Rush.*repeated on 4/);
 assert.match(f.private('Tell me about the first one'),/Mistake 5 .*Rush/);
 assert.match(f.private('When did I last do that?'),/Rush.*2026-12-16.*14 days ago.*#5/);
 assert.match(f.private('How often did I do it?'),/4 distinct dates.*30 days.*opportunities/i);
 assert.match(f.private('Am I getting better at this?'),/3.*1.*possible improvement.*reporting/i);
 assert.match(f.private('What about the second one?'),/Other.*repeated on 2/);
 assert.match(f.private('What should I practice for that?'),/preview practice for mistake 7/);
 assert.equal(f.snapshot(),before);
});
test('a list needs a selection, and a missing item cannot silently retain an earlier label',()=>{
 const f=sample();
 f.private(review);
 assert.match(f.private('when did I last do that'),/choose.*first/i);
 f.private('tell me about the first one');
 assert.match(f.private('what about the fifth one'),/only 4/i);
 assert.doesNotMatch(f.private('when did I last do that'),/Rush/);
});
test('evidence for isolated and repeated mistakes stays distinct',()=>{
 const f=sample();
 f.private('review isolated mistakes');
 assert.match(f.private('tell me about the first one'),/Pause/);
 assert.match(f.private('when was the last time'),/yesterday/);
 assert.doesNotMatch(f.private('what should I practice for that'),/preview practice/);
 assert.match(f.private('am I getting better at this'),/one visible date/i);
 f.private(why);
 assert.match(f.private('what dates was that'),/2026-12-02.*2026-12-16/);
});
test('pronouns stop after an unrelated turn, privacy change, reload or expiry',()=>{
 for(const next of [f=>f.ask('show goals'),f=>f.ask('hide practice for mistake 1'),f=>f.reload(),f=>f.time+=120000,f=>f.time--]){
  const f=sample();f.private(why);next(f);
  assert.doesNotMatch(f.ask('when did I last do that')||'',/Rush|2026-/);
 }
});
test('move within the displayed list and describe the actual gaps between entries',()=>{
 const f=sample();f.private('what mistakes do I keep making');
 f.private('tell me about the first one');
 assert.match(f.private('how long between repeats'),/1 to 11 days.*median 2 days.*14 days since/i);
 assert.match(f.private('what about the next one'),/Other slip|Other/);
 assert.match(f.private('show the next mistake'),/end of this page/);
 assert.match(f.private('how long between repeats'),/3 days.*12 days since/);
 assert.match(f.private('show the previous one'),/Rush/);
 assert.match(f.private('why do I keep doing that'),/cannot tell.*cause.*2026-12-05.*2026-12-16/i);
});
test('do not treat a single entry as an interval or infer a cause',()=>{
 const f=sample();f.private('explain mistake pattern 6');
 assert.match(f.private('how long between repeats'),/at least two dates/i);
 assert.match(f.private('why did I do that'),/cannot tell.*cause.*2026-12-17/i);
});

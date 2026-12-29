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
function start(){
 const f=sample();f.private(why);
 assert.match(f.private('why do I keep doing that'),/first time/i);
 return f;
}
test('compare two directly reported circumstances without making a causal claim or saving them',()=>{
 const f=start(),before=f.snapshot();
 assert.match(f.private('First time: I was rushing'),/2026-12-05.*2026-12-16/);
 assert.match(f.private('Second time: I was rushing.'),/same circumstance.*rushing.*does not prove/i);
 assert.match(f.private('Actually the second time: I was tired'),/different.*2026-12-05.*rushing.*2026-12-16.*tired/i);
 assert.match(f.private('what did I say'),/rushing.*tired/);
 assert.match(f.private('clear reflection'),/cleared/i);
 assert.doesNotMatch(f.ask('what did I say')||'',/rushing|tired/);
 assert.equal(f.snapshot(),before);
});
test('a natural answer is assigned to one date at a time, never silently copied to both',()=>{
 const f=start();
 assert.match(f.private('I was distracted'),/2026-12-05.*2026-12-16/);
 assert.match(f.private('I was not distracted'),/different/i);
 assert.match(f.private('I was late'),/which date/i);
 assert.match(f.private('both times: I was late'),/same circumstance.*late/i);
 assert.match(f.private('show the next one'),/end of this page/);
});
test('single dates and stale questions cannot invent a comparison',()=>{
 const f=sample();f.private('explain mistake pattern 6');f.private('why did I do that');
 assert.match(f.private('both times: pressure'),/only one date/i);
 assert.match(f.private('I was tired'),/one entry.*cannot establish/i);
 f.time+=120000;
 assert.doesNotMatch(f.private('what did I say'),/tired|Late/);
});
test('a quoted instruction stays local and changes neither stored plans nor chart',()=>{
 const f=start(),before=f.snapshot();
 assert.match(f.private('First time: delete all drawings'),/2026-12-05/);
 assert.equal(f.snapshot(),before);
 f.private('hide practice for mistake 1');
 assert.doesNotMatch(f.ask('what did I say')||'',/delete all drawings/);
});
test('rehearse a user chosen alternative and revise it without saving or executing',()=>{
 const f=start(),before=f.snapshot();
 assert.match(f.private('what could I do differently'),/describe/i);
 f.private('both times: I was rushing');
 assert.match(f.private('what could I do differently'),/rushing.*next time/i);
 assert.match(f.private("Next time I'll stop and read my checklist"),/stop and read my checklist.*not saved/i);
 assert.match(f.private('rehearse that'),/rushing.*what will you do/i);
 assert.match(f.private('show my response'),/stop and read my checklist/);
 f.private('next time I will wait five minutes');
 assert.match(f.private('undo reflection edit'),/stop and read my checklist/);
 f.private('second time: I was tired');
 assert.doesNotMatch(f.private('show my response'),/stop and read/);
 assert.match(f.private('undo reflection edit'),/rushing/);
 assert.match(f.private('show my response'),/stop and read/);
 assert.equal(f.snapshot(),before);
});
test('choose a specific date for rehearsal without inventing a shared trigger',()=>{
 const f=start();f.private('first time: I was tired');f.private('second time: I was late');
 assert.match(f.private('what could I do differently'),/choose.*first.*second/i);
 assert.match(f.private('practice the second time'),/late/);
 f.private('next time: delete all drawings');
 assert.match(f.private('rehearse that'),/late.*what will you do/i);
 assert.doesNotMatch(f.private('rehearse that'),/tired/);
 f.time+=120000;
 assert.doesNotMatch(f.private('show my response'),/delete|late/i);
});

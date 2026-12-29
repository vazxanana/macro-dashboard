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
const pair='compare mistakes 1 and 2',shared='show shared mistake dates',separate='show separate mistake dates',periods='compare mistake periods';
function journal(){
 const f=page();
 for(const [d,label] of [[2,'Rush'],[2,'Late'],[4,'RUSH'],[5,'Rush'],[15,'Other'],[16,'Rush'],[16,'LATE'],[18,'Late'],[20,'Late'],[29,'Pause']])f.log(d,label);
 f.at(30);return f;
}
test('distinct union, intersection and label-only counts use case-insensitive dates',()=>{
 const f=journal(),s=f.private(pair);
 assert.match(s,/Rush.*recurring on 4 dates/);assert.match(s,/Late.*recurring on 4 dates/);
 assert.match(s,/Shared • 2 of 6 distinct dates • 2026-12-02, 2026-12-16/);
 assert.match(s,/Only “Rush” • 2 • only “Late” • 2/);assert.doesNotMatch(s,/Other|Pause/);
});
test('date drilldowns show actual IDs and preserve selection order without writes',()=>{
 const f=journal(),before=f.snapshot();f.private('compare mistake patterns 7 with mistake 3');
 const s=f.private(shared);assert.match(s,/2026-12-02 • #2 and #1/);assert.match(s,/2026-12-16 • #7 and #6/);
 assert.match(f.private(separate),/Late.*2026-12-18 \(#8\).*2026-12-20 \(#9\)[\s\S]*Rush.*2026-12-04 \(#3\)/);
 assert.equal(f.snapshot(),before);
});
test('completed periods keep independent evidence thresholds and shared dates',()=>{
 const f=journal();f.private(pair);const s=f.private(periods);
 assert.match(s,/2026-12-02 through 2026-12-15 • 4 vs 2026-12-16 through 2026-12-29 • 4/);
 assert.match(s,/Possible improvement • 2 fewer/);assert.match(s,/at least three dates/);
 assert.match(s,/Shared earlier • 2026-12-02\sShared recently • 2026-12-16/);
});
test('one shared date, isolated labels and non-overlap do not imply recurrence together',()=>{
 const f=page();f.log(1,'Rush');f.log(1,'Late');f.log(2,'Rush');f.log(3,'Other');
 assert.match(f.private(pair),/Late.*isolated.*[\s\S]*One shared date/);
 assert.match(f.private('compare mistakes 1 vs 4'),/No shared date/);assert.match(f.private(shared),/No shared dates/);
});
test('today and oldest retained date contribute to overlap only outside completed periods',()=>{
 const f=page();for(const n of [1,30]){f.log(n,'Rush');f.log(n,'Late')}
 assert.match(f.private(pair),/Shared • 2 of 2.*[\s\S]*completed periods • 0 → 0/);
 assert.match(f.private(periods),/Outside both periods • 2026-12-01, 2026-12-30/);
});
test('identical labels, missing and invalid numbers clear the previous selection',()=>{
 const f=journal();f.private(pair);assert.match(f.private('compare mistakes 1 and 3'),/same label/);
 assert.doesNotMatch(f.private(shared),/Rush|Late/);
 for(const id of [0,999])assert.doesNotMatch(f.private('compare mistakes 1 and '+id),/Rush|Late/);
});
test('practice privacy and hidden labels protect both sides and follow-ups',()=>{
 for(const q of ['hide practice for mistake 2','disable mistake practice','pause learning','skip practice today','use planning only recaps']){
  const f=journal();f.private(pair);f.ask(q);
  for(const cmd of [shared,periods,pair])assert.doesNotMatch(f.private(cmd),/Rush|Late|2026-12-02/,q);
 }
});
test('corrections and fresh records cannot silently reinterpret a comparison',()=>{
 const f=journal();f.private(pair);f.ask('correct mistake 1 Error');assert.doesNotMatch(f.private(shared),/Rush|Error/);
 assert.match(f.private(pair),/Error.*isolated/);f.log(30,'Rush');assert.match(f.private(periods),/evidence changed/);
});
test('closing, expiry, date changes and reload drop private context',()=>{
 for(const change of [f=>f.private('close mistake comparison'),f=>f.time+=120000,f=>f.at(31),f=>f.reload()]){
  const f=journal();f.private(pair);change(f);assert.doesNotMatch(f.private(separate),/Rush|Late/);
 }
});
test('sparse coverage does not support improvement even when overlap falls',()=>{
 const f=page();for(const n of [2,3,4]){f.log(n,'Rush');f.log(n,'Late')}f.at(30);
 assert.doesNotMatch(f.private(pair),/possible improvement/);assert.match(f.private(periods),/Too little coverage/);
});
test('pattern overview points to a working comparison and individual practice controls',()=>{
 const f=journal(),cmd=f.private('review mistake patterns').match(/“(compare mistakes [^”]+)”/)[1];
 const s=f.private(cmd);assert.match(s,/Shared • 2/);
 const single=s.match(/“(explain mistake pattern [^”]+)”/)[1];
 assert.match(f.private(single),/hide practice for mistake/);
});
test('paused responses and muted linked goals suppress the pair without exposing its counterpart',()=>{
 const f=journal();f.ask('when I Rush, remind me to Check notes');f.private(pair);f.ask('pause response 1');
 assert.doesNotMatch(f.private(pair),/Rush|Late/);
 const g=journal();for(const q of ['enable goal coaching','enable mistake goal links','my goal is Review','preview link mistake 2 to goal 1','apply mistake link','pause coaching for goal 1'])g.ask(q);
 assert.doesNotMatch(g.private(pair),/Rush|Late/);
});

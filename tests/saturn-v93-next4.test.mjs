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
 f.ask('learn my habits');
 f.chart=(day,frame='1h',market='xau',ok=true)=>{f.at(day);brain.observe([{do:'chart',market,frame}],{ok})};
 f.group=day=>{f.at(day);brain.observe([{do:'charts',list:[{k:'xau',tf:'1h'},{k:'xau',tf:'4h'}]}],{ok:true})};
 return f;
}
const when='when do my chart requests cluster?',pairs='show recurring chart combinations',gold='explain chart activity for gold 1h';
function sample(){
 const f=page();
 for(const n of [2,3,7,9,15,16,23]){f.chart(n);if(n===9||n===16)f.chart(n,'4h')}
 f.chart(29,'15m');f.at(30);return f;
}
test('completed calendar dates, equal weekday exposure and read-only review',()=>{
 const f=sample(),s=f.snapshot(),a=f.private(when);
 assert.match(a,/2026-12-02 through 2026-12-29 • 8 active dates/);
 assert.match(a,/Wednesday 4\/4/);assert.match(a,/Most often recorded • Wednesday • 2026-12-02, 2026-12-09, 2026-12-16, 2026-12-23/);
 assert.match(a,/No intraday times/);assert.equal(f.snapshot(),s);
});
test('recurring combinations count days and one-offs separately and link to details',()=>{
 const f=sample(),s=f.private('which market/timeframe combinations recur on distinct days?');
 assert.match(s,/2 recurring • 1 on one date/);assert.match(s,/1h • 7 of 8 active dates/);assert.match(s,/4h • 2 of 8 active dates/);
 assert.match(f.private(s.match(/“(explain chart activity for [^”]+)”/)[1]),/7 of 8 active dates/);
});
test('per-combination review separates completed windows from today',()=>{
 const f=sample();f.chart(30);
 const s=f.private(gold);assert.match(s,/8 of 9 active dates/);
 assert.match(s,/Earlier 14 days • 5 of 5 active dates/);assert.match(s,/Recent 14 days • 2 of 3 active dates/);
 assert.match(f.private(when),/8 active dates/);
});
test('same-day repeats and distinct frames never inflate active dates',()=>{
 const f=page();f.chart(2);f.chart(2);f.chart(2,'4h');f.at(3);
 assert.match(f.private(pairs),/1 active date • 2 combinations.*\sNo combination/);
 assert.match(f.private(gold),/One recorded date/);assert.match(f.private(when),/Too little evidence/);
});
test('weekday details list exact combinations, peak dates preserve ties',()=>{
 const f=sample();assert.match(f.private('show chart requests on Wednesdays'),/2026-12-09 .*1h.*4h/);
 assert.match(f.private('show busiest chart dates'),/2 • 2026-12-09, 2026-12-16/);
});
test('sparse and tied weekday samples do not imply a preferred day',()=>{
 const f=page();for(const n of [2,3,9,10,16])f.chart(n);f.at(17);assert.match(f.private(when),/Too little evidence/);
 f.chart(17);f.at(18);assert.match(f.private(when),/Several weekdays tie/);
});
test('failed and guided chart requests are excluded',()=>{
 const f=page();f.chart(2,'1h','xau',false);f.group(3);f.chart(4);f.at(5);
 assert.match(f.private(pairs),/No combination/);assert.match(f.private(when),/1 active date/);
});
test('learning, recap privacy, pauses and skips suppress all detail',()=>{
 for(const q of ['pause learning','use planning only recaps','skip chart habits today','pause chart habit prompts','forget habits']){
  const f=sample();f.ask(q);for(const cmd of [when,pairs,gold])assert.doesNotMatch(f.private(cmd),/2026-12-09|Gold 1h|Wednesday 4/i,q);
 }
});
test('market exclusion, interval pauses and forgotten chart history update denominators',()=>{
 const f=sample();f.private('enable chart habit prompts');f.private('pause chart habits for gold 1h');
 assert.match(f.private(pairs),/4h • 2 of 3 active dates/);assert.doesNotMatch(f.private(gold),/2026-12-09/);
 f.private('resume chart habits for gold 1h');f.private('forget chart habits for gold 1h');
 assert.doesNotMatch(f.private(pairs),/1h • 7/);
 f.ask('exclude gold from chart learning');assert.match(f.private(pairs),/No combination/);
});
test('retention changes recurrence without persisting an inferred preference',()=>{
 const f=page();f.chart(1);f.chart(2);f.at(30);assert.match(f.private(pairs),/1 recurring/);
 f.at(31);f.reload();assert.match(f.private(pairs),/No combination/);
});
test('a second market retains separate sample sizes and a bounded second page',()=>{
 const f=page();
 for(const n of [2,3])for(const market of ['xau','xag'])for(const frame of ['1h','4h','15m'])f.chart(n,frame,market);
 f.at(4);assert.match(f.private(pairs),/6 recurring.*[\s\S]*Page 1 of 2/);
 assert.match(f.private(pairs+' page 2'),/2 of 2 active dates.*[\s\S]*Page 2 of 2/);
 assert.match(f.private(pairs+' page 3'),/Choose a page/);
 f.ask('exclude gold from chart learning');assert.match(f.private(pairs),/3 recurring.*[\s\S]*silver/i);
});
test('six distinct dates with three matching weekdays meet the threshold, dispersed activity does not',()=>{
 const f=page();for(const n of [2,3,7,9,15,16])f.chart(n);f.at(17);
 assert.match(f.private(when),/Most often recorded • Wednesday/);
 const g=page();for(const n of [2,3,4,5,6,7,8,9])g.chart(n);g.at(10);
 assert.match(g.private(when),/Too little evidence/);
});

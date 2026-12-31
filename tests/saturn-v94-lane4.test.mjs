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
const ask='which chart do I revisit on Wednesdays?',compare='compare gold 1h and silver 4h on Wednesdays';
function week(gold=[2,9,16,23],other=[3,7,15,20],silver=[9,23]){
 const f=page();
 for(let n=1;n<30;n++){
  if(gold.includes(n))f.chart(n);
  if(silver.includes(n))f.chart(n,'4h','xag');
  if(other.includes(n))f.chart(n,'15m','xau');
 }
 f.at(30);return f;
}
test('eligible suggestion names exact market, interval, support dates and denominator without writes',()=>{
 const f=week(),before=f.snapshot(),s=f.private(ask);
 assert.match(s,/Consider revisiting gold 1h on Wednesday/i);
 assert.match(s,/4 of 4 active Wednesdays • 2026-12-02, 2026-12-09, 2026-12-16, 2026-12-23/);
 assert.match(s,/Other active dates • 0 of 4/);assert.match(s,/At most four Wednesdays/);
 assert.equal(f.snapshot(),before);
});
test('comparison preserves order, separates overlap, and gives a working invitation',()=>{
 const f=week(),q=f.private(ask).match(/“(compare [^”]+)”/)[1];
 const before=f.snapshot(),s=f.private(q);
 assert.match(s,/Both on • 2026-12-09, 2026-12-23/);
 assert.match(s,/gold 1h only • 2026-12-02, 2026-12-16/i);
 assert.match(s,/silver 4h only • none recorded/i);
 assert.match(s,/Only gold 1h meets/i);assert.equal(f.snapshot(),before);
});
test('limited matching and baseline days cannot justify a suggestion',()=>{
 for(const f of [week([9,23]),week(undefined,[3,7])]){
  assert.match(f.private(ask),/No supported weekday/);assert.doesNotMatch(f.private(compare),/Only .* meets/);
 }
});
test('a chart used on every active day is not weekday-specific',()=>{
 const f=week([2,3,7,9,15,16,20,23]);
 assert.match(f.private(ask),/At least as common/);assert.match(f.private(compare),/Neither meets/);
});
test('three matches need the latest completed weekday',()=>{
 const f=week([2,9,16]);
 assert.match(f.private(ask),/Absent on the latest completed Wednesday/);
 assert.match(week([2,9,23]).private(ask),/Consider revisiting/);
});
test('two supported alternatives do not produce a forced winner',()=>{
 const f=week(undefined,undefined,[2,16,23]);
 assert.match(f.private(ask),/2 combinations meet/);assert.match(f.private(compare),/Both meet/);
});
test('today and same-day repeats do not change the prior four weekday samples',()=>{
 const f=week(),before=f.private(ask);f.chart(30);f.chart(30,'4h','xag');
 assert.equal(f.private('suggest a chart today'),before);
});
test('pause persists across reload without changing existing direct history',()=>{
 const f=week();f.private('pause weekday chart suggestions');f.reload();
 assert.match(f.private(compare),/suggestions are paused/);
 assert.doesNotMatch(f.private('show chart requests on Wednesdays'),/which chart do I revisit/);
 assert.match(f.private('show chart requests on Wednesdays'),/2026-12-09/);
 f.private('resume weekday chart suggestions');assert.match(f.private(ask),/Consider revisiting/);
});
test('privacy, learning and chart opt-outs are honored',()=>{
 for(const q of ['pause learning','use planning only recaps','skip chart habits today','pause chart habit prompts','forget habits']){
  const f=week();f.ask(q);assert.doesNotMatch(f.private(ask),/Consider revisiting|gold 1h/i,q);
 }
 const f=week();f.private('enable chart habit prompts');f.private('pause chart habits for gold 1h');
 assert.doesNotMatch(f.private(ask),/gold 1h/i);assert.doesNotMatch(f.private(compare),/Both on/);
});
test('identical selections and absent charts are safely rejected',()=>{
 const f=week();for(const q of ['compare gold 1h and gold 1h on Wednesday','compare gold 1h and gold 4h on Wednesdays'])
 assert.match(f.private(q),/two different visible/);
});
test('failed opt-out write is reported and leaves the prior choice intact',()=>{
 const f=week();f.fail=true;assert.match(f.private('pause weekday chart suggestions'),/Could not save/);
 f.fail=false;assert.match(f.private(ask),/Consider revisiting/);
});
test('excluded markets disappear from evidence and comparison errors reveal neither selection',()=>{
 const f=week();f.ask('exclude gold from chart learning');
 assert.doesNotMatch(f.private(compare),/gold|silver|2026-/i);
 assert.doesNotMatch(f.private(ask),/gold/i);
});

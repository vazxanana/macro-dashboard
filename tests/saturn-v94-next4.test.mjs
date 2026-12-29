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
const ask='review chart routine changes',detail='explain chart routine for gold 1h',dates='show chart routine dates';
function sample(){
 const f=page();f.chart(8);
 for(const n of [14,15,16,17,21,22,23,24]){
  if(n===14||n>=21)f.chart(n);
  if(n<=17||n===21)f.chart(n,'4h','xag');
 }
 f.at(30);return f;
}
test('completed calendar weeks exclude current visits and partial weeks',()=>{
 const f=sample();f.chart(28,'15m');f.chart(30,'15m');
 const r=f.private('compare completed chart weeks');
 assert.match(r,/2026-12-14 through 2026-12-20/);assert.match(r,/2026-12-21 through 2026-12-27/);
 assert.doesNotMatch(r,/15m/);assert.match(r,/1 earlier → 1 recent/);
});
test('reports separate visit counts and shares in both directions',()=>{
 const r=sample().private('How have my chart routines changed?');
 assert.match(r,/gold 1h .*1\/4 active dates \(25%\) → 4\/4 active dates \(100%\).*Possible increase/i);
 assert.match(r,/silver 4h .*4\/4 active dates .*1\/4 active dates .*Possible decrease/i);
});
test('direction filters return supported changes only',()=>{
 const f=sample();
 for(const [direction,hit,miss] of [['more',/gold/i,/silver/i],['less',/silver/i,/gold/i]]){
  const r=f.private('which charts did I revisit '+direction+' often?');
  assert.match(r,hit);assert.doesNotMatch(r,miss);
 }
});
test('explanations expose dated evidence and separate prior context',()=>{
 const r=sample().private(detail);
 assert.match(r,/Earlier dates • 2026-12-14\nRecent dates • 2026-12-21, 2026-12-22, 2026-12-23, 2026-12-24/);
 assert.match(r,/Matched weekdays • 1 → 4 of 4/);assert.match(r,/Context only .*2026-12-08/);
});
test('active date audit deduplicates requests and omits failed and guided records',()=>{
 const f=page();f.chart(14);f.chart(14);f.group(15);f.chart(16,'1h','xau',false);f.at(30);
 const r=f.private(dates);assert.match(r,/1 active date\b/);assert.match(r,/2026-12-14 .*1 distinct combination/);
 assert.doesNotMatch(r,/2026-12-1[56]/);assert.match(f.private(ask),/Too little coverage/);
});
test('empty logs never imply decline or reveal unrecorded selections',()=>{
 const f=page();f.at(30);assert.match(f.private(ask),/No visible activity/);
 assert.doesNotMatch(f.private(detail),/gold|2026-/i);
});
test('disjoint logging days preclude a shift',()=>{
 const f=page();for(const n of [14,15,16,24,25,26])f.chart(n,n<20?'4h':'1h');
 f.at(30);assert.match(f.private(detail),/Different active weekdays/);
 assert.match(f.private('which charts did I revisit more often'),/No supported change/);
});
test('more visits with lower share are inconclusive',()=>{
 const f=page();for(const n of [14,15,16,21,22,23,24,25,26,27])f.chart(n,n>25?'4h':'1h');
 f.at(30);assert.match(f.private(detail),/3\/3 .*5\/7 .*Inconclusive[\s\S]*share did not move/);
});
test('extra visits on unmatched weekdays cannot drive a conclusion',()=>{
 const f=page();for(const n of [14,15,16,21,22,23,24,25])f.chart(n,[14,21,24,25].includes(n)?'1h':'4h');
 f.at(30);assert.match(f.private(detail),/1 → 1 of 3.*\nThe difference falls below/);
});
test('one-off visits and unchanged counts have distinct explanations',()=>{
 const f=page();for(const n of [14,15,16,21,22,23])f.chart(n,'4h');
 f.chart(23);f.at(30);assert.match(f.private(detail),/One visible date/);
 assert.match(f.private('explain chart routine for gold 4h'),/Same number/);
});
test('all pages are reachable and invalid pages disclose no results',()=>{
 const f=page();for(const m of ['xau','xag'])for(const tf of ['1h','4h','15m'])f.chart(14,tf,m);
 f.at(30);assert.match(f.private(ask),/page 2/i);assert.match(f.private(ask+' page 2'),/Page 2 of 2/);
 assert.match(f.private(ask+' page 0'),/^Choose a page/);
});
test('private queries preserve memory across reload',()=>{
 const f=sample(),s=f.snapshot(),r=f.private(ask);f.private(detail);f.private(dates);f.reload();
 assert.equal(f.private(ask),r);assert.equal(f.snapshot(),s);
});
test('quiet and forgotten activity cannot surface through any report',()=>{
 for(const q of ['pause learning','use planning only recaps','skip chart habits today','pause chart habit prompts','forget habits']){
  const f=sample();f.ask(q);for(const cmd of [ask,detail,dates])assert.doesNotMatch(f.private(cmd),/gold|silver|2026-12-24/i,q);
 }
});
test('market exclusion and interval pause recompute both denominators',()=>{
 for(const q of ['exclude gold from chart learning','pause chart habits for gold 1h']){
  const f=sample();f.private('enable chart habit prompts');f.private(q);
  assert.doesNotMatch(f.private(detail),/gold|2026-/i);assert.match(f.private(ask),/Recent .*1 active date\b/);
  assert.doesNotMatch(f.private(dates),/2026-12-24/);
 }
});

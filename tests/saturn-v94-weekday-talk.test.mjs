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
test('weekday explanation, exceptions and comparison stay private without a chart action',()=>{
 const f=week(),before=f.snapshot();
 f.private(ask);
 assert.match(f.private('why that chart?'),/gold 1h.*4 of 4.*Wednesday.*0 of 4/i);
 assert.match(f.private('which days did I miss it?'),/No missing Wednesday/i);
 assert.match(f.private('compare those two'),/Both on.*2026-12-09.*2026-12-23/);
 assert.match(f.private('why not the second one?'),/silver 4h.*Fewer than three/i);
 assert.match(f.private('show the first one again'),/gold 1h.*4 of 4/i);
 assert.equal(f.snapshot(),before);
});
test('weekday corrections preserve a pair, use the requested day and accept a new visible alternative',()=>{
 const f=week();f.private(compare);
 assert.match(f.private('no, I meant Thursday'),/Thursday.*Both on/s);
 assert.match(f.private('what about Wednesdays'),/Wednesday.*Both on.*2026-12-09/s);
 assert.match(f.private('replace the second with gold 15m'),/gold 15m.*Only gold 1h/is);
 assert.doesNotMatch(f.private('replace the first with silver 15m'),/gold|silver|2026-/i);
 assert.doesNotMatch(f.ask('compare those two')||'',/gold|silver|2026-/i);
});
test('missing log days differ from visible activity on another chart',()=>{
 const f=week([2,9,23],[3,7,15,20],[9,16]);f.private(ask);
 assert.match(f.private('which days did I miss it'),/other charts.*2026-12-16.*no visible activity.*none/i);
 const g=week([2,9,23]);g.private(ask);
 assert.match(g.private('which days did I miss it'),/no visible activity.*2026-12-16/i);
});
test('retire short chart references after new evidence, topic change, expiry or restart',()=>{
 for(const next of [f=>f.ask('show goals'),f=>f.reload(),f=>f.time+=120000,f=>f.time--,f=>f.chart(30,'4h','xag'),f=>f.ask('pause learning')]){
  const f=week();f.private(ask);next(f);
  assert.doesNotMatch(f.ask('why that chart')||'',/gold|silver|2026-/i);
 }
});
test('avoid silently choosing between multiple eligible charts or dispatching mixed instructions',()=>{
 const f=week(undefined,undefined,[2,9,16,23]);f.private(ask);
 assert.match(f.private('why that chart'),/choose.*first.*second/i);
 assert.equal(f.ask('compare those two and open gold'),undefined);
});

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
 f.panel={activeChart:1,layout:1,ready:true,market:'nas100',frame:'1h'};
 f.turn=q=>brain.respond(q,f.panel.market,null,f.panel.frame,f.panel);
 f.observe=steps=>brain.observe(steps,{ok:true});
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
const open='open that chart',confirm='confirm weekday switch';
test('opens the reviewed weekday target exactly once without reinforcing its history',()=>{
 const f=week(),before=f.snapshot();
 f.turn(ask);const preview=f.turn(open);
 assert.equal(preview.private,true);assert.ok(!preview.steps);
 assert.match(preview.text,/gold 1h.*confirm weekday switch/i);
 const result=f.turn(confirm);
 assert.deepEqual(result.steps,[{do:'chart',market:'xau',frame:'1h',fromHistory:true}]);
 f.observe(result.steps);assert.equal(f.snapshot(),before);
 assert.ok(!f.turn(confirm)?.steps);
});
test('comparison requires a choice and a changed selection retires the previous switch',()=>{
 const f=week();f.turn(compare);
 assert.match(f.turn(open).text,/choose/i);
 assert.match(f.turn('open the first chart').text,/gold 1h/i);
 assert.match(f.turn('open the second chart').text,/silver 4h/i);
 assert.equal(f.turn(confirm).steps[0].market,'xag');
 f.turn(ask);f.turn(open);f.turn('no, I meant Thursday');
 assert.ok(!f.turn(confirm)?.steps);
});
test('pending switch expires or refuses changed screen and history',()=>{
 for(const next of [f=>f.time+=30000,f=>f.time--,f=>f.panel.activeChart++,f=>f.panel.layout++,f=>f.panel.market='xag',
 f=>f.panel.frame='4h',f=>f.panel.ready=false,f=>f.chart(30),f=>f.reload(),f=>f.turn('cancel weekday switch'),f=>f.turn('pause learning')]){
  const f=week();f.turn(ask);f.turn(open);next(f);
  assert.ok(!f.turn(confirm)?.steps);
 }
});
test('unsupported suggestions and wrong ordinal cannot open anything',()=>{
 const f=week([9,23]);f.turn(ask);
 assert.doesNotMatch(f.turn('open the suggested chart').text,/confirm weekday switch/i);
 assert.ok(!f.turn(confirm)?.steps);
 const g=week();g.turn(ask);
 assert.doesNotMatch(g.turn('open the third chart').text,/confirm weekday switch/i);
 assert.ok(!g.turn(confirm)?.steps);
});
test('read back the queued switch without extending the deadline or accidentally selecting another chart',()=>{
 const f=week();f.turn(compare);f.turn('open the second chart');f.time+=23000;
 assert.match(f.turn('which chart will you open').text,/silver 4h.*7 seconds/i);
 assert.match(f.turn('why that chart').text,/silver 4h.*Fewer than three/i);
 f.time+=7000;assert.ok(!f.turn(confirm).steps);
 const g=week();g.turn(compare);g.turn('open the first chart');
 g.turn('why that chart');assert.equal(g.turn(confirm).steps[0].market,'xau');
});
test('a late preview reports only the remaining review time and does not allow stale confirmation',()=>{
 const f=week();f.turn(ask);f.time+=115000;
 assert.match(f.turn(open).text,/within 5 seconds/);
 f.time+=5000;
 assert.doesNotMatch(f.turn('which chart will you open').text,/gold|silver/i);
 assert.ok(!f.turn(confirm).steps);
});
test('a changed panel stops the pending readback before revealing the old selection',()=>{
 const f=week();f.turn(ask);f.turn(open);f.panel.activeChart++;
 assert.doesNotMatch(f.turn('which chart will you open').text,/gold|silver/i);
 assert.ok(!f.turn(confirm).steps);
});
test('a spoken-style correction retargets the preview only and keeps the original timer',()=>{
 const f=week();f.turn(compare);f.turn('open the first chart');f.time+=17000;
 const revised=f.turn('no, I meant the second one');
 assert.match(revised.text,/silver 4h.*13 seconds/i);
 assert.ok(!revised.steps);
 f.time+=13000;assert.ok(!f.turn(confirm).steps);
});
test('an uncertain target withdraws the former choice instead of accepting it on confirmation',()=>{
 const f=week();f.turn(compare);f.turn('open the first chart');
 assert.match(f.turn('actually the third chart').text,/choose/i);
 assert.ok(!f.turn(confirm).steps);
});
test('a changed panel must not inherit a correction and a user can back out conversationally',()=>{
 const f=week();f.turn(compare);f.turn('open the first chart');f.panel.activeChart++;
 assert.doesNotMatch(f.turn('no, I meant the second one').text,/silver|gold/i);
 assert.ok(!f.turn(confirm).steps);
 f.turn(ask);f.turn(open);assert.match(f.turn('never mind').text,/cancelled/i);
 assert.ok(!f.turn(confirm).steps);
});

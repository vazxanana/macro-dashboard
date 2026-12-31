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
function route(){
 const f=week(),calls=[];
 const env={onDesk:()=>true,now:()=>f.time,chartState:()=>f.panel,shown:()=>f.panel.market,
  snap:()=>({...f.panel}),chart:async(market,frame)=>{
    calls.push([market,frame]);
    if(!f.ignore)Object.assign(f.panel,{market,frame});
    return 'Switched '+market;
  }};
 f.run=steps=>T.run(steps,env);f.calls=calls;
 f.start=()=>{f.turn(ask);f.turn(open);return f.turn(confirm).steps;};
 return f;
}
const back='restore my previous weekday chart',apply='confirm weekday return';
async function switched(frame='4h'){
 const f=route();f.panel.frame=frame;
 assert.equal((await f.run(f.start())).ok,true);
 return f;
}
test('compare both charts without arming a return',async()=>{
 const f=await switched(),answer=f.turn('what changed on my chart?');
 assert.equal(answer.private,true);
 assert.match(answer.text,/NAS100 4h.*XAU 1h.*Both market and interval/);
 assert.ok(!f.turn(apply).steps);
 const g=await switched('1h');assert.match(g.turn('what changed on my chart').text,/Only the market/);
});
test('restore only the previous market while keeping the new interval',async()=>{
 const f=await switched();
 assert.match(f.turn('restore only my previous market').text,/NAS100 1h.*interval stays/);
 assert.equal(f.calls.length,1);
 assert.ok((await f.run(f.turn(apply).steps)).ok);
 assert.deepEqual(f.calls[1],['nas100','1h']);
});
test('a revised return keeps the new market and restores only the previous interval',async()=>{
 const f=await switched();
 assert.match(f.turn('go back to my previous chart').text,/NAS100 4h/);
 f.time+=19000;
 assert.match(f.turn('restore just my previous interval').text,/XAU 4h.*market stays.*11 seconds/);
 f.time+=4000;
 assert.match(f.turn('where are we going back to?').text,/XAU 4h.*7 seconds/);
 assert.ok((await f.run(f.turn(apply).steps)).ok);
 assert.deepEqual(f.calls[1],['xau','4h']);
});
test('no change requests and conversational cancellations disarm the previous choice',async()=>{
 for(const q of ['restore just my previous interval','stay here','never mind','stay on this chart']){
  const f=await switched('1h');f.turn(back);
  assert.match(f.turn(q).text,/cancelled|already/);
  assert.ok(!f.turn(apply).steps);assert.equal(f.calls.length,1);
 }
});
test('an unrelated turn, panel drift or deadline cannot approve a revision',async()=>{
 for(const change of [f=>f.time+=30000,f=>f.panel.frame='5m',f=>f.turn('how are you')]){
  const f=await switched();f.turn(back);change(f);
  assert.ok(!f.turn('restore only my previous market')?.steps);
  assert.ok(!f.turn(apply).steps);assert.equal(f.calls.length,1);
 }
});

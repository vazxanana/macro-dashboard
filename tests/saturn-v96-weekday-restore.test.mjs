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
test('only a verified switch creates a one-shot return to the original chart',async()=>{
 const f=route(),before=f.snapshot(),steps=f.start();
 assert.ok(!f.turn(back)?.steps);
 const result=await f.run(steps);assert.ok(result.ok,result.text);
 assert.match(f.turn(back).text,/nas100.*1h.*confirm weekday return/i);
 const restore=f.turn(apply);
 assert.equal(restore.private,true);
 assert.equal((await f.run(restore.steps)).ok,true);
 assert.deepEqual(f.calls,[['xau','1h'],['nas100','1h']]);
 assert.equal(f.snapshot(),before);
 assert.ok(!f.turn(apply)?.steps);
 assert.equal((await f.run(restore.steps)).ok,false);
 assert.equal(f.calls.length,2);
});
test('stale delayed instructions do not replace a manually selected screen',async()=>{
 for(const change of [f=>f.time+=30000,f=>f.panel.activeChart++,f=>f.panel.market='xag',f=>f.panel.frame='4h',f=>f.panel.ready=false,f=>f.panel.layout=2]){
  const f=route(),steps=f.start();change(f);
  assert.equal((await f.run(steps)).ok,false);assert.equal(f.calls.length,0);
 }
});
test('manual changes, expiry and cancellation interrupt a pending return',async()=>{
 for(const change of [f=>f.time+=30000,f=>f.panel.market='xag',f=>f.panel.layout=2,f=>f.turn('cancel weekday return'),f=>f.turn('pause learning')]){
  const f=route();await f.run(f.start());assert.match(f.turn(back).text,/confirm weekday return/);
  change(f);assert.ok(!f.turn(apply)?.steps);assert.equal(f.calls.length,1);
 }
});
test('an unverified adapter response and an active grid never authorize restoration',async()=>{
 const f=route();f.ignore=true;
 assert.equal((await f.run(f.start())).ok,false);
 assert.doesNotMatch(f.turn(back).text,/confirm weekday return/i);
 const g=route();g.panel.layout=2;g.turn(ask);
 assert.doesNotMatch(g.turn(open).text,/confirm weekday switch/i);
 assert.ok(!g.turn(confirm)?.steps);
});
test('private readback never arms a return, and repeated previews keep the first deadline',async()=>{
 const f=route();await f.run(f.start());
 const info=f.turn('which chart was i on before the weekday switch');
 assert.ok(info.private);assert.match(info.text,/NAS100 1h/);
 assert.ok(!f.turn(apply).steps);
 f.turn(back);f.time+=26000;assert.match(f.turn(back).text,/4 seconds/);
 f.time+=4000;assert.ok(!f.turn(apply).steps);
});
test('return window ends two minutes from success even with a late confirmation',async()=>{
 const f=route();await f.run(f.start());f.time+=118000;
 assert.match(f.turn(back).text,/2 seconds/);
 const steps=f.turn(apply).steps;assert.ok(steps);
 f.time+=2000;assert.equal((await f.run(steps)).ok,false);
 assert.equal(f.calls.length,1);
});
test('learning and screen changes after confirmation also stop the return',async()=>{
 for(const change of [f=>f.turn('pause learning'),f=>f.turn('pause weekday chart suggestions'),f=>f.panel.frame='15m',f=>f.panel.layout=2]){
  const f=route();await f.run(f.start());f.turn(back);const steps=f.turn(apply).steps;
  change(f);assert.equal((await f.run(steps)).ok,false);
  assert.equal(f.calls.length,1);
 }
});

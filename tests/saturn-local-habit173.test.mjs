import test from 'node:test';
import assert from 'node:assert/strict';
import tasks from '../assets/pet-tasks.js';

const survey='Survey and preview my study reference on silver 30m and oil 1h with up to 1 addition';
const home='Open gold one hour';
async function fixture(){
 let now=1000;
 const sets={xau:['EMA 10','SMA 20'],xag:['EMA 20','SMA 40','RSI 14'],wtico:['EMA 10','SMA 20']};
 const state={ready:true,market:'xau',frame:'1h',indicators:sets.xau};
 const env={now:()=>now,load:()=>({}),onDesk:()=>true,alerts:()=>[],snap:()=>1,chartState:()=>state,
  chart:(market,frame)=>{Object.assign(state,{market,frame,indicators:sets[market]});return 'Opened.';},
  desk:s=>{for(const x of s.list)state.indicators.push(x.t+' '+x.n);return 'OK';}};
 const plan=q=>tasks.planContext(q,env)||tasks.plan(q);
 const ask=q=>tasks.run(plan(q),env);
 const train=async()=>{
  for(const q of [survey,'approve route',survey,'approve route',home]){
   const r=await ask(q);assert.ok(r.ok,q+' '+r.text);
  }
 };
 await ask('learn my route habits');await ask('remember this chart as my study reference');
 return {env,sets,state,plan,ask,train,time:n=>now=n};
}
test('explain a route habit, preview excluding its evidence, then exclude and restore',async()=>{
 const p=await fixture();await p.train();
 const answer=await p.ask('show my route habit history');
 assert.match(answer.text,/appears 2 times.*0 added, 4 kept.*counted/s);
 assert.doesNotMatch(tasks.dueSpeechLead(answer,answer.text),/counted/);
 const old=p.plan('ignore the previous route example');
 assert.match((await p.ask('what if I ignore the latest route example?')).text,/No repeated.*Nothing changed/);
 assert.match((await p.ask('review my route habits')).text,/Seen 2 times/);
 await p.ask('exclude route example 1');
 assert.equal((await tasks.run(old,p.env)).ok,false);
 assert.equal((await p.ask('preview my usual route')).ok,false);
 await p.ask('restore the latest route example');
 assert.match((await p.ask('review my route habits')).text,/Seen 2 times/);
});
test('silence hints on a single chart without losing explicit access or changing expiry',async()=>{
 const p=await fixture();await p.train();
 await p.ask('mute route hints here');
 assert.match((await p.ask('show route habit evidence')).text,/hints paused/);
 assert.equal((await p.ask('review my route habits')).ok,true);
 const old=p.plan('resume route suggestions here');
 p.state.frame='4h';
 assert.equal((await tasks.run(old,p.env)).ok,false);
 assert.match((await p.ask('show route habit evidence')).text,/hints enabled/);
 p.state.frame='1h';p.time(1801000);
 assert.match((await p.ask('show route habit evidence')).text,/No repeated/);
});
test('suggested budget adjustments do not train the route habit',async()=>{
 const p=await fixture();p.sets.xag.length=0;
 await p.ask('learn from route failures');
 await p.ask(survey);await p.ask('cancel study route');await p.ask(survey);
 for(const q of ['preview adjustment','approve route',home])assert.ok((await p.ask(q)).ok,q);
 assert.doesNotMatch((await p.ask('show route habit evidence')).text,/counted|added, /);
});

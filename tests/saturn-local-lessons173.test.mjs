import test from 'node:test';
import assert from 'node:assert/strict';
import tasks from '../assets/pet-tasks.js';
const save='Remember this chart as my study reference';
const auto='Survey and preview my study reference on silver 30m and oil 1h with up to 1 addition';
const narrow='carry my study reference to oil 4h';
async function fixture(period=10){
 let now=1000;
 const visits=[],sets={xau:['EMA '+period,'SMA 20'],xag:[],wtico:['EMA 10','SMA 20']};
 const state={ready:true,market:'xau',frame:'1h',indicators:sets.xau};
 const env={now:()=>now,load:()=>({}),alerts:()=>[],onDesk:()=>true,chartState:()=>state,
  chart:(market,frame)=>{visits.push(market);Object.assign(state,{market,frame,indicators:sets[market]});return 'Opened.';},
  desk:()=>assert.fail('Unexpected indicator change')};
 const plan=q=>tasks.planContext(q,env)||tasks.plan(q);
 const ask=q=>tasks.run(plan(q),env);
 await ask('learn from route failures');await ask(save);
 return {ask,plan,visits,state,env,time:n=>now=n};
}
test('inspect historical costs, try an exclusion and retain the original offer until a real correction',async()=>{
 const p=await fixture();
 await p.ask(auto);await p.ask('cancel study route');await p.ask(auto);
 const visits=p.visits.length;
 const report=await p.ask('show route failure history');
 assert.match(report.text,/fell short 2 times.*EMA 10.*allowed 1, needed 2.*counted/s);
 assert.match((await p.ask('would 2 additions have been enough for this route?')).text,/cover 2 of 2/);
 const stale=p.plan('restore route observation 1');
 assert.match((await p.ask('what if I ignore route observation 1?')).text,/No repeated.*Nothing changed/);
 assert.match((await p.ask('review route lessons')).text,/fell short 2 times/);
 await p.ask('exclude latest budget route failure');
 assert.equal((await tasks.run(stale,p.env)).ok,false);
 assert.match((await p.ask('review route lessons')).text,/No repeated/);
 assert.equal((await p.ask('preview adjustment')).ok,false);
 await p.ask('restore route observation 1');
 assert.match((await p.ask('review route lessons')).text,/fell short 2 times/);
 assert.equal(p.visits.length,visits);
});
test('do not transfer a warning to a different moving average on the same market',async()=>{
 const p=await fixture(21);
 await p.ask(narrow);await p.ask(narrow);
 assert.match((await p.ask('would 5 percent tolerance be enough for this route?')).text,/cover 2 of 2/);
 p.state.indicators[0]='EMA 23';await p.ask(save);
 assert.doesNotMatch((await p.ask(narrow)).text,/too narrow 3 times|preview adjustment/);
 assert.match((await p.ask('show route lesson evidence')).text,/EMA 23/);
 assert.equal(p.visits.length,0);
});
test('drop a recommendation as soon as its first supporting failure expires',async()=>{
 const p=await fixture(21);
 await p.ask(narrow);p.time(1800000);
 assert.match((await p.ask(narrow)).text,/preview adjustment/);
 const old=p.plan('ignore route observation 1');
 p.time(1801000);
 assert.equal((await tasks.run(old,p.env)).ok,false);
 assert.equal((await p.ask('preview adjustment')).ok,false);
 assert.equal(p.visits.length,0);
});

import test from 'node:test';
import assert from 'node:assert/strict';
import M from '../assets/saturn-mtf.js';

async function fixture({neutral=false,mismatch=false}={}){
 const boundary=1800000000,steps={'1d':86400,'4h':14400,'1h':3600,'15m':900};
 let panel=1,reads=0,computations=0;
 const bars=f=>{
  reads++;
  return Array.from({length:100},(_,i)=>({time:boundary-(100-i)*steps[f],open:101,high:104,low:97,
   close:mismatch&&f==='1h'&&i===95?103:102}));
 };
 const env={now:()=>boundary*1000,chartState:()=>({activeChart:panel,ready:true}),
  drawingChart:()=>({market:()=>'xau',interval:()=>'1h',bars:()=>bars('1h'),fmt:String}),
  candles:(_,f)=>bars(f),engine:b=>{
   computations++;
   const step=b[1].time-b[0].time,age=(boundary-b.at(-1).time-step)/14400;
   if(neutral&&step===3600&&age===2)return {last:null};
   const up=step!==3600||![2,3,7].includes(age);
   return {last:{breakIdx:b.length-1,level:up?100:103},trend:up?1:-1,
    prot:{p:up?95:106,i:30},ext:{p:up?104:97,i:55}};
  }};
 const ask=q=>M.turn(q,env).run();
 assert.equal((await ask('analyse gold')).ok,true);
 reads=0;computations=0;
 return {ask,env,reads:()=>reads,count:()=>computations,move:()=>panel++};
}
const summary='show alignment history for H4 and H1';
test('inspect a shared change and keep the event type through conversational navigation',async()=>{
 const p=await fixture();
 await p.ask(summary);
 const n=p.count();
 assert.match((await p.ask('list alignment events')).text,/Direction change 1 .*realignment.*Direction change 2 .*split onset/s);
 assert.match((await p.ask('direction change two')).text,/H1 up → down/);
 assert.match((await p.ask('what failed there')).text,/H4 • up → up.*H1 • up → down.*100 → 103/s);
 assert.match((await p.ask('what changed on H1 there')).text,/H1 • up → down/);
 assert.match((await p.ask('which one moved first')).text,/earliest first.*H1/s);
 assert.match((await p.ask('show me the next one')).text,/H1 down → up/);
 assert.equal((await p.ask('next one')).ok,false);
 assert.match((await p.ask('previous one')).text,/H1 up → down/);
 assert.equal(p.reads(),0);
 assert.equal(p.count(),n);
});
test('track confirmed return without silently traversing missing evidence',async()=>{
 const p=await fixture();
 await p.ask(summary);
 await p.ask('last split onset');
 assert.match((await p.ask('did that hold')).text,/H1 held down for 1 further shared closes.*back up/s);
 assert.match((await p.ask('did the original directions return')).text,/first returned/);
 assert.equal((await p.ask('inspect daily there')).ok,false);
 const u=await fixture({neutral:true});
 await u.ask(summary);await u.ask('last split onset');
 assert.match((await u.ask('did it stick')).text,/Stopped at .*unknown/);
 assert.match((await u.ask('did the original directions return')).text,/No confirmed return/);
});
test('keep the selected event through a failed search and reject stale panels',async()=>{
 const p=await fixture();
 await p.ask(summary);
 await p.ask('realignment two');
 assert.equal((await p.ask('alignment reversal one')).ok,false);
 assert.match((await p.ask('next one')).text,/H1 down → up/);
 const queued=M.turn('show the switch order',p.env);
 p.move();assert.match((await queued.run()).text,/chart changed/);
});

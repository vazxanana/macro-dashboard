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
test('shared alignment runs and transitions reuse historical prefixes',async()=>{
 const p=await fixture();
 assert.match((await p.ask(summary)).text,/8 aligned.*3 split.*2 confirmed realignments/s);
 const n=p.count();
 assert.match((await p.ask('last realignment')).text,/H1 down → up.*2 consecutive shared closes/s);
 assert.match((await p.ask('last split')).text,/split • 2 consecutive shared closes.*Ended at .*H1 down → up/s);
 assert.match((await p.ask('same shared close')).text,/Shared close 3 of 11/);
 assert.match((await p.ask('longest alignment')).text,/2 tied runs/);
 assert.equal(p.reads(),0);assert.equal(p.count(),n);
});
test('unknown evidence or a price mismatch interrupts a streak',async()=>{
 for(const opt of [{neutral:true},{mismatch:true}]){
  const p=await fixture(opt);
  assert.match((await p.ask(summary)).text,opt.neutral?/1 unknown/:/1 price mismatch/);
  assert.match((await p.ask('current alignment')).text,/Start unconfirmed/);
  assert.match((await p.ask('when did they last realign')).text,/Selected/);
 }
});
test('failed navigation retains focus and superseded reviews stop',async()=>{
 const p=await fixture();
 await p.ask('when did H4 and H1 last agree');
 assert.equal((await p.ask('next split')).ok,false);
 assert.match((await p.ask('same shared close')).text,/Shared close 1 of/);
 const queued=M.turn('longest split',p.env);
 p.move();assert.match((await queued.run()).text,/chart changed/);
});

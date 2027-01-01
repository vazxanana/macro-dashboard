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
test('review alignment runs and compare older end with newer start, regardless of argument order',async()=>{
 const p=await fixture();
 await p.ask(summary);
 const n=p.count();
 assert.match((await p.ask('list alignment runs')).text,/Run 1 • up.*Run 2 • split.*Run 5 • up/s);
 const pair=await p.ask('compare runs two and one');
 assert.match(pair.text,/Held direction throughout • H4 up, H1 down.*Equal observed length.*Older end to newer start • H1 down → up/s);
 assert.match((await p.ask('focus on the second run')).text,/Run 1 • up/);
 assert.match((await p.ask('which run was steadier')).text,/Same share/);
 assert.equal(p.count(),n);assert.equal(p.reads(),0);
});
test('show direction changes across a recurrence and preserve selection on invalid comparison',async()=>{
 const p=await fixture();
 await p.ask(summary);
 const r=await p.ask('compare this run with the previous similar run');
 assert.match(r.text,/Run 3 • up.*Run 3 lasted 1 more.*2 intervening.*same directions at both boundaries.*First switch.*H1 up → down/s);
 assert.equal((await p.ask('compare runs 1 and 1')).ok,false);
 assert.match((await p.ask('why did this run persist')).text,/Run 1 • up/);
 assert.match((await p.ask('compare the runs again')).text,/Run 3 • up/);
});
test('missing closes interrupt the explanation and one observation does not establish stability',async()=>{
 const p=await fixture({neutral:true});
 await p.ask(summary);
 const r=await p.ask('compare runs 1 and 2');
 assert.match(r.text,/One observation cannot establish persistence.*Need two observations.*1 unconfirmed.*Cannot trace/s);
 const queued=M.turn('compare the runs again',p.env);
 p.move();assert.match((await queued.run()).text,/chart changed/);
});

import test from 'node:test';
import assert from 'node:assert/strict';
import P from '../assets/saturn-planner.js';

function gate(){
 let resolve,reject;
 const ready=new Promise((ok,no)=>{resolve=ok;reject=no;});
 return {resolve,reject,ready};
}
async function fixture(periods=[10,20,30],frame='1h'){
 const now=1800000000000,chart={activeChart:1,market:'xau',frame:'1h',layout:2,ready:true};
 const bars=Array.from({length:110},(_,i)=>({time:now/1000-(120-i)*14400,open:99,high:101,low:98,close:100}));
 const log=[],started=gate(),finish=gate();
 const env={now:()=>now,chartState:()=>chart,drawingChart:()=>({market:()=>chart.market,interval:()=>chart.frame,bars:()=>bars}),
  deskCan:()=>false,candles:async()=>bars,desk:async a=>{
   log.push([a.do,a.list[0].n]);
   if(log.length===1){started.resolve();return finish.ready;}
   return 'added';
  }};
 const spec={items:periods.map(n=>({kind:'ma',type:'ema',n,frame}))};
 assert.equal((await P.propose(env,spec)).ok,true);
 return {ask:q=>P.turn(q,env).run(),stop:()=>P.interrupt(env),log,started:started.ready,finish,chart,env,bars};
}
test('interrupting approval retires secondary reads and requires fresh approval',async()=>{
 const f=await fixture([10,20],'4h'),wait=gate();
 assert.equal(f.stop(),false);
 f.env.candles=()=>wait.ready;
 const pending=f.ask('approve');
 assert.equal(f.stop(),true);
 assert.match((await pending).text,/Stopped before applying/);
 wait.resolve(f.bars);
 assert.equal(f.stop(),false);
 assert.deepEqual(f.log,[]);
 assert.match(P.pendingTarget(f.env),/approval/);
});
test('interrupt waits for confirmation and keeps the next continuation bounded',async()=>{
 const f=await fixture(),pending=f.ask('approve');
 await f.started;
 assert.equal(f.stop(),true);
 assert.equal(f.stop(),true);
 f.finish.resolve('added');
 assert.match((await pending).text,/Paused before action 2.*EMA 20/);
 assert.equal(f.stop(),false);
 assert.deepEqual(f.log,[['ind',10]]);
 await f.ask('continue');
 assert.deepEqual(f.log,[['ind',10],['ind',20]]);
 await f.ask('continue all');
 assert.deepEqual(f.log,[['ind',10],['ind',20],['ind',30]]);
});
for(const owned of [true,false])test('undo after stop respects indicator ownership '+owned,async()=>{
 const f=await fixture(),pending=f.ask('approve');
 await f.started;f.stop();
 f.finish.resolve(owned?'added':'already on');
 await pending;
 assert.equal((await f.ask('undo')).ok,true);
 assert.deepEqual(f.log,owned?[['ind',10],['unind',10]]:[['ind',10]]);
});
test('a final action that settles after stop remains completed and reversible',async()=>{
 const f=await fixture([10]),pending=f.ask('approve');
 await f.started;f.stop();f.finish.resolve('added');
 assert.match((await pending).text,/no actions left/);
 assert.equal(f.stop(),false);
 await f.ask('undo');
 assert.deepEqual(f.log,[['ind',10],['unind',10]]);
});
test('failure after stop is not promoted to success or retried automatically',async()=>{
 const f=await fixture(),pending=f.ask('approve');
 await f.started;f.stop();f.finish.reject(Error('busy'));
 assert.equal((await pending).ok,false);
 assert.deepEqual(f.log,[['ind',10]]);
 await f.ask('retry');
 assert.deepEqual(f.log,[['ind',10],['ind',10]]);
});
for(const leave of ['release','drop'])test(leave+' during an action prevents an implicit resume in the next conversation',async()=>{
 const f=await fixture(),pending=f.ask('approve');
 await f.started;P[leave](f.env);f.finish.resolve('added');
 await pending;
 assert.equal((await f.ask('continue')).ok,false);
 assert.deepEqual(f.log,[['ind',10]]);
});

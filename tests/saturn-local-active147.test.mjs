import test from 'node:test';
import assert from 'node:assert/strict';
import proactive from '../assets/saturn-proactive.js';

async function rig(){
 const disk=new Map([['ms-acct','{"u":"alice"}']]);
 const p={now:Date.UTC(2026,4,5,12),reads:0,writes:0,same:true};
 p.quote={close:100,time:p.now/1000-60};
 p.alerts=[110,90,120].map((price,i)=>({u:'alice',k:'xau',id:'secret-'+i,p:price,d:price<100?'b':'a',active:true,muted:false}));
 const c=proactive.create({u:'alice',desk:{key:k=>k,name:()=> 'Gold'},now:()=>p.now,
  world:{alerts:()=>[],lines:()=>[],events:()=>[],journal:()=>[],accountAlerts:()=>({u:'alice',alerts:p.alerts}),
   candles(k,tf){p.reads++;return tf==='1m'?(p.feed||[p.quote]):Array(10).fill({high:130,low:70});}},
  store:()=>({getItem:k=>disk.get(k)??null,setItem:(k,v)=>{p.writes++;disk.set(k,v);}})});
 await c.suggest({market:'xau',sameChart:()=>p.same});
 p.ask=q=>c.heard(q);
 return p;
}

test('explicit rechecks preserve original numbering and isolate cutoff movements',async()=>{
 const p=await rig(),writes=p.writes;
 assert.match(p.ask('show all nearby alerts').text,/1\. 110/);
 p.quote.close=108;
 assert.match(p.ask('recheck nearby alerts').text,/100 at .*108 at .*Same minute candle.*gap 10 → 2/);
 assert.match(p.ask('which alerts entered the cutoff?').text,/1 target.*120 — gap 20 → 12/);
 assert.match(p.ask('which levels left the cutoff?').text,/90 — gap 10 → 18/);
 assert.match(p.ask('what changed for alert one?').text,/110 — gap 10 → 2/);
 assert.match(p.ask('inspect alert one').text,/original quote of 100/);
 assert.equal(p.reads,3);
 assert.equal(p.writes,writes);
});

test('rechecks share a pending quote and never imply execution',async()=>{
 const p=await rig();
 let resolve;
 p.feed=new Promise(r=>resolve=r);
 const reply=p.ask('refresh alert gaps');
 assert.equal(p.ask('refresh alert gaps').pending,reply.pending);
 assert.match(p.ask('show the alert update').text,/still loading/);
 resolve([{close:112,time:p.now/1000}]);
 assert.match((await reply.pending).text,/opposite side.*percentage.*120.*do not confirm/);
 assert.match(p.ask('which alerts changed sides?').text,/110 — gap 10 → 2/);
 assert.equal(p.reads,3);
});

test('a delayed response is suppressed after a chart, ownership or conversation change',async()=>{
 for(const change of [p=>p.same=false,p=>p.alerts[0].muted=true,p=>p.ask('unrelated request'),p=>p.now+=600000]){
  const p=await rig();
  let resolve;
  p.feed=new Promise(r=>resolve=r);
  const {pending}=p.ask('update alert distances');
  change(p);
  resolve([{close:105,time:p.now/1000}]);
  assert.equal(await pending,null);
 }
});

test('older and future quotes never replace valid readings',async()=>{
 const p=await rig();
 p.quote={time:p.now/1000,close:105};
 assert.match(p.ask('refresh nearby levels').text,/gap 10 → 5/);
 for(const offset of [-10,1]){
  p.quote.time=p.now/1000+offset;
  assert.match(p.ask('refresh nearby levels').text,/couldn’t verify/);
  assert.match(p.ask('show the alert update').text,/fresh comparison/);
 }
 assert.doesNotMatch(p.ask('show all nearby alerts').text,/secret/);
});

test('chat awaits one recheck reply and drops retired or stopped requests',async()=>{
 const {readFileSync}=await import('node:fs');
 const {runInNewContext}=await import('node:vm');
 const host=readFileSync(new URL('../assets/global-companion.js',import.meta.url),'utf8');
 const start=host.indexOf('const unasked=',host.indexOf('async function ask(q,voiceCheck'));
 const end=host.indexOf('// "Go back" inside',start);
 assert.ok(start>0&&end>start);
 for(const outcome of ['quote','retired','stopped','interrupted']){
   const lines=[],busy=[];
   let finish,stop,retired=false;
   const pending=new Promise(resolve=>{finish=resolve;});
   const context={q:'recheck nearby alerts',input:{},status:{},identityReady:true,disposed:false,
     message:(role,text)=>lines.push([role,text]),working:v=>busy.push(v),clearRecovery:()=>{},
     stale:()=>outcome==='interrupted',stoppable:(run,cancel)=>{stop=cancel;return run();},
     proactive:{heard:()=>({text:'Checking',pending}),leaveTopic:()=>{retired=true;}}};
   const result=runInNewContext('(async()=>{'+host.slice(start,end)+'})()',context);
   assert.deepEqual(lines,[['user',context.q]]);
   if(outcome==='stopped')stop();
   finish(outcome==='retired'?null:{text:'Updated gaps'});
   await result;
   assert.deepEqual(busy,[true,false]);
   assert.equal(retired,outcome==='stopped');
   assert.deepEqual(lines.slice(1),outcome==='quote'?[['assistant','Updated gaps']]:[]);
 }
});

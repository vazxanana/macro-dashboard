import test from 'node:test';
import assert from 'node:assert/strict';
import P from '../assets/saturn-proactive.js';

const d=Date.UTC(2026,4,4)/864e5;
const goal={kind:'goal',id:1,text:'stop rushing confidential phrase',days:[d-1,d-2],kept:[],at:d-20};
const plan={kind:'goal',id:2,text:'follow my plan',days:[],kept:[],at:d-20};
const coach='aureum.saturn.coach.v1:alice',settings='aureum.saturn.proactive.v1:alice';
function fixture(items=[goal,plan],focus=0){
 let now=new Date(2026,4,4,10).getTime(),reads=0;
 const disk=new Map([['ms-acct','{"u":"alice"}'],[coach,JSON.stringify({items,focus})]]);
 const env={u:'alice',now:()=>now,desk:{key:k=>k,name:k=>k},
  world:{alerts:()=>[],lines:()=>[],events:()=>[],journal:()=>Array.from({length:5},(_,i)=>({
   symbol:'xau',closedAt:new Date(now-60000*(i+1)).toISOString(),plan:i===4?'yes':'no',mood:i===4?'calm':'rushed'
  }))},store:()=>({getItem(k){if(k===coach)reads++;return disk.get(k)??null;},setItem:(k,v)=>disk.set(k,v)})};
 const p=P.create(env);
 return {disk,reads:()=>reads,advance:ms=>now+=ms,send:ctx=>p.suggest({market:'xau',...ctx}),ask:q=>p.heard(q)?.text||''};
}
test('a missed goal can resolve a tie using distinct unconflicted recent reports',async()=>{
 const f=fixture([{...goal,days:[d-1,d-1,d-2,d-3,d-8],kept:[d-3,d-5]},plan]);
 assert.match(await f.send(),/marked “rushed”/);
 assert.match(f.ask('why this pattern first?'),/missing a matching goal/);
 const before=[...f.disk];
 assert.match(f.ask('which reports did you use?'),/2 of 3.*Conflicting days excluded • 1.*Missing days are unknown/);
 assert.match(f.ask('show order without coaching'),/plan not followed.*then.*rushed.*Coaching changed/);
 assert.match(f.ask('how can I practice this?'),/first moment you felt rushed/);
 assert.deepEqual([...f.disk],before);
 assert.doesNotMatch(f.disk.get(settings),/confidential|missed goal/);
 assert.equal(await f.send(),'');
});
test('improvement, conflict, duplicates and habits never manufacture recurrence',async()=>{
 for(const patch of [{days:[d-3,d-4],kept:[d-1,d-2]},{days:[d-1,d-1]},{kept:[d-1]},
   {kind:'habit'},{at:d-1},{days:[d-1,d-9]}]){
  const f=fixture([{...goal,...patch},plan]);
  assert.match(await f.send(),/marked “plan not followed”/);
  assert.match(f.ask('show coaching evidence'),/No coaching topic decided/);
 }
});
test('preview, pause and resume preserve focus scope and never read coaching when paused',async()=>{
 const f=fixture([goal,plan],1);
 assert.match(f.ask('preview only my focus for journal suggestions'),/Preview only/);
 assert.equal(f.disk.has(settings),false);
 f.ask('use only my focus for journal suggestions');
 assert.match(f.ask('pause journal coaching links?'),/Nothing changed/);
 assert.match(f.ask('pause journal coaching links'),/paused/);
 assert.match(f.ask('show journal coaching links'),/underlying preference.*coaching focus/);
 assert.match(f.ask('resume journal coaching links'),/only your chosen coaching focus/);
 f.ask('disable journal personalization');
 assert.match(await f.send(),/marked “plan not followed”/);
 assert.equal(f.reads(),0);
});
test('temporary pauses expire without overwriting the repeated-only preference',async()=>{
 const f=fixture();
 f.ask('use only repeated reports for journal suggestions');
 assert.match(f.ask('pause journal coaching links for 31 days'),/Nothing changed/);
 f.ask('pause journal coaching links for one day');
 assert.match(f.ask('show journal coaching links'),/paused until/);
 f.advance(864e5);
 assert.match(f.ask('show journal coaching links'),/only repeated goal misses/);
 assert.match(await f.send(),/marked “rushed”/);
});
test('restricting links does not change the coach or create an extra remark',async()=>{
 const f=fixture();
 const saved=f.disk.get(coach);
 f.ask('use only my focus for journal suggestions');
 assert.match(await f.send(),/marked “plan not followed”/);
 f.ask('use saved topics for journal suggestions');
 assert.equal(await f.send(),'');
 assert.equal(f.disk.get(coach),saved);
});
test('withdraw changed counts before delivery and before followup',async()=>{
 for(const before of [true,false]){
  const f=fixture();
  const change=()=>{f.disk.set(coach,JSON.stringify({items:[{...goal,days:[d-1,d-2,d-3]},plan]}));return true;};
  if(before)assert.equal(await f.send({free:change}),'');
  else{await f.send();change();assert.doesNotMatch(f.ask('which reports did you use?'),/2 of 2/);}
 }
});

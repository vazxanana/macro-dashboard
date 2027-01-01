import test from 'node:test';
import assert from 'node:assert/strict';
import P from '../assets/saturn-proactive.js';

const day=Date.UTC(2026,4,4)/864e5;
const now=new Date(2026,4,4,10).getTime();
const goal={id:1,kind:'goal',at:day-12,text:'avoid rushing private words',days:[],kept:[]};
const plan={...goal,id:2,text:'follow my plan'};
const key='aureum.saturn.coach.v1:alice';
function fixture(coach,marks={}){
 const disk=new Map([['ms-acct','{"u":"alice"}'],[key,JSON.stringify(coach)]]);
 const api=P.create({u:'alice',now:()=>now,desk:{key:k=>k,name:k=>k},
  store:()=>({getItem:k=>disk.get(k)??null,setItem:(k,v)=>disk.set(k,v)}),
  world:{alerts:()=>[],lines:()=>[],events:()=>[],journal:()=>Array.from({length:5},(_,i)=>({
   id:i+1,symbol:'xau',closedAt:new Date(now-(i+1)*60000).toISOString(),plan:marks.plans?marks.plans[i]:'no',
   mood:marks.changed&&i<2||marks.weak&&i>=2?'calm':'rushed'
  }))}});
 return {disk,send:(ctx={})=>api.suggest({market:'xau',...ctx}),ask:q=>api.heard(q)?.text||''};
}
test('explicit coaching focus breaks a journal tie without repeating or copying private text',async()=>{
 const f=fixture({items:[plan,goal],focus:1});
 const text=await f.send();
 assert.match(text,/marked “rushed”/);
 assert.doesNotMatch(text+f.disk.get('aureum.saturn.proactive.v1:alice'),/private words/);
 assert.match(f.ask('why this pattern first?'),/chosen coaching focus/);
 assert.match(f.ask('review the other pattern'),/plan not followed/);
 assert.equal(await f.send(),'');
});
test('same-market habit and distinct unconflicted mistake days have priority',async()=>{
 const habit=fixture({items:[plan,{...goal,kind:'habit',text:'avoid rushing on gold'}]});
 assert.match(await habit.send(),/marked “rushed”/);
 assert.match(habit.ask('why this pattern first?'),/for this market/);
 for(const [days,kept,repeat] of [[[1,2],[],true],[[1,1],[],false],[[1,2],[2],false],[[1,8],[],false]]){
  const f=fixture({items:[plan,{...goal,kind:'mistake',days:days.map(i=>day-i),kept:kept.map(i=>day-i)}]});
  assert.match(await f.send(),repeat?/marked “rushed”/:/marked “plan not followed”/);
  if(repeat)assert.match(f.ask('why this pattern first?'),/two separate days/);
 }
});
test('no extra reminders, inferred marks or stale explanations',async()=>{
 for(const options of [{paused:true},{quiet:true},{told:day-1,every:3},{items:[]},
   ...[{muted:true},{days:[day]},{kept:[day]},{text:'rushing on NAS100'},{text:'revenge and rushing'}].map(p=>({items:[{...goal,...p}]}))]){
  const f=fixture({items:[goal],...options});
  assert.match(await f.send(),/marked “plan not followed”/);
 }
 for(const marks of [{changed:true},{weak:true}]){
  const f=fixture({items:[goal],focus:1},marks);
  assert.match(await f.send(),/marked “plan not followed”/);
 }
 const f=fixture({items:[goal]});
 assert.equal(await f.send({coachDay:day}),'');
 assert.match(await f.send(),/marked “rushed”/);
 f.disk.delete(key);
 assert.doesNotMatch(f.ask('why this pattern first?'),/saved coaching topic/);
});
test('a focus removed before delivery cannot be used to personalise a remark',async()=>{
 const f=fixture({items:[goal],focus:1});
 assert.equal(await f.send({free:()=>f.disk.delete(key)}),'');
 assert.equal(f.disk.has('aureum.saturn.proactive.v1:alice'),false);
});
test('inspect alternative evidence without changing selection or saving another remark',async()=>{
 const f=fixture({items:[goal]});
 await f.send();
 const original=[...f.disk];
 assert.match(f.ask('what about the other pattern?'),/plan not followed.*selection is unchanged/);
 assert.match(f.ask('which entries matched the other pattern?'),/plan not followed.*Matching close times/);
 assert.match(f.ask('what evidence supports this pattern?'),/rushed.*Matching close times/);
 assert.match(f.ask('compare both patterns'),/counts are tied.*matched on 5 of 5/);
 assert.match(f.ask('review the other pattern'),/plan not followed/);
 assert.match(f.ask('tell me about the other pattern'),/rushed/);
 assert.deepEqual([...f.disk],original);
 assert.equal(await f.send(),'');
});
test('only known pairs contribute and the breakdown preserves review numbering',async()=>{
 const f=fixture({items:[]},{plans:['no','no',null,'yes','no']});
 await f.send();
 assert.match(f.ask('which pattern is more common?'),/“rushed” appears more often.*matched on 3 of 4.*left out 1/);
 assert.match(f.ask('which entries matched both?'),/Both — 1, 2, 5.*Only “rushed” — 4.*Unknown — 3/s);
 f.ask('show the marks');
 f.ask('exclude entry 1');
 assert.match(f.ask('compare both patterns'),/Restore the original marks/);
});
test('a single eligible pattern never creates an alternative',async()=>{
 const f=fixture({items:[]},{weak:true});
 await f.send();
 assert.match(f.ask('compare this with the other pattern'),/Only one eligible pattern/);
 assert.match(f.ask('what evidence supports the current pattern?'),/plan not followed/);
});

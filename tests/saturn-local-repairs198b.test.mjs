import test from 'node:test';
import assert from 'node:assert/strict';
import tasks from '../assets/pet-tasks.js';

async function interrupted(){
 let now=new Date(2026,11,26,12).getTime(),blocked=true;
 const state=[];
 const env={now:()=>now,load:()=>({}),alerts:()=>[],onDesk:()=>true,snap:()=>JSON.stringify(state),
  chart:(market,frame)=>{if(blocked)throw Error('not ready');return env.desk({do:'chart',market,frame});},
  undesk:s=>state.splice(0,state.length,...JSON.parse(s)),desk:s=>{state.push(s);return 'OK';}};
 const plan=q=>tasks.planContext(q,env)||tasks.plan(q),ask=q=>tasks.run(plan(q),env);
 const ok=async q=>{const r=await ask(q);assert.ok(r.ok,q+' • '+r.text);return r.text;};
 const initial=await tasks.run([{do:'chart',market:'xau',frame:'1h'},{do:'ind',list:[{t:'ema',n:20}]},
  {do:'ind',list:[{t:'rsi',n:14}]},{do:'level',price:100,market:null}],env);
 assert.match(initial.text,/unfinished chart action/);
 blocked=false;
 return {env,state,plan,ask,ok,advance:n=>now+=n};
}
const preview='preview chart recovery path to step 3';
const narrow='use chart recovery path to step 3';
const report='show chart recovery report';
test('compare alternatives and merge only their original prerequisites',async()=>{
 const p=await interrupted();
 assert.match(await p.ok('compare chart recovery paths to steps two and three'),/Both paths • 1.*Only for 2 • 2.*Only for 3 • 3.*Combined order • 1, 2, 3/s);
 assert.match(await p.ok('preview chart recovery path to steps 3 and 2'),/1, 2, 3.*needed by 3, 2.*Would set aside • 4/s);
 assert.match(await p.ok(preview),/1, 3.*Would set aside • 2, 4.*lock earlier omissions 2/s);
 assert.match(await p.ok(narrow+'?'),/Proposed repair only/);
 assert.match(await p.ok(report),/4 pending, 0 excluded/);
 assert.deepEqual(p.state,[]);
});
test('narrow the draft, undo and redo without running or discarding pending work',async()=>{
 const p=await interrupted();
 assert.match(await p.ok(narrow),/Remaining order • 1, 3.*Still excluded • 2, 4/s);
 assert.match(await p.ok(report),/2 pending, 2 excluded/);
 assert.match(await p.ok('undo chart recovery repair'),/Remaining order • 1, 2, 3, 4/);
 await p.ok('redo chart recovery repair');
 assert.match(await p.ok('preview revised chart recovery'),/Original chart steps in this preview • 1, 3/);
 assert.deepEqual(p.state,[]);
});
test('no implicit restoration, duplicate targets or embedded approvals',async()=>{
 const p=await interrupted();
 await p.ok('skip chart recovery step 1');
 assert.match(await p.ok(preview),/Excluded steps 1, 3 need explicit restoration/);
 for(const q of [narrow,'use chart recovery path to steps 2 and 2',narrow+' then apply chart setup','use chart recovery path to step 99']){
  assert.equal((await p.ask(q)).ok,false,q);
 }
 assert.match(await p.ok(report),/0 pending, 4 excluded/);
 assert.deepEqual(p.state,[]);
});
test('retain later exclusions and permanently lock earlier omissions after approval',async()=>{
 const p=await interrupted();
 await p.ok(narrow);await p.ok('preview revised chart recovery');
 await p.ok('apply next chart step');
 assert.match(await p.ok('apply next chart step'),/Step 4 remains excluded/);
 assert.deepEqual(p.state.map(x=>x.do),['chart','ind']);
 assert.equal((await p.ask('restore chart recovery step 2 with prerequisites')).ok,false);
 assert.match(await p.ok('restore chart recovery step 4 with prerequisites'),/Remaining order • 4/);
 assert.match(await p.ok(report),/2 completed, 1 pending, 1 excluded/);
 p.advance(120000);
 assert.equal((await p.ask('preview revised chart recovery')).ok,false);
 assert.equal(p.state.length,2);
});
test('queued paths respect the current draft and original deadline',async()=>{
 const p=await interrupted(),late=p.plan(narrow);
 await p.ok('correct chart recovery step 2 to EMA 50');
 assert.equal((await tasks.run(late,p.env)).ok,false);
 p.advance(119000);
 assert.match(await p.ok(preview),/1 second left/);
 p.advance(1000);
 assert.equal((await p.ask(narrow)).ok,false);
});

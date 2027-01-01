import test from 'node:test';
import assert from 'node:assert/strict';
import tasks from '../assets/pet-tasks.js';
function page(){
 let model={ind:[]};
 const env={load:()=>({}),alerts:()=>[],now:()=>1000,onDesk:()=>true,
  snap:()=>({s:JSON.stringify(model),lines:[]}),
  undesk:snap=>{model=JSON.parse(snap.s);},
  desk:s=>{assert.equal(s.do,'ind');for(const x of s.list)model.ind.push({t:x.t,p:{n:x.n??14},w:2});return 'Added';}};
 const ask=q=>tasks.run(tasks.planContext(q,env)||tasks.plan(q),env);
 return {ask,env,rows:()=>model.ind};
}

for(const q of [
 'Put R S I twenty-one and E M A two hundred on my chart',
 'Add the relative strength index with a length of 21 plus the two hundred period exponential moving average',
 'Can you apply a twenty-one period RSI and an EMA with a period of 200 to this chart?',
 'Saturn, please plot RSI twenty one and EMA two hundred'
]){
 test(q+' applies both live indicator entries',async()=>{
  const p=page(),result=await p.ask(q);
  assert.ok(result.ok,result.text);
  assert.deepEqual(p.rows().map(x=>[x.t,x.p.n]),[['ema',200],['rsi',21]]);
  assert.ok((await p.ask('undo')).ok);
  assert.deepEqual(p.rows(),[]);
 });
}
test('spoken shorthand edits a single indicator and undo restores its period',async()=>{
 const p=page();
 assert.ok((await p.ask('add RSI and a fifty period simple moving average')).ok);
 assert.ok((await p.ask('change R S I to twenty-one')).ok);
 assert.ok((await p.ask('set the length of the simple moving average to one hundred and five')).ok);
 assert.deepEqual(p.rows().map(x=>[x.t,x.p.n]),[['sma',105],['rsi',21]]);
 assert.ok((await p.ask('undo')).ok);
 assert.deepEqual(p.rows().map(x=>[x.t,x.p.n]),[['sma',50],['rsi',21]]);
});
test('stale or ambiguous speech edits cannot modify a different indicator',async()=>{
 const p=page();
 await p.ask('add RSI 14');
 const stale=tasks.planContext('change the relative strength index to twenty one',p.env);
 p.rows()[0].p.n=8;
 assert.equal((await tasks.run(stale,p.env)).ok,false);
 p.rows().push({t:'rsi',p:{n:7}});
 assert.equal((await p.ask('change R S I to twenty one')).ok,false);
 assert.deepEqual(p.rows().map(x=>x.p.n),[8,7]);
});
test('spoken period parsing only accepts a whole direct instruction',()=>{
 for(const q of ['set RSI to 21?', 'do not set RSI to twenty one','set RSI to 20 or 21','adjust EMA to 100 on gold','set RSI to 10 then sell','set RSI to 1.5'])
  assert.notEqual(tasks.plan(q)?.[0]?.do,'studyPeriod',q);
});

test('spoken EMA change stays with the pending setup and never modifies live studies',async()=>{
 const p=page();
 await p.ask('Set up gold 1h with EMA 20 and ATR 10 and EMA 50 and RSI');
 const edit=await p.ask('change E M A to thirty');
 assert.match(edit.text,/step 1 .*step 3/);
 assert.match((await p.ask('the second one')).text,/EMA 20, ATR 10, EMA 30/);
 assert.equal(p.rows().length,0);
});

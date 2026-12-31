import { test } from 'node:test';
import assert from 'node:assert/strict';
import T from '../assets/pet-tasks.js';

const scope=' for step 1 of goal 1';
function scenario(){
  const db=new Map(),store=()=>({getItem:k=>db.get(k),setItem:(k,v)=>db.set(k,v),removeItem:k=>db.delete(k)});
  let clock=new Date(2026,11,1,12).getTime();
  const at=(day,hour=12,min=0,sec=0)=>clock=new Date(2026,11,day,hour,min,sec).getTime();
  const brain=T.brain('member',store,store,()=>clock);
  const ask=q=>{const reply=brain.respond(q);assert.equal(reply?.private,true,q);return reply.text};
  const confirm=()=>ask('confirm blocker change'+scope);
  const change=(op,value='')=>{
    assert.match(ask(op+scope+value),/confirm blocker change/);
    assert.match(confirm(),/saved/);
  };
  for(const q of ['learn my habits','enable goal coaching','my goal is Read','add step for goal 1 Read chapter','confirm step change for goal 1'])brain.respond(q);
  change('enable blocker reflections');
  change('log blocker',' Too noisy');
  change('save recovery',' Move upstairs');
  change('rate recovery',' did not help');
  at(2);change('log blocker',' Too noisy');change('rate recovery',' did not help');
  const replace=()=>assert.match(ask('replace recovery'+scope+' with Close door'),/confirm blocker change/);
  const compare=()=>ask('compare recoveries'+scope);
  return {at,ask,change,replace,confirm,compare,snapshot:()=>JSON.stringify([...db])};
}

for(const command of ['replace recovery','correct previous recovery feedback','no, replace recovery'+scope+' with Books',
  'cancel replacement','cancel comparison','cancel previous recovery feedback']){
  test('an interrupted private edit cannot authorize an earlier replacement after '+command,()=>{
    const f=scenario(),before=f.snapshot();
    f.replace();f.ask(command);assert.match(f.confirm(),/No matching/);assert.equal(f.snapshot(),before);
  });
}
for(const other of ['clear recovery comparison'+scope,'replace recovery'+scope+' with Walk',
  'rate recovery'+scope+' helped','correct previous recovery feedback'+scope+' 2026-12-01 helped']){
  test('do not store a second command in a recovery action — '+other,()=>{
    const f=scenario(),before=f.snapshot();
    assert.match(f.ask('replace recovery'+scope+' with Close door then '+other),/one final description/);
    f.confirm();assert.equal(f.snapshot(),before);
  });
}
test('previous rating expires at the 30-day boundary without advertising an unavailable comparison',()=>{
  const f=scenario();f.replace();f.confirm();f.at(3);f.change('log blocker',' Too noisy');f.change('rate recovery',' helped');
  f.at(31);assert.match(f.ask('review recovery feedback'+scope),/compare recoveries/);
  f.at(32);const report=f.ask('review recovery feedback'+scope);
  assert.doesNotMatch(report,/compare recoveries|Move upstairs/);assert.match(report,/1 helped/);
  assert.match(f.compare(),/No retained/);
});
test('a replacement cannot cross midnight even during the two-minute approval window',()=>{
  const f=scenario();f.at(2,23,59,50);f.replace();f.at(3,0);assert.match(f.confirm(),/No matching/);
  assert.match(f.compare(),/No retained/);
});
test('undo restores a previous-method rating without changing the current method',()=>{
  const f=scenario();f.replace();f.confirm();f.at(3);f.change('log blocker',' Too noisy');f.change('rate recovery',' helped');
  const before=f.compare();
  f.change('correct previous recovery feedback',' 2026-12-01 helped');
  assert.match(f.compare(),/2026-12-01 — helped/);
  f.ask('undo step change for goal 1');assert.equal(f.compare(),before);
});

import {test} from 'node:test';
import assert from 'node:assert/strict';
import T from '../assets/pet-tasks.js';

const confirm='confirm focus observation for goal 1',show='show focus observations for goal 1';
function setup(){
  const db=new Map(),store=()=>({getItem:k=>db.get(k),setItem:(k,v)=>db.set(k,v),removeItem:k=>db.delete(k)});
  let time=new Date(2026,11,1,8).getTime();
  const tab=()=>T.brain('member',store,store,()=>time),a=tab();
  const at=(h,d=1)=>{time=new Date(2026,11,d,h).getTime()};
  const ask=q=>{const r=a.respond(q);assert.equal(r?.private,true,q);return r.text};
  for(const q of ['learn my habits','enable goal coaching','my goal is Read','enable focus window for goal 1'])a.respond(q);
  function record(h,d=1){
    at(h,d);assert.match(ask('focused now for goal 1'),/confirm focus observation/);
    assert.match(ask(confirm),/saved/);
  }
  return {a,tab,at,ask,record};
}
for(const interruption of ['forget my name','review device zone pronunciations']){
  test('an unrelated command closes an observation preview — '+interruption,()=>{
    const f=setup();f.ask('focused now for goal 1');f.a.respond(interruption);
    assert.match(f.ask(confirm),/No fresh/);assert.doesNotMatch(f.ask(show),/08:00/);
  });
  test('an unrelated command closes an erasure preview — '+interruption,()=>{
    const f=setup();f.record(9);f.ask('clear focus window for goal 1');f.a.respond(interruption);
    assert.match(f.ask('confirm focus clear for goal 1'),/No fresh/);assert.match(f.ask(show),/09:00/);
  });
}
test('a new observation after clock rollback preserves hidden observations on another day',()=>{
  const f=setup();f.record(16,2);f.record(9);
  assert.doesNotMatch(f.ask(show),/16:00/);
  f.at(17,2);assert.match(f.tab().respond(show).text,/09:00 • focused[\s\S]*16:00 • focused/);
});
test('a clock rollback cannot overwrite the same four-hour block',()=>{
  const f=setup();f.record(11);f.at(9);
  assert.match(f.ask('distracted now for goal 1'),/clock/);f.ask(confirm);
  f.at(12);assert.match(f.ask(show),/11:00 • focused/);assert.doesNotMatch(f.ask(show),/09:00/);
});
for(const op of ['correct','remove']){
  test(op+' affects only the requested timestamp while another observation is temporarily hidden',()=>{
    const f=setup();f.record(9);f.record(15);f.at(11);
    f.ask(op+' focus observation 2026-12-01 09:00 for goal 1'+(op==='correct'?' to distracted':''));
    assert.match(f.ask(confirm),/saved/);assert.doesNotMatch(f.ask(show),/15:00/);
    f.at(16);const report=f.ask(show);
    assert.match(report,/15:00 • focused/);
    if(op==='correct')assert.match(report,/09:00 • distracted/);
    else assert.doesNotMatch(report,/09:00/);
  });
}
test('cross-tab opt-out and re-enable retire the old focus confirmation',()=>{
  const f=setup(),b=f.tab();f.ask('focused now for goal 1');
  b.respond('disable focus window for goal 1');b.respond('enable focus window for goal 1');
  assert.match(f.ask(confirm),/No fresh/);assert.doesNotMatch(f.ask(show),/08:00/);
});

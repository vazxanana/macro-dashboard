import test from 'node:test';
import assert from 'node:assert/strict';
import S from '../assets/saturn-strategy.js';

async function fixture(){
  let text='Gold, 1h.\n- Buy when RSI 14 is between 60 and 80.\n- Buy when RSI 14 is below 40.\n- Buy when RSI 14 is below 50.';
  let saved={},writes=0,reads=0;
  const api=async b=>b.action==='companionList'?{files:[{id:'f',name:'plan.md',indexed:true}]}:{id:'f',text};
  const env={now:()=>Date.UTC(2026,11,30,12),load:()=>structuredClone(saved),
    save:x=>{writes++;saved=structuredClone(x);},candles:()=>{reads++;return [];}};
  const ask=q=>S.turn(q,env,api)?.run();
  await ask('read my strategy');
  return {ask,counts:()=>[writes,reads],revise:()=>text+='\nchanged',forget:()=>{saved={};}};
}
test('what-if questions distinguish affected pairs from remaining contradictions',async()=>{
  const p=await fixture();
  assert.match((await p.ask('check compatibility without rule one')).text,/Approve the rules/);
  assert.ok((await p.ask('approve the rules')).ok);
  const before=p.counts();
  assert.match((await p.ask('what if we ignore rule two?')).text,/1 would remain.*Rule 1 condition 1 and rule 3/s);
  const affected=await p.ask('show affected conflicts without rule two');
  assert.deepEqual(affected.view.rows.map(r=>r.id),[1,2]);
  assert.match((await p.ask('check compatibility without condition one in rule one')).text,/0 would remain.*does not prove/s);
  assert.match((await p.ask('check compatibility for rules one and two')).text,/Only rules 1, 2.*1 of 2/s);
  assert.deepEqual(p.counts(),before);
});
test('ranked conflict involvement and multi-rule omission leave approval alone',async()=>{
  const p=await fixture();
  await p.ask('approve the rules');
  assert.match((await p.ask('which rule has the most conflicts?')).text,/Rule 1 .*2 of 2/);
  assert.match((await p.ask('which condition appears in the most conflicts?')).text,/Rule 1 condition 1 .*2 of 2/);
  assert.match((await p.ask('what changes if I set aside rules two and three?')).text,/0 would remain.*No comparable pair/s);
  for(const q of ['check compatibility without rules 1 and 1','check compatibility without condition 4 in rule 2'])
    assert.equal((await p.ask(q)).ok,false);
  assert.match((await p.ask('check rule compatibility')).text,/Rule 1 condition 1 and rule 2/);
});
test('a hypothetical review cannot revive revoked approval or write a changed document',async()=>{
  for(const change of ['forget','revise']){
    const p=await fixture();
    await p.ask('approve the rules');
    const before=p.counts();
    p[change]();
    assert.match((await p.ask('check compatibility without rule two')).text,/approval changed|document changed/);
    assert.deepEqual(p.counts(),before);
  }
});

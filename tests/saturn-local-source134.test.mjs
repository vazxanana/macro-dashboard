import test from 'node:test';
import assert from 'node:assert/strict';
import S from '../assets/saturn-strategy.js';

async function review(doc='Gold, 1h.\r\n- Long when RSI is above 70\r\n- Long when RSI is below 30'){
  let now=12000,saved={};
  const env={now:()=>now,load:()=>structuredClone(saved),save:v=>{saved=structuredClone(v);}};
  const api=async b=>b.action==='companionList'?{files:[{id:'a',name:'plan.md',indexed:true}]}:{id:'a',text:doc};
  const say=q=>S.turn(q,env,api)?.run();
  await say('read my strategy');
  return {say,env,change:()=>doc+='\nNew wording.',expire:()=>now+=5400000};
}
test('open and resolved disagreements retain both original passages without approving',async()=>{
  const p=await review();
  const open=await p.say('which rules disagree?');
  assert.match(open.text,/Conflict 1 · lines 2 and 3.*Still open/);
  assert.doesNotMatch(open.text,/Long when/);
  assert.deepEqual(open.view.actions,[]);
  assert.equal(open.view.rows.length,2);
  assert.match((await p.say('show conflict one')).text,/cannot both hold/);
  await p.say('keep rule 1');
  assert.match((await p.say('show open conflicts')).text,/No matching/);
  const resolved=await p.say('show resolved conflicts');
  assert.match(resolved.text,/You chose rule 1/);
  assert.match(resolved.view.rows[1].head,/excluded/);
  assert.match((await p.say('why was rule two excluded?')).text,/chose rule 1/);
  assert.deepEqual(p.env.load(),{});
});
test('source map and lookup identify all rules starting on a line',async()=>{
  const p=await review('Gold, 1h.\nBuy when RSI is above 50. Buy when close is above the 20 EMA.');
  const map=await p.say('show rule locations');
  assert.match(map.text,/Line 2 · rule 1[\s\S]*Line 2 · rule 2/);
  const r=await p.say('show text line two');
  assert.equal(r.view.rows.length,2);
  assert.doesNotMatch(r.text,/Buy when|Only in rule/);
  assert.equal((await p.say('show line 99')).ok,false);
});
test('direct removal remains distinct from a conflict answer',async()=>{
  const p=await review();
  await p.say('drop rule 2');
  const r=await p.say('what happened to rule 2?');
  assert.match(r.text,/explicitly dropped/);
  assert.match(r.view.rows[0].quote,/below 30/);
  assert.match((await p.say('what happened to rule one')).text,/still in/);
});
test('filtered pages keep original pair numbers',async()=>{
  const p=await review('Gold, 1h.\n- Long when RSI is above 70\n'+[10,20,30,40,50,60].map(n=>'- Long when RSI is below '+n).join('\n'));
  assert.match((await p.say('show open conflicts')).text,/show open conflicts from 6/);
  assert.match((await p.say('show open conflicts from 6')).text,/Conflict 6/);
});
test('mixed commands, expiry and edited documents cannot expose a stale quote',async()=>{
  const p=await review();
  assert.equal(S.hasFollowup('show conflicts and approve',p.env),false);
  p.change();
  assert.equal((await p.say('show conflict 1')).view,null);
  const q=await review();
  q.expire();
  assert.equal(S.hasFollowup('show rule locations',q.env),false);
});

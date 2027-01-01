import {test} from 'node:test';
import assert from 'node:assert/strict';
import strategy from '../assets/saturn-strategy.js';

const askMin='find the smallest omissions for long entries';
const cycle=['Buy when the close is above the 20 EMA.','Buy when the 20 EMA is above the 50 EMA.',
  'Buy when the close is below the 50 EMA.'];
async function review(lines){
  let text='Gold, 1h.\n- '+lines.join('\n- ');
  const api=async b=>b.action==='companionList'?{files:[{id:'f',name:'plan.md',indexed:true}]}:{id:'f',text};
  const env={now:()=>Date.UTC(2026,11,30,12),load:()=>null,save:()=>assert.fail('unexpected write'),
    chartState:()=>({market:'xau',frame:'1h',ready:true}),candles:()=>assert.fail('unexpected chart read')};
  const ask=q=>strategy.turn(q,env,api)?.run();
  await ask('read my strategy');
  return {ask,edit:()=>text+=' Revised.'};
}
test('carry scope into a comparison, select by relative position, then recall the pair',async()=>{
  const {ask}=await review(cycle);
  await ask('check joint compatibility for long entries');
  assert.match((await ask('show omission options')).text,/Options • 3/);
  const pair=await ask('compare options three and one');
  assert.match(pair.text,/Both retain.*Only option 3.*Only option 1/s);
  assert.deepEqual(pair.view.actions,[]);
  assert.match((await ask('explain the first one')).text,/Option 3 • set aside/);
  assert.match((await ask('compare them again')).text,/Only option 3/);
  assert.match((await ask('open the second one')).text,/Option 1 • set aside/);
  assert.match((await ask('next option')).text,/Option 2 • set aside/);
  assert.match((await ask('compare it with option one')).text,/Only option 2/);
});
test('hypothetical protection and invalid requests preserve the original option',async()=>{
  const {ask}=await review(cycle);
  await ask(askMin+' keeping rules one and three');
  await ask('explain option one');
  assert.match((await ask('what if we also keep rule two')).text,/conflict on their own/);
  assert.equal((await ask('previous option')).ok,false);
  assert.equal((await ask('compare options one and one')).ok,false);
  const proof=await ask('why omit rule two');
  assert.match(proof.text,/Restoring rule 2.*greater than itself/s);
  assert.deepEqual(proof.view.rows.map(r=>r.id),[1,2,3]);
  assert.deepEqual((await ask('which rules remain')).view.rows.map(r=>r.id),[1,3]);
});
test('filter by retained or omitted rules, revalidate document on every follow-up',async()=>{
  const {ask,edit}=await review(cycle);
  await ask(askMin);
  assert.match((await ask('which options keep rule three')).text,/Options that keep rule 3 • \d+, \d+/);
  assert.match((await ask('which options omit rule three')).text,/Options that set aside rule 3 • \d+\./);
  await ask('last option');
  edit();
  assert.match((await ask('previous option')).text,/document changed/);
});

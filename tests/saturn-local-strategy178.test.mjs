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
test('minimum alternatives on a cycle retain original rule numbers and source evidence',async()=>{
  const {ask}=await review([...cycle,'Exit longs when the close is above the 20 EMA.']);
  const result=await ask(askMin);
  assert.match(result.text,/Minimum rules set aside • 1. Options • 3/);
  assert.deepEqual(result.view.rows.map(r=>r.id),[1,2,3]);
  assert.deepEqual(result.view.actions,[]);
  const option=await ask('explain omission option one for long entries keeping rules one and three');
  assert.match(option.text,/Option 1 • set aside 2.*Restoring rule 2.*greater than itself/s);
  assert.match((await ask('check joint compatibility for long entries')).text,/greater than itself/);
});
test('independent conflicts require two omissions and each restoration has its own witness',async()=>{
  const {ask}=await review([...cycle,'Only trade on Mondays.','Only trade on Tuesdays.']);
  const kept=' keeping rules one, three and four';
  const result=await ask(askMin+kept);
  assert.match(result.text,/Minimum rules set aside • 2. Options • 1/);
  assert.match(result.text,/every minimum option • 2, 5/);
  const option=await ask('show omission option 1 for long entries'+kept);
  assert.match(option.text,/Restoring rule 2.*Restoring rule 5.*No UTC weekdays/s);
  assert.equal((await ask('show omission option 2 for long entries'+kept)).ok,false);
});
test('reject duplicate or incompatible protected rules and changed documents',async()=>{
  const {ask,edit}=await review(cycle);
  assert.equal((await ask(askMin+' keeping rules two and two')).ok,false);
  assert.match((await ask(askMin+' keeping rules 1, 2, 3')).text,/conflict on their own/);
  edit();
  assert.match((await ask(askMin)).text,/document changed/);
});
test('a compatible subset never prompts for a removal',async()=>{
  const {ask}=await review(cycle.slice(0,2));
  const result=await ask(askMin);
  assert.match(result.text,/No omission needed/);
  assert.deepEqual(result.view.actions,[]);
});

import test from 'node:test';
import assert from 'node:assert/strict';
import S from '../assets/saturn-strategy.js';

async function session(third=false){
 let now=3000,text='Gold, 1h.\n- Long when RSI is above 70\n- Long when RSI is below 30'+(third?'\n- Long when RSI is below 40':'');
 let saved={},writes=0;
 const env={now:()=>now,load:()=>structuredClone(saved),save:data=>{writes++;saved=structuredClone(data);},
  candles:()=>assert.fail('A conflict preview must not fetch a chart.')};
 const api=async b=>b.action==='companionList'?{files:[{id:'doc',name:'setup.md',indexed:true}]}:{id:'doc',text};
 const ask=q=>S.turn(q,env,api)?.run();
 await ask('read my strategy');
 return {ask,env,writes:()=>writes,advance:ms=>now+=ms,revise:()=>text+='\nRevised.'};
}
const start='compare choices for conflict one';
test('compare both outcomes with source citations, then simulate and undo without answering the real question',async()=>{
 const f=await session(),before=f.writes();
 const result=await f.ask(start);
 assert.match(result.text,/Keep rule 1.*Newly excluded • 2.*Keep rule 2.*Newly excluded • 1/s);
 assert.equal(result.view.rows.length,2);
 assert.deepEqual(result.view.actions,[]);
 assert.match((await f.ask('what if I kept the second rule?')).text,/Simulated keeping rule 2/);
 assert.match((await f.ask('which rules would stay?')).text,/Simulated active rules • 2/);
 assert.match((await f.ask('preview keeping the other one')).text,/Simulated keeping rule 1/);
 assert.match((await f.ask('undo simulated choice')).text,/Conflict 1 → rule 2/);
 assert.match((await f.ask('reset conflict preview')).text,/1 unanswered conflict/);
 assert.match((await f.ask('close conflict preview')).text,/discarded/);
 assert.match((await f.ask('show open conflicts')).text,/Still open/);
 assert.equal(f.writes(),before);
});
test('a selected rule can still be excluded by another linked choice',async()=>{
 const f=await session(true);
 await f.ask(start);
 assert.match((await f.ask('show related conflicts')).text,/Conflict 2 • rules 1 and 3/);
 await f.ask('simulate keeping rule 2');
 assert.match((await f.ask('go to next linked conflict')).text,/Keep rule 1.*Another decision still excludes/s);
 assert.match((await f.ask('what if I keep rule 1')).text,/Conflict 2 → rule 1 still excluded by conflicts 1/);
 assert.match((await f.ask('show remaining conflicts')).text,/Unanswered conflicts • 0/);
 assert.match((await f.ask('which rules would be excluded')).text,/Simulated excluded rules • 1, 3/);
 assert.match((await f.ask('open previous conflict')).text,/Conflict 1/);
 assert.equal((await f.ask('preview keeping rule 3')).ok,false);
 assert.equal((await f.ask('open previous conflict')).ok,false);
});
test('resolved choices can be explored without replacing the real decision',async()=>{
 const f=await session();await f.ask('keep rule 1');
 const before=f.writes();
 await f.ask(start);
 assert.match((await f.ask('what if I chose rule two')).text,/Restored • 2/);
 assert.match((await f.ask('show resolved conflicts')).text,/You chose rule 1/);
 assert.equal(f.writes(),before);
});
test('stale and changed documents never reuse a hypothetical result',async()=>{
 const f=await session();await f.ask(start);
 f.advance(119000);await f.ask('compare both choices');f.advance(1000);
 assert.match((await f.ask('preview keeping rule 2')).text,/expired/);
 await f.ask(start);f.revise();
 const stale=await f.ask('which rules would stay');
 assert.equal(stale.ok,false);assert.equal(stale.view,null);
 assert.match(stale.text,/document changed/);
});

test('pin a simulated set, switch the decision and trace both results without a write',async()=>{
 const f=await session(true),before=f.writes();
 await f.ask(start);await f.ask('simulate keeping rule 1');
 assert.match((await f.ask('pin this conflict preview')).text,/Pinned this simulation/);
 assert.equal((await f.ask('pin this conflict preview')).ok,false);
 await f.ask('preview keeping rule 2');
 const comparison=await f.ask('compare both previews');
 assert.match(comparison.text,/Retained in both • 3.*Only pinned • 1.*Only current • 2.*pinned rule 1 → current rule 2/s);
 assert.deepEqual(comparison.view.actions,[]);
 const trace=await f.ask('trace rule one across both previews');
 assert.match(trace.text,/Pinned • rule 1 retained.*Current • rule 1 excluded.*Blocking conflicts • 1.*keeps rule 2/s);
 const shared=await f.ask('show rules in both previews');
 assert.equal(shared.view.rows.length,1);
 assert.match(shared.view.rows[0].quote,/Long when RSI is below 40/);
 assert.match((await f.ask('show rules only in the pinned preview')).text,/preview • 1/);
 assert.match((await f.ask('show rules only in the current preview')).text,/preview • 2/);
 assert.match((await f.ask('show rules excluded from both previews')).text,/previews • none/);
 assert.equal(f.writes(),before);
});
test('swap twice, restore and undo use independent edit histories',async()=>{
 const f=await session();await f.ask(start);
 await f.ask('preview keeping rule one');await f.ask('pin conflict simulation');
 await f.ask('preview keeping rule two');
 assert.match((await f.ask('swap conflict simulations')).text,/Swapped/);
 assert.match((await f.ask('compare conflict previews')).text,/Only pinned • 2.*Only current • 1/);
 await f.ask('swap conflict preview');
 await f.ask('restore pinned conflict preview');
 assert.match((await f.ask('compare both previews')).text,/same choices/);
 await f.ask('undo simulated choice');
 assert.match((await f.ask('show pinned conflict preview')).text,/Pinned conflict 1 → rule 1 retained/);
 assert.match((await f.ask('replace pinned conflict preview')).text,/Pinned this simulation/);
 assert.match((await f.ask('show pinned conflict preview')).text,/without simulated changes/);
 await f.ask('drop pinned conflict preview');
 assert.equal((await f.ask('compare both previews')).ok,false);
});
test('a temporary pin cannot outlive the preview or follow a document change',async()=>{
 const f=await session();await f.ask(start);
 f.advance(119999);await f.ask('pin conflict preview');f.advance(1);
 assert.match((await f.ask('restore pinned conflict preview')).text,/expired/);
 await f.ask(start);await f.ask('pin conflict preview');f.revise();
 const r=await f.ask('compare both previews');
 assert.equal(r.ok,false);assert.equal(r.view,null);
});

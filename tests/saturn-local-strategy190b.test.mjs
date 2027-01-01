import test from 'node:test';
import assert from 'node:assert/strict';
import S from '../assets/saturn-strategy.js';

const multi=['Long when RSI 14 is above 70 and RSI 7 is above 60 and RSI 21 is above 25',
 'Long when RSI 14 is below 30 and RSI 7 is below 40'];
const linked=['Long when RSI is above 70','Long when RSI is below 30','Long when RSI is below 40'];
async function fixture(items=multi){
 let text='Gold, 1h.\n'+items.map(s=>'- '+s).join('\n'),at=3000,saved={},writes=0;
 const env={now:()=>at,load:()=>structuredClone(saved),save:x=>{writes++;saved=structuredClone(x);},
  candles:()=>assert.fail('no market data needed')};
 const api=async q=>q.action==='companionList'?{files:[{id:'doc',name:'strategy.md',indexed:true}]}:{id:'doc',text};
 const ask=q=>S.turn(q,env,api)?.run();
 await ask('read my strategy');
 const before=writes;
 assert.ok((await ask('show evidence for conflict 1')).ok);
 return {ask,delta:()=>writes-before,advance:ms=>at+=ms,modify:()=>text+='\nChanged.'};
}
test('condition navigation is scoped to the conflict, with sources and a stable selection',async()=>{
 const f=await fixture();
 const map=await f.ask('show the clause map');
 assert.match(map.text,/Disagreement 1 of 2.*RSI 14.*Disagreement 2 of 2.*RSI 7/s);
 assert.deepEqual(map.view.actions,[]);
 assert.equal(map.view.rows.length,2);
 assert.match((await f.ask('next disagreement')).text,/Disagreement 2 of 2.*Source lines • 2 and 3/s);
 assert.equal((await f.ask('next disagreement')).ok,false);
 await f.ask('quote both passages');
 assert.match((await f.ask('same disagreement')).text,/Disagreement 2 of 2/);
 assert.match((await f.ask('previous disagreement')).text,/Disagreement 1 of 2/);
 assert.equal(f.delta(),0);
});
test('multiple supported RSI checks require a specific comparison before testing a number',async()=>{
 const {ask}=await fixture();
 assert.match((await ask('what if RSI were 50?')).text,/Several RSI comparisons/);
 await ask('disagreement two');
 assert.match((await ask('what if RSI were 65 for this disagreement?')).text,/RSI 7 at 65.*check 2 passes.*check 2 fails/s);
 assert.match((await ask('first disagreement')).text,/RSI 14/);
 assert.match((await ask('what if RSI was 65 for that disagreement?')).text,/RSI 14 at 65.*check 1 fails.*check 1 fails/s);
});
test('omissions show remaining clashes and never remove the original check',async()=>{
 const {ask,delta}=await fixture();
 await ask('last disagreement');
 assert.match((await ask('compare both omissions')).text,/Without Rule 1, check 2.*1 remaining.*Disagreement 1.*Without Rule 2, check 2/s);
 assert.match((await ask('what if I omitted check 3 from rule 1?')).text,/0 removed, 2 remaining/);
 assert.equal((await ask('preview without check 9 in rule 2')).ok,false);
 assert.match((await ask('show uncontested checks')).text,/Rule 1, check 3.*RSI 21/);
 assert.match((await ask('which check affects the most?')).text,/1 of 2 disagreements per check/);
 assert.match((await ask('what did I actually choose?')).text,/unanswered/);
 assert.equal(delta(),0);
});
test('linked-choice trials preserve the active preview and distinguish actual blockers',async()=>{
 const {ask,delta}=await fixture(linked);
 await ask('simulate keeping rule 2');
 await ask('open next linked conflict');
 const trial=await ask('what gaps would remain if I kept rule one?');
 assert.match(trial.text,/Still excluded by conflicts 1/);
 assert.equal(trial.view.rows.length,3);
 const all=await ask('simulate keeping rule one across all linked conflicts');
 assert.match(all.text,/conflicts 1, 2.*Retained.*override earlier choices in conflicts 1/s);
 assert.match((await ask('what did I actually choose?')).text,/Current preview • unanswered/);
 assert.match((await ask('open previous conflict')).text,/Conflict 1/);
 assert.match((await ask('what did I actually choose?')).text,/Current preview • rule 2 retained/);
 assert.equal(delta(),0);
});
test('choices that hide an unanswered pair are not presented as solving it',async()=>{
 const {ask}=await fixture(linked);
 const trial=await ask('which choice leaves fewer questions?');
 assert.match(trial.text,/keep rule 1.*both rules retained • 1.*keep rule 2.*involving an excluded rule • 1/s);
 assert.match((await ask('preview without the left check')).text,/no testable condition/);
 assert.equal((await ask('what gaps would remain if I kept rule three?')).ok,false);
});
test('these reviews respect the original source deadline and reject changed documents',async()=>{
 const f=await fixture();
 f.advance(119999);await f.ask('next disagreement');f.advance(1);
 assert.equal((await f.ask('compare both omissions')).ok,false);
 const g=await fixture();g.modify();
 const changed=await g.ask('show clause map');
 assert.equal(changed.ok,false);
 assert.equal(changed.view,null);
 assert.equal(g.delta(),0);
});

import {test} from 'node:test';
import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
const {sourceReader}=createRequire(import.meta.url)('../assets/pet-tasks.js');

async function fixture(){
  const calls=[],views=[];
  const reader=sourceReader({allowed:()=>true,clock:()=>100000,storage:()=>({getItem:()=>null}),
    paint:view=>views.push(view),lookup:async req=>{
      calls.push(req);
      return {references:[
        {file:'Rules.pdf',offset:8,excerpt:'Gold entry requires confirmation. Take profit only after the session.'},
        {file:'Limits.pdf',offset:17,excerpt:'Gold position sizing and stop loss. Invalid if below the swing low.'}
      ]};
    }});
  reader.handle('search my notes for gold');
  await new Promise(resolve=>setImmediate(resolve));
  return {ask(q){assert.equal(reader.handle(q),true);return views.at(-1);},calls};
}
test('a plan spread over passages is distinguished from one complete mention',async()=>{
  const {ask,calls}=await fixture();
  const report=ask('trade plan gaps');
  assert.match(report.status,/5 of 5 topics/);
  assert.match(report.status,/No single excerpt/);
  assert.equal(report.rows.length,2);
  assert.equal(calls.length,1);
});
test('profit targets alone do not count as protective stops in a filtered selection',async()=>{
  const {ask}=await fixture();
  ask('show profit targets');
  const report=ask('risk checklist');
  assert.match(report.status,/stop loss — not seen/);
  assert.equal(report.rows.length,1);
  assert.equal(ask('show all passages').rows.length,2);
});

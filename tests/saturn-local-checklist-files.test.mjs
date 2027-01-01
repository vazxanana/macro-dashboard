import test from 'node:test';
import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
const {sourceReader}=createRequire(import.meta.url)('../assets/pet-tasks.js');

async function fixture(){
  let clock=1000,allowed=true;
  const calls=[],views=[];
  const reader=sourceReader({
    clock:()=>clock,allowed:()=>allowed,storage:()=>({getItem:()=>null}),
    paint:view=>views.push(view),lookup:async body=>{
      calls.push(body);
      return {references:[
        {file:'Rules.pdf',offset:1,excerpt:'Gold entry and take profit.'},
        {file:'Notes.pdf',offset:10,excerpt:'Gold entry and position sizing.'},
        {file:'Rules.pdf',offset:90,excerpt:'Gold take profit only after confirmation.'}
      ]};
    }
  });
  reader.handle('search my notes for gold');
  await new Promise(resolve=>setImmediate(resolve));
  const ask=q=>{assert.equal(reader.handle(q),true,q);return views.at(-1);};
  return {reader,calls,views,ask,expire(){clock+=300001;},deny(){allowed=false;}};
}
test('checklist coverage groups selected excerpts by file and keeps ties',async()=>{
  const {ask,calls}=await fixture();
  const initial=ask('trade plan checklist');
  const view=ask('which file covers the most topics?');
  assert.match(view.status,/Rules\.pdf \(2 of 5\)/);
  assert.match(view.status,/Notes\.pdf \(2 of 5\)/);
  assert.deepEqual(view.rows,initial.rows);
  assert.equal(calls.length,1);
});
test('two mentions from one file do not count as independent file coverage',async()=>{
  const {ask}=await fixture();
  ask('trade plan checklist');
  const shared=ask('do these files agree?');
  assert.match(shared.status,/entry wording/);
  assert.match(shared.status,/cannot establish agreement/);
  assert.doesNotMatch(shared.status,/profit targets/);
  const single=ask('which topics appear in only one file?');
  assert.match(single.status,/profit targets — Rules\.pdf \(passages \d+, \d+\)/);
  assert.match(single.status,/position sizing — Notes\.pdf/);
});
test('topic lookups keep the selected rows and original passage numbers',async()=>{
  const {ask,calls}=await fixture();
  const rows=ask('show all passages').rows;
  const index=rows.findIndex(r=>r.file==='Notes.pdf')+1;
  ask('show position sizing');
  ask('trade plan checklist');
  const result=ask('which files mention entry?');
  assert.ok(result.status.includes('Notes.pdf (passage '+index+')'));
  assert.doesNotMatch(result.status,/Rules\.pdf/);
  assert.equal(result.rows.length,1);
  assert.match(ask('which files mention profit targets?').status,/No selected file/);
  assert.equal(calls.length,1);
});
test('stale or revoked file controls cannot reopen passages',async()=>{
  for(const action of ['expire','deny']){
    const f=await fixture(),initial=f.ask('risk checklist');
    const previous=initial.controls.find(c=>c.label==='By file');
    const current=f.ask('checklist by file');
    const count=f.views.length;
    previous.run();
    assert.equal(f.views.length,count);
    f[action]();
    current.controls.find(c=>c.label==='By file').run();
    assert.ok(f.views.slice(count).every(v=>!v?.rows?.length));
    assert.equal(f.calls.length,1);
  }
});

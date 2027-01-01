import test from 'node:test';
import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
const {sourceReader}=createRequire(import.meta.url)('../assets/pet-tasks.js');

async function fixture(){
  let now=100000,permission=true;
  const views=[],calls=[];
  const reader=sourceReader({
    allowed:()=>permission,clock:()=>now,storage:()=>({getItem:()=>null}),
    paint:view=>views.push(view),lookup:async body=>{
      calls.push(body);
      return {references:[
        {file:'Trading.pdf',offset:10,excerpt:'Gold entry and take profit.'},
        {file:'Sizing.pdf',offset:25,excerpt:'Gold position sizing and stop loss.'},
        {file:'Exit.pdf',offset:30,excerpt:'Gold take profit.'}
      ]};
    }
  });
  reader.handle('search my notes for gold');
  await new Promise(resolve=>setImmediate(resolve));
  const ask=q=>{assert.equal(reader.handle(q),true,q);return views.at(-1);};
  return {ask,reader,calls,views,expire(){now+=300001;},deny(){permission=false;}};
}

test('equal coverage is reported without choosing an arbitrary winner',async()=>{
  const {ask,calls}=await fixture();
  ask('trade plan checklist');
  const report=ask('which passages mention the most topics?');
  assert.match(report.status,/2 of 5/);
  assert.match(report.status,/entry/);
  assert.match(report.status,/position sizing/);
  assert.equal(report.rows.length,3);
  assert.match(ask('what’s missing?').status,/invalidation wording/);
  assert.match(ask('which topics appear only once?').status,/entry wording — passage 1/);
  assert.equal(calls.length,1);
});

test('minimum reading list covers mentioned topics only and leaves selection intact',async()=>{
  const {ask}=await fixture();
  ask('trade plan gaps');
  const answer=ask('shortest reading list');
  assert.match(answer.status,/all 4 mentioned topics/);
  assert.equal(answer.status.match(/Passage \d+ —/g).length,2);
  assert.match(answer.status,/Still missing — invalidation wording/);
  assert.equal(answer.rows.length,3);
  assert.match(ask('repeat the checklist').status,/4 of 5/);
});

test('filtered checklist uses original numbers and never silently widens the selection',async()=>{
  const {ask}=await fixture();
  const all=ask('show all passages').rows;
  const n=all.findIndex(row=>row.file==='Sizing.pdf')+1;
  assert.ok(n>0);
  ask('show position sizing');
  ask('risk checklist');
  assert.match(ask('what does passage '+n+' cover?').status,/position sizing/);
  assert.match(ask('gaps for passage '+(n===1?2:1)).status,/outside this selection/);
  assert.equal(ask('where should I start?').rows.length,1);
});

test('expired or unauthorized checklist controls cannot read private passages',async()=>{
  for(const change of ['expire','deny']){
    const f=await fixture();
    const view=f.ask('chart checklist');
    assert.match(f.ask('shortest reading list').status,/None of the selected excerpts/);
    const before=f.views.length;
    view.controls.find(c=>c.label==='Missing topics').run();
    assert.equal(f.views.length,before);
    f[change]();
    f.reader.handle('which passage covers the most topics?');
    assert.ok(f.views.slice(before).every(v=>!v?.rows?.length));
    assert.equal(f.calls.length,1);
  }
});

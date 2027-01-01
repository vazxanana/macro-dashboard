import test from 'node:test';
import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
const {sourceReader}=createRequire(import.meta.url)('../assets/pet-tasks.js');

async function setup(count=3){
  let time=10,allowed=true;
  const views=[],calls=[];
  const reader=sourceReader({
    clock:()=>time,allowed:()=>allowed,storage:()=>({getItem:()=>null}),
    paint:v=>views.push(v),lookup:async body=>{
      calls.push(body);
      return {references:[
        {file:'Plan.pdf',offset:2,excerpt:'Gold entry and take profit.'},
        {file:'Rules.pdf',offset:3,excerpt:'Gold entry and stop loss.'},
        {file:'Extra.pdf',offset:4,excerpt:'Gold position sizing.'}
      ].slice(0,count)};
    }
  });
  reader.handle('search my notes for gold');
  await new Promise(resolve=>setImmediate(resolve));
  const ask=q=>{assert.equal(reader.handle(q),true,q);return views.at(-1);};
  const original=ask('trade plan checklist');
  return {ask,views,calls,original,expire(){time+=300001;},revoke(){allowed=false;}};
}
test('named comparison excludes third-file evidence while preserving the selection and numbering',async()=>{
  const {ask,original,calls}=await setup();
  const view=ask('compare files Rules.pdf and Plan.pdf');
  assert.match(view.status,/Mentioned in both — entry wording/);
  assert.match(view.status,/Only in Rules\.pdf — stop loss/);
  assert.match(view.status,/Only in Plan\.pdf — profit targets/);
  assert.match(view.status,/Not seen in either selection — .*position sizing/);
  assert.doesNotMatch(view.status,/Extra\.pdf/);
  for(const name of ['Plan.pdf','Rules.pdf']){
    const i=original.rows.findIndex(r=>r.file===name)+1;
    assert.ok(i>0&&view.status.includes(name+' (passage '+i+')'));
  }
  assert.deepEqual(view.rows,original.rows);
  assert.match(ask('which files mention position sizing?').status,/Extra\.pdf/);
  assert.equal(calls.length,1);
});
test('missing, ambiguous and duplicate choices lead to numbered selection',async()=>{
  const {ask}=await setup();
  for(const q of ['compare these files','compare files 2 and 2','compare file 1 with file 8','compare files plan and rules']){
    const {status}=ask(q);
    assert.match(status,/Which two different files/);
    assert.match(status,/File 3 — /);
  }
  assert.match(ask('compare files 1 and 3').status,/Not seen in either selection/);
});
test('two visible files can be compared directly, only while current',async()=>{
  const {views,original,ask,expire}=await setup(2);
  const button=original.controls.find(c=>c.label==='Compare files');
  button.run();
  assert.match(views.at(-1).status,/Mentioned in both — entry wording/);
  const before=views.length;
  button.run();
  assert.equal(views.length,before);
  expire();
  assert.match(ask('compare files').status,/expired/);
  assert.deepEqual(views.at(-1).rows,[]);
});
test('removed permission prevents a queued comparison',async()=>{
  const {views,original,revoke}=await setup(2);
  const before=views.length;
  revoke();
  original.controls.find(c=>c.label==='Compare files').run();
  assert.equal(views.length,before);
});

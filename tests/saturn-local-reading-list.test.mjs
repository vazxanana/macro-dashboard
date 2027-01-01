import test from 'node:test';
import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
const {sourceReader}=createRequire(import.meta.url)('../assets/pet-tasks.js');

async function setup(entries=[
  ['Plan.pdf','Gold entry and take profit.'],
  ['Outline.pdf','Gold entry, take profit and stop loss.'],
  ['Rules.pdf','Gold stop loss and position sizing.']
]){
  let time=10,allowed=true;
  const calls=[],views=[];
  const reader=sourceReader({
    clock:()=>time,allowed:()=>allowed,storage:()=>({getItem:()=>null}),
    paint:v=>views.push(v),lookup:async body=>{
      calls.push(body);
      return {references:entries.map(([file,excerpt],i)=>({file,excerpt,offset:1+i*100}))};
    }
  });
  reader.handle('search my notes for gold');
  await new Promise(resolve=>setImmediate(resolve));
  const ask=q=>{assert.equal(reader.handle(q),true,q);return views.at(-1);};
  const original=ask('trade plan checklist');
  const button=original.controls.find(c=>c.label==='Fewest files');
  return {ask,original,calls,views,button,expire(){time+=300001;},revoke(){allowed=false;}};
}
test('a minimum file set combines separate excerpts without losing original passage numbers',async()=>{
  const {ask,original,calls}=await setup([
    ['Rules.pdf','Gold entry and take profit.'],
    ['Rules.pdf','Gold position sizing and stop loss.'],
    ['Summary.pdf','Gold entry basics.']
  ]);
  const result=ask('show me the shortest reading list by file');
  assert.match(result.status,/Fewest files for 4 of 5 trade plan topics mentioned here — 1\./);
  const passage=original.rows.findIndex(r=>r.file==='Rules.pdf'&&r.excerpt.includes('position sizing'))+1;
  assert.ok(passage>0&&result.status.includes('position sizing — Rules.pdf (passage '+passage+')'));
  assert.doesNotMatch(result.status,/Summary\.pdf/);
  assert.match(result.status,/Not seen in this selection — invalidation wording/);
  assert.deepEqual(result.rows,original.rows);
  assert.match(ask('fewest passages').status,/Fewest passages covering/);
  assert.equal(calls.length,1);
});
test('ties show every required file and cite each possible combination separately',async()=>{
  const {ask}=await setup([
    ['Left.pdf','Gold entry basics.'],
    ['Right.pdf','Gold entry notes.'],
    ['Core.pdf','Gold take profit and stop loss.']
  ]);
  const {status}=ask('fewest files to cover all mentioned topics');
  assert.match(status,/2 equally short lists\. Showing 2\./);
  assert.match(status,/Required in every list — File \d+ — Core\.pdf\.\n/);
  assert.equal(status.match(/Core\.pdf \(passage/g).length,4);
  assert.ok(status.includes('Left.pdf (passage')&&status.includes('Right.pdf (passage'));
});
test('a non-unique complete list and no applicable subjects both avoid a false winner',async()=>{
  const tied=await setup([['A.pdf','Gold entry basics.'],['B.pdf','Gold entry notes.']]);
  assert.match(tied.ask('which files do i need to read?').status,/Required in every list — none\./);
  const empty=await setup([['A.pdf','Gold weekly chart.'],['B.pdf','Gold daily chart.']]);
  assert.match(empty.ask('fewest files').status,/No trade plan checklist topics found/);
});
test('file controls respect selection replacement, revocation and session expiry',async()=>{
  const f=await setup();
  f.button.run();
  assert.match(f.views.at(-1).status,/Fewest files/);
  const n=f.views.length;
  f.button.run();
  assert.equal(f.views.length,n);
  f.expire();
  assert.match(f.ask('fewest files').status,/expired/);
  const g=await setup(),before=g.views.length;
  g.revoke();g.button.run();
  assert.equal(g.views.length,before);
});

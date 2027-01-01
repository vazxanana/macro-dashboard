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
  const button=original.controls.find(c=>c.label==='Fill gaps');
  return {ask,original,calls,views,button,expire(){time+=300001;},revoke(){allowed=false;}};
}
test('rank missing topics rather than total coverage, keeping original passage citations',async()=>{
  const {ask,original,calls}=await setup();
  const index=original.rows.findIndex(r=>r.file==='Rules.pdf')+1;
  const result=ask('Which file fills the most gaps in Plan.pdf?');
  assert.match(result.status,/Suggested next file — 2 of 3 missing topics added/);
  assert.ok(index>0&&result.status.includes('position sizing — Rules.pdf (passage '+index+')'));
  assert.match(result.status,/Still unseen with this pair — invalidation wording\./);
  assert.doesNotMatch(result.status,/Outline\.pdf/);
  assert.deepEqual(result.rows,original.rows);
  assert.match(ask('which files mention entry?').status,/Outline\.pdf/);
  assert.equal(calls.length,1);
});
test('equally helpful files retain separate gap lists and repeated mentions earn no extra credit',async()=>{
  const {ask,original}=await setup([
    ['Plan.pdf','Gold entry.'],
    ['Targets.pdf','Gold take profit.'],
    ['Targets.pdf','Gold weekly take profit.'],
    ['Protect.pdf','Gold stop loss.']
  ]);
  const base=[...new Set(original.rows.map(r=>r.file))].indexOf('Plan.pdf')+1;
  const {status}=ask('What should I read after file '+base+'?');
  assert.match(status,/Tied choices — 1 of 4/);
  assert.match(status,/profit targets — Targets\.pdf .+\nStill unseen with this pair — .*stop loss/);
  assert.match(status,/stop loss — Protect\.pdf .+\nStill unseen with this pair — .*profit targets/);
});
test('ask for a numbered base and avoid a recommendation when no additional topics are found',async()=>{
  const {ask,button,views}=await setup([
    ['Plan.pdf','Gold entry and take profit.'],['Extra.pdf','Gold entry and invalidation wording, position sizing, stop loss and take profit.']
  ]);
  button.run();
  assert.match(views.at(-1).status,/Which file have you already read\?.*File 2 — /s);
  const count=views.length;
  button.run();
  assert.equal(views.length,count);
  assert.match(ask('Which file complements file 8?').status,/Which file have you already read/);
  assert.match(ask('Which file adds the most to Extra.pdf?').status,/already mention every checklist topic/);
  const limited=await setup([['One.pdf','Gold entry.'],['Two.pdf','Gold entry for an example.']]);
  assert.match(limited.ask('Which file complements One.pdf?').status,/No other selected file mentions/);
});
test('expired or revoked reading controls cannot redisplay the selection',async()=>{
  const {ask,expire}=await setup();
  expire();
  const stale=ask('Which file fills gaps in Plan.pdf?');
  assert.match(stale.status,/expired/);
  assert.deepEqual(stale.rows,[]);
  const {button,revoke,views}=await setup();
  revoke();
  const count=views.length;
  button.run();
  assert.equal(views.length,count);
});

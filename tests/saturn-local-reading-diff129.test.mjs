import test from 'node:test';
import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
const {sourceReader}=createRequire(import.meta.url)('../assets/pet-tasks.js');

async function session(extra=false){
  let now=10,allowed=true;
  const views=[],calls=[];
  const reader=sourceReader({
    // On-chart search displays five citations, allowing three distinct choices.
    chartStudies:()=>({ready:true,market:'xau',frame:'1h',indicators:[]}),
    clock:()=>now,allowed:()=>allowed,storage:()=>({getItem:()=>null}),paint:v=>views.push(v),
    lookup:async body=>{
      calls.push(body);
      return {references:[
        ['Alpha.pdf','Gold entry note.'],
        ['Beta.pdf','Gold entry examples.'],
        ['Core.pdf','Gold stop loss and take profit.'],
        ['Core.pdf','Gold weekly review.'],
        ...(extra?[['Other.pdf','Gold entry checklist.']]:[])
      ].map(([file,excerpt],i)=>({file,excerpt,offset:1+100*i}))};
    }
  });
  reader.handle('search my notes for gold');
  await new Promise(resolve=>setImmediate(resolve));
  const ask=q=>{assert.equal(reader.handle(q),true,q);return views.at(-1);};
  const original=ask('trade plan checklist'),menu=ask('fewest files');
  const button=label=>views.at(-1).controls.find(c=>c.label===label);
  return {views,calls,ask,original,menu,button,expire(){now+=300001;},revoke(){allowed=false;}};
}

test('displayed reading lists compare only their cited evidence with stable passage IDs',async()=>{
  const f=await session();
  f.button('Compare options').run();
  const pair=f.views.at(-1);
  assert.match(pair.status,/Reading options 1 and 2/);
  assert.match(pair.status,/Shared files — 1/);
  assert.match(pair.status,/Only in option 1 — 1/);
  assert.match(pair.status,/Only in option 2 — 1/);
  assert.equal(pair.rows.length,3);
  assert.ok(pair.rows.every(r=>!r.excerpt.includes('weekly review')));
  for(const r of pair.rows){
    const n=f.original.rows.findIndex(x=>x.excerpt===r.excerpt)+1;
    assert.ok(pair.status.includes('Passage '+n+' — '+r.file));
  }
  assert.match(f.ask('which option has fewer citations?').status,/Equal citation counts/);
  assert.deepEqual(f.ask('back to reading options').rows,f.menu.rows);
  assert.equal(f.calls.length,1);
});

test('focus either side of a reversed pair, drill into a shared citation and return',async()=>{
  const f=await session();
  const pair=f.ask('compare option two with option one');
  assert.match(pair.status,/Reading options 2 and 1/);
  const a=f.ask('what is unique to option 1?'),b=f.ask('show only in option 2');
  assert.equal(a.rows.length,1);assert.equal(b.rows.length,1);
  assert.notEqual(a.rows[0].file,b.rows[0].file);
  const shared=f.ask('which files do they share?');
  assert.deepEqual(shared.rows.map(r=>r.file),['Core.pdf']);
  const outside=f.original.rows.findIndex(r=>r.file===a.rows[0].file)+1;
  assert.deepEqual(f.ask('show passage '+outside).rows,shared.rows);
  assert.deepEqual(f.ask('cite passage '+outside).rows,shared.rows);
  assert.match(f.ask('first cited passage').status,/Core\.pdf · characters \d+–\d+/);
  assert.deepEqual(f.ask('back to reading comparison').rows,pair.rows);
  assert.equal(f.ask('open option 1').rows.length,2);
  f.button('Compare with 2').run();
  assert.match(f.views.at(-1).status,/Reading options 1 and 2/);
});

test('ask for two distinct options and exclude omitted files from all compared citations',async()=>{
  const f=await session(true);
  assert.match(f.ask('compare options').status,/Choose two different/);
  assert.match(f.ask('compare options 1 and 1').status,/Choose two different/);
  assert.match(f.ask('compare options 1 and 99').status,/Choose two different/);
  f.ask('can i skip file Alpha.pdf?');
  const pair=f.ask('compare reading options');
  assert.ok(pair.rows.every(r=>r.file!=='Alpha.pdf'));
  assert.doesNotMatch(pair.status,/Alpha\.pdf/);
  const outside=f.original.rows.findIndex(r=>r.file==='Alpha.pdf')+1;
  assert.deepEqual(f.ask('show passage '+outside).rows,pair.rows);
});

test('an obsolete compare control cannot reveal a replaced or revoked selection',async()=>{
  const f=await session(),old=f.button('Compare options');
  old.run();
  const shared=f.button('Shared files'),count=f.views.length;
  old.run();assert.equal(f.views.length,count);
  f.revoke();shared.run();assert.equal(f.views.length,count);
  const g=await session();g.ask('compare options');g.expire();
  assert.match(g.ask('show shared files').status,/expired/);
});

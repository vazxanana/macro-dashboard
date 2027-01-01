import test from 'node:test';
import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
const {sourceReader}=createRequire(import.meta.url)('../assets/pet-tasks.js');

async function fixture(){
  let now=10,allowed=true;
  const views=[],calls=[];
  const reader=sourceReader({
    clock:()=>now,allowed:()=>allowed,storage:()=>({getItem:()=>null}),
    paint:v=>views.push(v),lookup:async body=>{
      calls.push(body);
      return {references:[
        ['Alpha.pdf','Gold entry note.'],
        ['Beta.pdf','Gold entry examples.'],
        ['Core.pdf','Gold stop loss and take profit.'],
        ['Core.pdf','Gold weekly review.']
      ].map(([file,excerpt],i)=>({file,excerpt,offset:1+i*100}))};
    }
  });
  reader.handle('search my notes for gold');
  await new Promise(resolve=>setImmediate(resolve));
  const ask=q=>{assert.equal(reader.handle(q),true,q);return views.at(-1);};
  const original=ask('trade plan checklist');
  const menu=ask('fewest files');
  const button=label=>views.at(-1).controls.find(c=>c.label===label);
  return {ask,menu,original,button,calls,views,expire(){now+=300001;},revoke(){allowed=false;}};
}
test('focus only cited excerpts, keeping original passage IDs and the selection for return',async()=>{
  const {ask,menu,original,calls}=await fixture();
  assert.match(ask('open reading option').status,/Choose a displayed/);
  const selected=ask('open reading option 2');
  assert.equal(selected.rows.length,2);
  assert.ok(selected.rows.some(r=>r.file==='Core.pdf'));
  assert.ok(selected.rows.every(r=>!r.excerpt.includes('weekly review')));
  const ids=selected.rows.map(r=>original.rows.findIndex(x=>x.excerpt===r.excerpt)+1);
  assert.match(ask('first cited passage').status,new RegExp('Passage '+ids[0]+' —'));
  assert.match(ask('next passage').status,new RegExp('Passage '+ids[1]+' —'));
  assert.match(ask('cite this passage').status,/characters \d+–\d+/);
  assert.deepEqual(ask('back to reading option').rows,selected.rows);
  assert.deepEqual(ask('back to reading options').rows,menu.rows);
  assert.equal(calls.length,1);
});
test('uncited IDs and missing options do not escape a focused reading list',async()=>{
  const f=await fixture(),a=f.ask('open option 1');
  const outside=f.original.rows.findIndex(r=>!a.rows.some(x=>x.excerpt===r.excerpt))+1;
  assert.ok(outside);
  assert.deepEqual(f.ask('show passage '+outside).rows,a.rows);
  assert.deepEqual(f.ask('cite passage '+outside).rows,a.rows);
  assert.deepEqual(f.ask('open option 99').rows,a.rows);
  const b=f.ask('open option two');
  assert.notDeepEqual(a.rows,b.rows);
  assert.deepEqual(f.ask('undo reading selection').rows,a.rows);
  assert.deepEqual(f.ask('redo reading selection').rows,b.rows);
});
test('options after file omission cannot recover omitted passages by selecting a list',async()=>{
  const f=await fixture();
  const omitted=f.ask('can i skip file Alpha.pdf?');
  assert.ok(f.ask('open reading option one').rows.every(r=>r.file!=='Alpha.pdf'));
  assert.equal(f.ask('back to reading options').status,omitted.status);
});
test('controls reject superseded, revoked and expired selections',async()=>{
  const f=await fixture(),old=f.button('Option 1');
  old.run();
  const n=f.views.length;
  old.run();assert.equal(f.views.length,n);
  const first=f.button('First citation');
  f.revoke();first.run();assert.equal(f.views.length,n);
  const g=await fixture();g.ask('open reading option 1');g.expire();
  assert.match(g.ask('back to reading options').status,/expired/);
});

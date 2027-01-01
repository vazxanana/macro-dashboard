import test from 'node:test';
import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
const {sourceReader}=createRequire(import.meta.url)('../assets/pet-tasks.js');

async function setup(entries){
  let now=1,allowed=true;
  const views=[],calls=[];
  const reader=sourceReader({
    clock:()=>now,allowed:()=>allowed,storage:()=>({getItem:()=>null}),
    paint:v=>views.push(v),lookup:async body=>{
      calls.push(body);
      return {references:entries.map(([file,excerpt],i)=>({file,excerpt,offset:1+i*100}))};
    }
  });
  reader.handle('search my notes for gold');
  await new Promise(resolve=>setImmediate(resolve));
  const ask=q=>{assert.equal(reader.handle(q),true,q);return views.at(-1);};
  const original=ask('trade plan checklist');
  const first=ask('fewest files');
  const number=name=>[...new Set(original.rows.map(r=>r.file))].indexOf(name)+1;
  return {ask,original,first,calls,views,number,reader,expire(){now+=300001;},revoke(){allowed=false;}};
}

test('skipping a unique source cites the lost topic separately from existing gaps',async()=>{
  const f=await setup([['Plan.pdf','Gold entry and take profit.'],['Rules.pdf','Gold stop loss and entry.']]);
  const answer=f.ask('why does file '+f.number('Rules.pdf')+' matter?');
  assert.match(answer.status,/2 of 3 previously mentioned/);
  assert.match(answer.status,/Only in this file — .+[\r\n]+.+ — Rules\.pdf \(passage \d+\)/);
  assert.match(answer.status,/Already missing before this comparison — .*position sizing/);
  assert.deepEqual(answer.rows,f.original.rows);
  assert.equal(f.ask('fewest files').status,f.first.status);
  assert.equal(f.calls.length,1);
});
test('a required shortcut may be replaceable with more files',async()=>{
  const f=await setup([['Full.pdf','Gold entry and take profit.'],['Entry.pdf','Gold entry notes.'],['Exit.pdf','Gold take profit objectives.']]);
  const answer=f.ask('what if i skip file Full.pdf?');
  assert.match(answer.status,/minimum rises from 1 to 2 files/);
  assert.match(answer.status,/Entry\.pdf \(passage/);
  assert.match(answer.status,/Exit\.pdf \(passage/);
  assert.doesNotMatch(answer.status,/Full\.pdf \(passage/);
});
test('ties retain original file numbers and sole-source omission does not invent replacements',async()=>{
  const f=await setup([['A.pdf','Gold entry notes.'],['B.pdf','Gold entry basics.'],['C.pdf','Gold entry example.']]);
  const answer=f.ask('can i skip file '+f.number('A.pdf')+'?');
  assert.match(answer.status,/2 shortest lists/);
  assert.ok(answer.status.includes('File '+f.number('C.pdf')+' — C.pdf'));
  assert.match(f.ask('why file 99?').status,/Which selected file/);
  const single=await setup([['Only.pdf','Gold entry and take profit.'],['Other.pdf','Gold hourly candles.']]);
  assert.match(single.ask('fewest files without file Only.pdf').status,/No checklist topics remain/);
});
test('expired and revoked sessions cannot disclose omitted source evidence',async()=>{
  const entries=[['A.pdf','Gold entry notes.'],['B.pdf','Gold take profit.']];
  const f=await setup(entries);
  f.expire();
  assert.match(f.ask('can i skip file 1?').status,/expired/);
  const g=await setup(entries),n=g.views.length;
  g.revoke();g.reader.handle('why file 1?');
  assert.equal(g.views.length,n);
});

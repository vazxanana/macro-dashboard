import test from 'node:test';
import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
const {sourceReader}=createRequire(import.meta.url)('../assets/pet-tasks.js');

async function session(tie=false,extra=false){
  let now=10,allowed=true;
  const views=[],calls=[];
  const reader=sourceReader({
    clock:()=>now,allowed:()=>allowed,storage:()=>({getItem:()=>null}),paint:v=>views.push(v),
    lookup:async body=>{
      calls.push(body);
      return {references:[
        ['Alpha.pdf','Gold entry note.'],
        ['Beta.pdf',tie?'Gold entry rules.':'Gold entry examples for the opening session.'],
        ['Core.pdf','Gold stop loss and take profit.'],
        ['Core.pdf','Gold weekly review.'],
        ...(extra?[['Third.pdf','Gold entry details and examples.']]:[])
      ].map(([file,excerpt],i)=>({file,excerpt,offset:1+100*i}))};
    }
  });
  reader.handle('search my notes for gold');
  await new Promise(resolve=>setImmediate(resolve));
  const ask=q=>{assert.equal(reader.handle(q),true,q);return views.at(-1);};
  const original=ask('trade plan checklist');ask('fewest files');
  const button=label=>views.at(-1).controls.find(c=>c.label===label);
  return {views,ask,original,button,calls,expire(){now+=300001;},revoke(){allowed=false;}};
}

test('rank actual cited excerpt lengths, ignoring uncited neighbours and counting each passage once',async()=>{
  const f=await session();
  f.button('Reading time').run();
  const v=f.views.at(-1);
  assert.match(v.status,/200 words per minute/);
  assert.match(v.status,/9 words · 3 s[\s\S]*13 words · 4 s/);
  assert.equal(v.rows.length,3);
  assert.ok(v.rows.every(r=>!r.excerpt.includes('weekly review')));
  const ids=v.rows.map(r=>f.original.rows.findIndex(x=>x.excerpt===r.excerpt)+1);
  assert.ok(ids.every(n=>v.status.includes('Passage '+n+' (')));
  const selected=f.ask('open the quickest reading option');
  assert.deepEqual(selected.rows.map(x=>x.file).sort(),['Alpha.pdf','Core.pdf']);
  assert.match(f.ask('how long will this option take at 60 wpm?').status,/9 words · 9 s/);
  assert.equal(f.calls.length,1);
});

test('budget boundary, custom rate, and tie handling do not silently choose a winner',async()=>{
  const f=await session(true);
  assert.match(f.ask('what can i read in 2 seconds?').status,/No complete option fits/);
  assert.match(f.ask('what can i read in 3 seconds?').status,/Within 3 seconds — Option 1, Option 2/);
  assert.match(f.ask('open the fastest option').status,/Tied for fewest words/);
  assert.match(f.ask('reading time for option 1 at 0 wpm').status,/Choose a reading speed/);
  assert.match(f.ask('reading time for option two at 120 words per minute').status,/9 words · 5 s/);
});

test('a pair and an omitted-file list constrain which recommendations can be timed',async()=>{
  const f=await session(false,true);
  f.ask('compare options 1 and 2');
  assert.match(f.ask('word count for option 3').status,/Choose a displayed option/);
  f.ask('back to reading options');
  f.ask('can i skip file Alpha.pdf?');
  const v=f.ask('compare reading times');
  const n=f.original.rows.findIndex(x=>x.file==='Alpha.pdf')+1;
  assert.ok(!v.status.includes('Passage '+n+' ('));
  assert.ok(v.rows.every(x=>x.file!=='Alpha.pdf'));
});

test('timing controls cannot reopen old or revoked text and stale commands expire',async()=>{
  const f=await session(),old=f.button('Reading time');
  old.run();
  const current=f.button('Reading time'),count=f.views.length;
  old.run();assert.equal(f.views.length,count);
  f.revoke();current.run();assert.equal(f.views.length,count);
  const g=await session();g.expire();
  assert.match(g.ask('compare reading times').status,/expired/);
});

import {test} from 'node:test';
import assert from 'node:assert/strict';
import T from '../assets/pet-tasks.js';

function shared(){
  const data=new Map();
  let interrupt,clock=new Date(2026,11,1,12).getTime();
  const store=()=>({
    getItem(key){
      const previous=data.get(key);
      // A different document finishes writing after this tab took its snapshot.
      if(interrupt&&previous?.includes('Read chapter')){
        const callback=interrupt;interrupt=null;callback();
      }
      return previous;
    },
    setItem:(k,v)=>data.set(k,v),removeItem:k=>data.delete(k)
  });
  const tab=()=>T.brain('member',store,store,()=>clock);
  const a=tab(),b=tab();
  for(const q of ['learn my habits','enable goal coaching','my goal is Read','add step for goal 1 Read chapter',
    'confirm step change for goal 1','enable step reminders for goal 1','enable due goal reviews'])a.respond(q);
  const race=fn=>{interrupt=fn};
  const ask=q=>{const r=a.respond(q);assert.equal(r?.private,true);return r.text};
  const next=()=>ask('review due goal work');
  return {a,b,ask,next,race,tomorrow:()=>{clock+=86400000}};
}
test('overlapping recap reads consume only one goal invitation across tabs',()=>{
  const {a,b,race,tomorrow}=shared();
  race(()=>assert.match(b.recap(true),/review due goal work/));
  assert.doesNotMatch(a.recap(true),/review due goal work/);
  assert.doesNotMatch(b.recap(true),/review due goal work/);
  tomorrow();
  assert.match(a.recap(true),/review due goal work/);
});
for(const mode of ['preview','delivery','review','reason','suppress']){
  test('a concurrent greeting opt-out wins during '+mode,()=>{
    const {a,b,ask,next,race}=shared();
    assert.match(next(),/Read chapter/);
    race(()=>assert.match(b.respond('hide personal greeting').text,/hidden/));
    const result=mode==='review'?next():mode==='reason'?ask('why this due step'):
      mode==='suppress'?ask('suppress this due step'):a.recap(true,mode==='preview');
    assert.doesNotMatch(result,/Read chapter|review due goal work”|Scheduled rehearsals|Suppressed/);
    assert.match(next(),/quiet/);
    b.respond('show personal greeting');
    assert.match(next(),/Read chapter/);
    assert.match(a.recap(true),/review due goal work/);
  });
}
test('a newer private mode supersedes an older named automatic recap',()=>{
  const {a,b,race}=shared();
  b.respond('disable due goal reviews');
  race(()=>b.respond('enable due goal reviews'));
  assert.equal(a.recap(true),'');
  assert.match(a.recap(true),/review due goal work/);
});
test('a concurrent suppression cannot be overwritten by a pending reminder',()=>{
  const {a,b,next,race}=shared();
  b.respond('review due goal work');
  race(()=>assert.match(b.respond('suppress this due step').text,/Suppressed/));
  assert.equal(a.recap(true),'');
  assert.match(next(),/No eligible/);
});

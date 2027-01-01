import test from 'node:test';
import assert from 'node:assert/strict';
import P from '../assets/saturn-proactive.js';

const key='aureum.saturn.proactive.v1:alice',weekly='only mention this once a week on this market';
function fixture(){
  const f={now:new Date(2026,4,4,12).getTime(),reads:0,current:true};
  const disk=new Map([['ms-acct','{"u":"alice"}']]);
  const env={u:'alice',now:()=>f.now,desk:{key:x=>x,name:x=>x},
    world:{alerts:()=>[],lines:()=>[],events:()=>[],journal:async()=>{
      f.reads++;
      await f.wait?.();
      return ['xau','nas100'].map(symbol=>({symbol,closedAt:new Date(f.now-60000).toISOString(),lesson:'private words',id:symbol+f.now}));
    }},
    store:()=>({getItem:k=>disk.get(k)??null,setItem(k,v){if(f.fail)throw Error();disk.set(k,v);}})};
  const p=P.create(env);
  f.state=()=>JSON.parse(disk.get(key));
  f.write=s=>disk.set(key,JSON.stringify(s));
  f.signOut=()=>disk.delete('ms-acct');
  f.advance=d=>f.now+=d*86400000;
  f.send=(market='xau')=>p.suggest({market,sameChart:()=>f.current});
  f.ask=q=>p.heard(q)?.text||'';
  return f;
}
test('only direct requests persist spacing and repeated feedback does not silently extend its deadline',async()=>{
  const f=fixture();
  assert.equal(f.ask('too often'),'');
  assert.match(await f.send(),/too often/);
  const before=f.state();
  assert.match(f.ask('too often'),/every 3 days/);
  assert.match(f.ask(weekly+'?'),/Preview only/);
  assert.match(f.ask('only mention this every 40 days on this market'),/2 to 30/);
  assert.deepEqual(f.state(),before);
  assert.match(f.ask(weekly),/journal remarks on xau.*7 calendar days/);
  const saved=f.state();
  f.now+=5000;
  assert.match(f.ask(weekly),/Nothing changed/);
  assert.deepEqual(f.state(),saved);
  assert.match(f.ask('too often'),/every 14 days/);
  assert.deepEqual(Object.keys(saved.marketSpacing[0]).sort(),['at','days','kind','last','market']);
  assert.doesNotMatch(JSON.stringify(saved),/private words/);
});
test('skip spaced source reads on the same market, keep other markets eligible and restart on delivery',async()=>{
  const f=fixture();await f.send();f.ask(weekly);
  const at=f.state().marketSpacing[0].at;
  f.advance(1);
  assert.equal(await f.send(),'');
  assert.equal(f.reads,1);
  assert.match(f.ask('why no journal remarks?'),/more time between/);
  assert.match(await f.send('nas100'),/private words/);
  f.advance(6);
  assert.match(await f.send(),/private words/);
  assert.equal(f.state().marketSpacing[0].at,at);
  f.advance(1);
  assert.equal(await f.send(),'');
  assert.match(f.ask('show market spacing'),/6 more local days/);
  f.advance(22);
  assert.match(f.ask('show market spacing'),/No active/);
  assert.match(await f.send(),/private words/);
});
test('corrections and undo preserve priority, history and topic settings',async()=>{
  const f=fixture();await f.send();
  f.ask('less like this');
  const s=f.state();
  f.ask('space these suggestions fourteen days apart on this chart');
  assert.equal(f.state().marketSpacing[0].days,14);
  f.ask(weekly);
  assert.match(f.ask('undo spacing'),/Undid/);
  assert.deepEqual(f.state(),s);
  f.ask(weekly);
  f.ask('clear spacing for this suggestion');
  assert.deepEqual(f.state(),s);
  f.ask(weekly);
  assert.match(f.ask('clear all market spacing?'),/would clear 1/);
  f.ask('clear all market spacing');
  assert.deepEqual(f.state(),s);
});
test('reject stale feedback, cross-tab changes, wrong accounts and failed writes',async()=>{
  const f=fixture();await f.send();
  f.fail=true;
  assert.match(f.ask(weekly),/couldn’t save/);
  f.fail=false;f.ask(weekly);
  const updated=f.state();updated.marketSpacing[0].days=10;f.write(updated);
  assert.match(f.ask('undo spacing'),/changed or expired/);
  f.current=false;
  assert.match(f.ask(weekly),/need a recent/);
  f.signOut();
  assert.match(f.ask('show market spacing'),/Sign back in/);
  assert.deepEqual(f.state(),updated);
});
test('a concurrent spacing edit while journal data loads prevents stale delivery',async()=>{
  const f=fixture();await f.send();f.advance(1);
  f.wait=()=>{
    const s=f.state();
    s.marketSpacing=[{kind:'journal',market:'xau',days:4,last:s.day,at:f.now}];
    f.write(s);
  };
  assert.equal(await f.send(),'');
  assert.match(f.ask('show market spacing'),/3 more local days/);
});

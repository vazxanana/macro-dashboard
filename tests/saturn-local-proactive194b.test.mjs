import test from 'node:test';
import assert from 'node:assert/strict';
import P from '../assets/saturn-proactive.js';

const key='aureum.saturn.proactive.v1:alice',day=86400000;
function fixture(){
  let now=new Date(2026,4,4,12).getTime();
  const today=Date.UTC(2026,4,4)/day;
  const f={today};
  const marketSpacing=['xau','nas100','uk100','de40','eurusd','gbpusd'].map((market,i)=>({
    market,kind:['journal','alert','news'][i%3],days:7,at:now-10*day,last:today-(i===1?9:3)
  }));
  const disk=new Map([['ms-acct','{"u":"alice"}'],[key,JSON.stringify({day:today,marketSpacing,off:{journal:true},
    told:{'pattern:xau':today},topicCaps:{journal:[1,7]},quiet:true})]]);
  const p=P.create({u:'alice',now:()=>now,desk:{key:x=>x,name:x=>x},
    store:()=>({getItem:k=>disk.get(k)??null,setItem(k,v){if(f.fail)throw Error();disk.set(k,v);}}),
    world:{alerts:()=>[],lines:()=>[],journal:()=>assert.fail('settings must not fetch journal content')}});
  return Object.assign(f,{ask:q=>p.heard(q)?.text||'',read:()=>JSON.parse(disk.get(key)),write:s=>disk.set(key,JSON.stringify(s)),
    advance:n=>now+=n,leave:()=>p.leaveTopic(),signOut:()=>disk.delete('ms-acct')});
}
test('review spacing without a fresh prompt, with other limits and available filters',()=>{
  const f=fixture(),before=f.read();
  assert.match(f.ask('show market spacing'),/1\. journal remarks on xau.*4 more local days.*Page 1 of 2/s);
  assert.match(f.ask('explain spacing one'),/Unprompted remarks are off.*disabled.*daily slot.*1 used.*No reminder/s);
  assert.match(f.ask('show available market spacing'),/1\. price alert remarks on nas100.*allows it today/);
  assert.doesNotMatch(f.ask('show blocked market spacing'),/nas100/);
  assert.doesNotMatch(f.ask('show journal market spacing'),/price alert|release remarks/);
  assert.deepEqual(f.read(),before);
});
test('restrict numbers to displayed page, preview and change only that rule',()=>{
  const f=fixture(),before=f.read();
  f.ask('show market spacing');
  assert.match(f.ask('remove spacing 6'),/displayed spacing page/);
  assert.match(f.ask('next spacing page'),/6\. release remarks on gbpusd/);
  assert.match(f.ask('set spacing 1 to 3 days'),/displayed spacing page/);
  assert.match(f.ask('preview spacing 6 to 2 days'),/Preview only.*7 → 2.*allows it today/);
  assert.match(f.ask('remove spacing 6?'),/Preview only/);
  assert.deepEqual(f.read(),before);
  f.ask('set spacing 6 to 2 days');
  const after=f.read();
  assert.deepEqual(after.marketSpacing[5],{...before.marketSpacing[5],days:2});
  assert.deepEqual(after.marketSpacing.slice(0,5),before.marketSpacing.slice(0,5));
  assert.match(f.ask('undo spacing edit'),/Restored/);
  assert.deepEqual(f.read(),before);
});
test('removing a filtered rule renumbers that list and undo restores hidden items too',()=>{
  const f=fixture(),before=f.read();
  assert.match(f.ask('show news market spacing'),/1\. release remarks on uk100.*2\. release remarks on gbpusd/s);
  assert.match(f.ask('remove spacing one'),/1\. release remarks on gbpusd/);
  assert.deepEqual(f.read().marketSpacing,before.marketSpacing.filter(r=>r.market!=='uk100'));
  assert.match(f.ask('undo spacing edit?'),/Preview only/);
  assert.equal(f.read().marketSpacing.length,5);
  f.ask('undo spacing edit');
  assert.deepEqual(f.read(),before);
});
test('reject expired references, topic changes and concurrent edits',()=>{
  for(const interrupt of [f=>f.leave(),f=>f.ask('what is the weather'),f=>f.advance(120000),
    f=>{const s=f.read();s.marketSpacing.reverse();f.write(s);}]){
    const f=fixture();f.ask('show market spacing');interrupt(f);
    const before=f.read();
    assert.match(f.ask('remove spacing 1'),/confirm the current numbers/);
    assert.deepEqual(f.read(),before);
  }
});
test('invalid intervals and storage failures keep the original rule and selection',()=>{
  const f=fixture(),before=f.read();
  f.ask('show market spacing');
  assert.match(f.ask('change spacing one to 31 days'),/2 to 30/);
  f.fail=true;
  assert.match(f.ask('set spacing one to fourteen days'),/couldn’t save/);
  assert.deepEqual(f.read(),before);
  f.fail=false;
  assert.match(f.ask('set spacing one to fourteen days'),/Saved.*7 → 14/);
  f.signOut();
  assert.match(f.ask('undo spacing edit'),/Sign back in/);
});
test('distinguish a rule expiring before the next possible opening',()=>{
  const f=fixture(),s=f.read();
  s.marketSpacing[0].at-=19*day;
  f.write(s);
  assert.match(f.ask('show journal market spacing'),/expires before the next spacing window/);
});

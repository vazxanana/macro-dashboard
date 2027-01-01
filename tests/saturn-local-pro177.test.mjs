import test from 'node:test';
import assert from 'node:assert/strict';
import P from '../assets/saturn-proactive.js';

function fixture(plans){
 let time=new Date(2026,5,4,11).getTime(),reads=0,fail=false;
 const disk=new Map([['ms-acct','{"u":"alice"}']]);
 const row=(i,plan)=>({id:i,symbol:'gold',plan,closedAt:new Date(time-i*60000).toISOString()});
 const entries=plans.map((plan,i)=>row(i+1,plan));
 const store=()=>({getItem:k=>disk.get(k),setItem:(k,v)=>{if(fail)throw Error();disk.set(k,v);}});
 const world={alerts:()=>[],events:()=>[],lines:()=>[],journal(){reads++;return entries;}};
 const create=()=>P.create({u:'alice',now:()=>time,store,desk:{key:k=>k,name:k=>k},world});
 return {entries,create,c:create(),row,disk,reads:()=>reads,week(){time+=8*86400000;},fail(){fail=true;}};
}
const suggest=(c,market='gold')=>c.suggest({market});
const missed=['no','no','no','no','no'];
test('a disputed duplicate cannot complete a pattern in either input order',async()=>{
 for(const reverse of [true,false]){
  const f=fixture(['no','no','no']);
  f.entries.push({...f.entries[0],plan:'yes'});
  if(reverse)f.entries.reverse();
  assert.equal(await suggest(f.c),'');
  assert.match(f.c.heard('why no journal remarks').text,/inconsistent copies/);
  assert.equal(f.reads(),1);
 }
});
test('independent mood evidence survives a duplicate plan conflict',async()=>{
 const f=fixture(['no','no','no']);
 f.entries.forEach(e=>e.mood='tired');
 f.entries.push({...f.entries[0],plan:'yes'});
 assert.match(await suggest(f.c),/marked “tired”/);
 assert.match(f.c.heard('which trades').text,/Copies of an entry/);
 assert.equal(f.entries[0].plan,'no');
});
test('different marks tied across fifth and tenth boundaries cannot create spurious comparisons',async()=>{
 const f=fixture(['yes','yes','no','no','no','yes']);
 f.entries[5].closedAt=f.entries[4].closedAt;
 assert.equal(await suggest(f.c),'');
 assert.match(f.c.heard('why no journal remarks').text,/latest-five cutoff/);
 const g=fixture([...missed,...missed,'yes']);
 g.entries[10].closedAt=g.entries[9].closedAt;
 assert.match(await suggest(g.c),/5 of your last 5/);
 assert.match(g.c.heard('am I improving').text,/need two groups/);
});
test('simultaneous latest trades cannot supply an arbitrary lesson',async()=>{
 const f=fixture(['yes','yes']);
 f.entries[0].lesson='pause first';
 f.entries[1].closedAt=f.entries[0].closedAt;
 assert.equal(await suggest(f.c),'');
 assert.match(f.c.heard('why no journal remarks').text,/share the latest close/);
});
test('explain amended preferences without changing the historical choice',async()=>{
 const f=fixture([]);
 await suggest(f.c);
 f.disk.set('aureum.saturn.proactive.v1:alice',JSON.stringify({first:'journal',off:{journal:true,alert:true}}));
 assert.match(f.c.heard('why no journal remarks').text,/preferences have changed.*Current order — journal.*next topic by settings is release/);
 assert.equal(f.reads(),1);
});

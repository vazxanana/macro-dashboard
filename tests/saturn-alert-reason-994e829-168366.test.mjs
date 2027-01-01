import test from 'node:test';
import assert from 'node:assert/strict';
import proactive from '../assets/saturn-proactive.js';

const key='aureum.saturn.proactive.v1:alice';
function rig(){
 const disk=new Map([['ms-acct','{"u":"alice"}']]);
 const row={id:'private-id',u:'alice',k:'xau',p:105,d:'a',active:true,muted:false};
 const s={now:Date.UTC(2026,4,5,12),rows:[row],lines:[],reads:0,writes:0};
 const quote={close:100,time:s.now/1000-30};
 const world={
  alerts:()=>[],lines:()=>s.lines,events:()=>[],journal:()=>[],
  accountAlerts:()=>({u:'alice',alerts:s.rows}),
  candles(k,tf){
   s.reads++;
   return tf==='1m'?[quote]:Array(10).fill({high:120,low:80});
  }
 };
 const store=()=>({getItem:k=>disk.get(k)??null,setItem:(k,v)=>{s.writes++;disk.set(k,v);}});
 const create=()=>proactive.create({u:'alice',now:()=>s.now,world,store,desk:{key:k=>k,name:()=> 'Gold'}});
 const c=create();
 return {s,c,row,world,disk,quote,create,send:()=>c.suggest({market:'xau'}),ask:q=>c.heard(q)};
}

test('explain only the delivered winner with the original evidence, without writes or quote reads',async()=>{
 const {s,disk,row,quote,create,send,ask}=rig();
 assert.equal(ask('why this alert?'),null);
 s.rows.push({...row,id:'other',p:94,d:'b'});
 assert.match(await send(),/alert at 105/);
 const before=[...disk],writes=s.writes;
 quote.close=104;
 s.rows.push({...row,id:'new',p:101});
 for(const q of ['Why this alert?', 'Why now?', 'Explain that price alert.', 'How close was it?', 'What’s the gap?', 'why that']){
  const {text}=ask(q);
  assert.match(text,/Gold.*100\.0.*5\.0 below your price alert at 105\.0/);
  assert.match(text,/quarter.*40\.0.*9 days.*percentage/);
  assert.doesNotMatch(text,/alice|private-id|101|104|94/);
 }
 assert.equal(s.reads,2);
 assert.equal(s.writes,writes);
 assert.deepEqual([...disk],before);
 assert.equal(create().heard('why this alert?'),null);
});

test('a claimed line explains the correct side and cannot survive removal',async()=>{
 const {s,send,ask}=rig();
 s.rows=[];
 s.lines.push({u:'alice',k:'xau',p:98});
 assert.match(await send(),/chart line/);
 assert.match(ask('why did you alert me now?').text,/2\.0 above .*chart line at 98/);
 s.lines=[];
 assert.equal(ask('why this alert?'),null);
});

test('old and new why forms reject changed, fired, foreign or unavailable sources',async()=>{
 for(const q of ['why that','why this alert?'])for(const patch of [
  {id:'replacement'},{p:106},{d:'b'},{u:'bob'},{k:'btc'},{fired:true},{muted:true},{active:false},{paused:true},null
 ]){
  const {s,row,send,ask}=rig();
  assert.ok(await send());
  s.rows=patch?[{...row,...patch}]:[];
  assert.equal(ask(q),null);
  s.rows=[row];
  assert.equal(ask(q),null);
 }
});

test('release, quote expiry, rollback, opt-out, persisted mute and identity changes revoke context',async()=>{
 for(const invalidate of [
  r=>r.c.release(),r=>{r.s.now+=570000;r.quote.time=r.s.now/1000;},r=>r.s.now+=600000,r=>r.s.now--,
  r=>r.ask('not helpful'),r=>r.ask('stop volunteering'),r=>r.disk.delete(key),
  r=>r.disk.set('ms-acct','{"u":"bob"}'),r=>r.disk.delete('ms-acct'),
  ...[{muted:true},{quiet:true},{off:{alert:true}}].map(p=>r=>r.disk.set(key,JSON.stringify({...JSON.parse(r.disk.get(key)),...p})))
 ]){
  const r=rig();
  assert.ok(await r.send());
  invalidate(r);
  assert.equal(r.ask('why now?'),null);
  assert.equal(r.ask('why that'),null);
 }
});

test('unrelated turns, compound commands and non-alert remarks never supply an alert explanation',async()=>{
 for(const q of ['why this alert and delete it?', 'set an alert', 'why did gold move?', 'why this alert?'.repeat(12)]){
  const {send,ask}=rig();
  assert.ok(await send());
  assert.equal(ask(q),null);
  assert.equal(ask('why this alert?'),null);
 }
 const {world,s,send,ask}=rig();
 s.rows=[];
 world.events=()=>[{key:'USD|CPI',at:new Date(s.now+7200000).toISOString()}];
 assert.match(await send(),/CPI/);
 assert.match(ask('why that').text,/calendar/);
 assert.equal(ask('why this alert?'),null);
});

test('release while a suggestion is pending cannot restore an undelivered reason',async()=>{
 const {c,send,ask,s}=rig();
 const pending=send();
 c.release();
 assert.equal(await pending,'');
 assert.equal(ask('why this alert?'),null);
 assert.equal(s.writes,0);
});

test('observed mute or account switch cannot revive a prior reason after restoration',async()=>{
 for(const change of ['mute','switch']){
  const {disk,send,ask}=rig();
  assert.ok(await send());
  const saved=new Map(disk);
  if(change==='mute')disk.set(key,JSON.stringify({...JSON.parse(disk.get(key)),muted:true}));
  else disk.set('ms-acct','{"u":"bob"}');
  assert.equal(await send(),'');
  for(const [k,v] of saved)disk.set(k,v);
  assert.equal(ask('why that'),null);
 }
});

import {test} from 'node:test';
import assert from 'node:assert/strict';
import tasks from '../assets/pet-tasks.js';

const review='review chart pattern',forget='forget this chart pattern',teach='set pattern reminder to read my plan';
function page(){
  const data=new Map(),store=()=>({getItem:k=>data.get(k),setItem:(k,v)=>{
    if(p.block)throw Error('storage unavailable');
    data.set(k,v);
  },removeItem:k=>data.delete(k)});
  const p={time:new Date(2026,0,1,12).getTime()};
  let brain;
  p.reload=()=>{brain=tasks.brain('member',store,store,()=>p.time)};
  p.reload();
  p.ask=q=>brain.respond(q);
  p.resetConversation=()=>brain.remember(null);
  p.open=(frame='1h',ok=true)=>brain.observe([{do:'chart',market:'xau',frame}],{ok});
  p.next=()=>{p.time+=86400000};
  p.train=(n=3,frame='1h',extra=false)=>{
    for(let i=0;i<n;i++){
      p.open(frame);
      p.ask('log mistake '+(i%2?'RUSH':'rush'));
      if(extra)p.ask('log mistake drift');
      p.next();
    }
  };
  p.ask('learn my habits');
  p.enable=()=>p.ask('enable chart pattern suggestions');
  return p;
}

test('opt-in discovery keeps labels private and teaches the existing reminder only after review',()=>{
  const p=page();p.train();
  assert.equal(p.open(),undefined);
  p.next();p.enable();p.reload();
  assert.equal(p.open('1h',false),undefined);
  const hint=p.open();
  assert.match(hint,/review chart pattern/);
  assert.doesNotMatch(hint,/rush/i);
  assert.match(p.ask(teach).text,/review chart pattern/);
  const r=p.ask(review);
  assert.equal(r.private,true);
  assert.match(r.text,/rush.*3 of 4.*1h.*forget this chart pattern/i);
  assert.match(p.ask(teach).text,/read my plan/);
  assert.match(p.ask(teach).text,/No current/);
  p.reload();
  assert.match(p.ask('log mistake rush').text,/Your reminder.*read my plan/);
  p.next();assert.equal(p.open(),undefined);
});

test('forget resets just this chart across reloads while retaining logs and allowing fresh learning',()=>{
  const p=page();p.enable();p.train();p.train(3,'4h');
  // Add comparison days without a mistake so neither interval has an equal baseline.
  for(const frame of ['15m','15m']){p.open(frame);p.next()}
  p.open();assert.match(p.ask(forget).text,/review chart pattern/);
  p.ask(review);
  p.block=true;assert.match(p.ask(forget).text,/couldn’t save/);
  p.block=false;assert.match(p.ask(forget).text,/Reset/);
  p.reload();assert.match(p.ask('show mistakes').text,/rush/i);
  p.next();assert.equal(p.open(),undefined);
  assert.match(p.open('4h'),/review chart pattern/);
  p.next();p.train();assert.match(p.open(),/review chart pattern/);
});

test('ambiguous, sparse, expired and non-specific evidence stays silent',()=>{
  for(const mode of ['tie','few','expired','baseline','paused','disabled','half']){
    const p=page();p.enable();
    p.train(mode==='few'?2:3,'1h',mode==='tie');
    if(mode==='baseline')p.train(3,'4h');
    if(mode==='expired')p.time+=30*86400000;
    if(mode==='paused'){p.ask('when I rush, remind me to wait');p.ask('pause response 1')}
    if(mode==='disabled')p.ask('disable chart pattern suggestions');
    if(mode==='half')for(let i=0;i<3;i++){p.open();p.next()}
    assert.equal(p.open(),undefined,mode);
  }
});

test('review does not authorize stale edits after expiry, navigation, privacy changes or altered evidence',()=>{
  for(const change of [p=>p.time+=120000,p=>p.open('4h'),p=>p.ask('pause learning'),
    p=>p.ask('forget mistakes'),p=>p.ask('log mistake rush'),p=>p.ask('disable chart pattern suggestions')]){
    const p=page();p.enable();p.train();p.open();
    assert.match(p.ask(review).text,/3 of 3/);
    change(p);
    assert.match(p.ask(teach).text,/No current/);
  }
});

test('named reset after expiry requires an exact chart and leaves other learning enabled',()=>{
  const p=page();p.enable();p.train();p.open();p.time+=120000;
  assert.match(p.ask('forget chart pattern for gold').text,/Specify/);
  assert.match(p.ask('forget chart pattern for gold 1h').text,/Reset/);
  p.next();assert.equal(p.open(),undefined);
  assert.match(p.ask('show habits').text,/Learning is on/);
});

test('quiet settings and a saved reminder take priority over new discovery',()=>{
  const p=page();p.enable();p.train(3,'1h',true);
  p.ask('when I drift, remind me to pause');
  p.ask('enable chart mistake reminders');
  assert.match(p.open(),/review chart reminder/);
  p.next();p.ask('use planning only recaps');
  assert.equal(p.open(),undefined);
  p.next();p.ask('include personal recap topics');
  p.ask('disable chart mistake reminders');
  assert.match(p.open(),/review chart pattern/);
  assert.match(p.ask(review).text,/rush/i);
});

for(const [event,change] of [
 ['a new conversation',p=>p.resetConversation()],
 ['pause then resume',p=>{p.ask('pause learning');p.ask('learn my habits');}],
 ['private recap restriction then restore',p=>{p.ask('use planning only recaps');p.ask('include personal recap topics');}]
])test('a reviewed pattern cannot cross '+event,()=>{
 const p=page();p.enable();p.train();p.open();
 assert.match(p.ask(review).text,/3 of 3/);
 change(p);
 for(const command of [teach,review,forget]){
  const result=p.ask(command);
  assert.match(result.text,/No current/);
  assert.doesNotMatch(result.text,/rush/i);
 }
});

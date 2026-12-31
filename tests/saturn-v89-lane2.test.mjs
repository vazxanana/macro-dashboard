import {test} from 'node:test';
import assert from 'node:assert/strict';
import {talk35} from './helpers/talk.mjs';

const pair='Compare RSI and ATR';
async function session(t){
 const chart={ready:true,market:'xau',frame:'1h',layout:1,activeChart:1};
 let now=100000,hold,waiting,late;
 const lines=[];
 const p=await talk35(false,{speechChart:()=>chart,setup(w){
  w.Date=class extends Date{static now(){return now;}};
  w.SpeechSynthesisUtterance=class{constructor(text){this.text=text;}};
  w.speechSynthesis={getVoices:()=>[{localService:true,voiceURI:'test',lang:'en-US'}],cancel(){},
   speak(u){
    lines.push({text:u.text,rate:u.rate});
    if(lines.length===hold){
     late={start:u.onstart,end:u.onend};
     if(!waiting)u.onstart();
    }else{u.onstart();u.onend();}
   }};
 }});
 t.after(()=>p.live.dispose());
 await p.voice('Use fast local voice');
 async function ask(q,stop=0,silent=false){
  hold=stop;waiting=silent;lines.length=0;
  const n=p.requests.length;
  await p.voice(q);
  assert.equal(p.requests.length,n+1,q);assert.deepEqual(p.asked,[],q);
  if(stop)assert.equal(lines.length,stop,q);
  return lines.map(line=>line.text);
 }
 return {ask,chart,lines,late:()=>late,advance:ms=>{now+=ms;}};
}
test('back one item and resume the other item without a duplicated line',async t=>{
 const s=await session(t);
 const first=await s.ask(pair,3),late=s.late();
 assert.deepEqual(await s.ask('back up one'),first.slice(0,2));
 late.start();late.end();assert.equal(s.lines.length,2);
 const rest=await s.ask('resume from there');
 assert.equal(rest.length,2);assert.equal(rest[0],first[2]);assert.match(rest[1],/size of price moves/i);
 assert.match((await s.ask('resume from there')).join(' '),/finished/i);
});
test('resume starts at the interrupted sentence, excluding the completed title',async t=>{
 const s=await session(t);
 const first=await s.ask(pair,2);
 const rest=await s.ask('continue from there');
 assert.equal(rest.length,3);assert.equal(rest[0],first[1]);assert.doesNotMatch(rest.join(' '),/relative strength/i);
});
test('skip while the next title is still silent uses the last heard position',async t=>{
 const s=await session(t);
 const first=await s.ask(pair,3,true),late=s.late();
 const rest=await s.ask('Skip to the next one');
 assert.equal(rest.length,2);assert.equal(rest[0],first[2]);
 late.start();late.end();assert.equal(s.lines.length,2);
 assert.match((await s.ask('just the name')).join(' '),/average true range/i);
});
test('drawing controls stop at both ends and never wrap',async t=>{
 const s=await session(t);
 const [first]=await s.ask('Compare supply and demand',1);
 assert.match((await s.ask('back up one')).join(' '),/no earlier/i);
 const [second]=await s.ask('skip to the next one');assert.match(second,/demand/i);
 assert.match((await s.ask('skip to the next one')).join(' '),/no next/i);
 assert.deepEqual(await s.ask('go back one'),[first]);
 assert.deepEqual(await s.ask('resume from there'),[second]);
});
test('slower example replay affects only that example, then returns to normal speed',async t=>{
 const s=await session(t);
 await s.ask(pair);
 const original=await s.ask('Walk me through an example of each of them',2);
 const late=s.late();
 assert.deepEqual(await s.ask('Repeat that example slower'),original);
 assert.deepEqual(s.lines.map(l=>l.rate),[.9,.9]);
 late.end();assert.equal(s.lines.length,2);
 const rest=await s.ask('resume from there');
 assert.equal(rest.length,2);assert.match(rest.join(' '),/larger typical ranges/i);
 assert.deepEqual(s.lines.map(l=>l.rate),[1,1]);
});
test('a short single example repeats once and cannot spill into a prior comparison',async t=>{
 const s=await session(t);
 await s.ask(pair);await s.ask('the second one');
 const example=await s.ask('Quick example');
 assert.deepEqual(await s.ask('Repeat that example more slowly'),example);
 assert.equal(s.lines[0].rate,.9);
 assert.match((await s.ask('resume from there')).join(' '),/finished/i);
 assert.equal(s.lines[0].rate,1);
});
test('a spoken example request cannot substitute a definition',async t=>{
 const s=await session(t);await s.ask(pair,1);
 assert.match((await s.ask('repeat that example slower')).join(' '),/not given an example/i);
 assert.equal(s.lines[0].rate,1);
});
test('stop invalidates the segment and its delayed completion',async t=>{
 const s=await session(t);await s.ask(pair,1);
 await s.ask('skip to the next one',1);
 const late=s.late();
 assert.deepEqual(await s.ask('stop'),[]);late.end();assert.deepEqual(s.lines,[]);
 for(const q of ['back up one','repeat that example slower','skip to the next one'])
  assert.match((await s.ask(q)).join(' '),/no active comparison/i);
});
for(const stale of ['chart','deadline']){
 test(stale+' prevents stale comparison navigation',async t=>{
  const s=await session(t);await s.ask(pair,3);
  if(stale==='chart')s.chart.frame='4h';else s.advance(30000);
  assert.match((await s.ask('back up one')).join(' '),/again on this chart/i);
 });
}
test('a mixed playback and deletion transcript never dispatches',async t=>{
 const s=await session(t);await s.ask(pair,2);
 assert.match((await s.ask('skip to the next one and delete all drawings')).join(' '),/one playback instruction/i);
});
test('noise recovery preserves the current side during a second interruption',async t=>{
 const s=await session(t);
 const first=await s.ask(pair,2);
 const replay=await s.ask(first[1],2);
 assert.equal(replay[0],first[1]);
 assert.deepEqual(await s.ask('back up one'),first);
});
for(const initial of [9,10,11]){
 test('selected voice restores pace after synchronous example completion at '+initial/10,async t=>{
  const chart={ready:true,market:'xau',frame:'1h',layout:1,activeChart:1};
  const calls=[];
  let speed=initial;
  const player={rate:()=>speed/10,quiet(){},pace(step){
   if(speed+step<9||speed+step>11)return false;
   speed+=step;return true;
  },aloud(text,done){calls.push([text,speed]);done(true);return true;}};
  const p=await talk35(false,{speechChart:()=>chart,player});t.after(()=>p.live.dispose());
  await p.voice(pair);await p.voice('Walk me through an example of each of them');
  const example=calls.slice(-2).map(([text])=>text);
  assert.match(example.join(' '),/larger typical ranges/i);
  calls.length=0;await p.voice('repeat that example slower');
  assert.deepEqual(calls,example.map(text=>[text,Math.max(9,initial-1)]));
  assert.equal(speed,initial);
  calls.length=0;await p.voice('back up one');
  assert.equal(calls.length,2);assert.ok(calls.every(([,pace])=>pace===initial));
  assert.deepEqual(p.asked,[]);
 });
}

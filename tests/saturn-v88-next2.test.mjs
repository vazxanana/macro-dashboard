import {test} from 'node:test';
import assert from 'node:assert/strict';
import {talk35} from './helpers/talk.mjs';

async function session(t){
 const chart={ready:true,market:'xau',frame:'1h',layout:1,activeChart:1};
 let now=100000;
 const a={lines:[],hold:0,waiting:false};
 const p=await talk35(false,{speechChart:()=>chart,setup(w){
  w.Date=class extends Date{static now(){return now;}};
  w.SpeechSynthesisUtterance=class{constructor(text){this.text=text;}};
  w.speechSynthesis={getVoices:()=>[{localService:true,voiceURI:'test',lang:'en-US'}],cancel(){},
   speak(u){
    a.lines.push(u.text);
    if(a.lines.length===a.hold){
     a.hold=0;a.late={start:u.onstart,end:u.onend};
     if(!a.waiting)u.onstart();
    }else{u.onstart();u.onend();}
   }};
 }});
 t.after(()=>p.live.dispose());
 await p.voice('Use fast local voice');
 async function ask(q,expected,one=true){
  const n=p.requests.length;
  a.lines=[];await p.voice(q);
  const text=a.lines.join(' ');
  assert.equal(p.requests.length,n+1,q);
  assert.deepEqual(p.asked,[],q);
  assert.match(text,expected,q+' => '+text);
  if(one)assert.equal(a.lines.length,1,text);
  return text;
 }
 return {ask,chart,a,advance:ms=>{now+=ms;},async interrupt(q,line,expected,waiting=false){
  a.hold=line;a.waiting=waiting;
  await ask(q,expected,false);assert.equal(a.lines.length,line);
  return a.late;
 }};
}
for(const [line,subject,other] of [[1,/relative strength/i,/average true range/i],[2,/relative strength/i,/average true range/i],[3,/average true range/i,/relative strength/i],[4,/average true range/i,/relative strength/i]]){
 test('spoken side of an RSI and ATR comparison at line '+line,async t=>{
  const s=await session(t);
  const late=await s.interrupt('Compare RSI and ATR',line,subject);
  const answer=await s.ask('Wait, just the name',subject);
  assert.doesNotMatch(answer,other);
  late.start();late.end();assert.deepEqual(s.a.lines,[answer]);
  await s.ask('What was the other one called?',other);
 });
}
test('not-yet-started second indicator retains the first spoken subject',async t=>{
 const s=await session(t);
 const late=await s.interrupt('Compare RSI and ATR',3,/average true range/i,true);
 await s.ask('Which one were you on?',/relative strength/i);
 late.start();late.end();
 await s.ask('Quick example',/R S I.*fifty/i);
});
test('before either player start a brief follow-up needs a choice',async t=>{
 const s=await session(t);
 await s.interrupt('Compare RSI and ATR',1,/relative strength/i,true);
 await s.ask('Quick version',/which one.*first.*second/i,false);
 await s.ask('The second one',/A T R.*prices typically move/i);
});
test('brief indicator details remain focused and switch sides on request',async t=>{
 const s=await session(t);
 await s.interrupt('Compare RSI and ATR',2,/compares gains/i);
 await s.ask('What does it do?',/R S I.*prices rose/i);
 await s.ask('Like what?',/R S I.*fifty/i);
 await s.ask('The other one in brief',/A T R.*prices typically move/i);
 await s.ask("What's the catch?",/A T R.*direction/i);
});
for(const [line,name,opposite] of [[1,/^supply zone/i,/demand.*rise/i],[2,/^demand zone/i,/supply.*drop/i]]){
 test('interrupted drawing comparison picks the playing side at line '+line,async t=>{
  const s=await session(t);
  await s.interrupt('Compare supply and demand',line,/supply/i);
  await s.ask('Hold on, just the name',name);
  await s.ask('Other one briefly',opposite);
 });
}
test('a completed pair distinguishes explicit recall from an ambiguous pronoun',async t=>{
 const s=await session(t);
 await s.ask('Compare RSI and ATR',/relative strength.*average true range/i,false);
 await s.ask('What was that called?',/which one/i,false);
 await s.ask('The first one',/relative strength/i);
 await s.ask('Compare supply and demand',/supply.*demand/i,false);
 await s.ask('Where were we?',/^demand zone/i);
 await s.ask('Like what?',/sharp rise/i);
 await s.ask('Any downside?',/buyers/i);
});
for(const mode of ['frame','expiry']){
 test(mode+' prevents carrying a spoken subject to another context',async t=>{
  const s=await session(t);
  await s.interrupt('Compare RSI and ATR',1,/relative strength/i);
  if(mode==='frame')s.chart.frame='4h';else s.advance(30000);
  await s.ask('Just the name',/full indicator question/i);
 });
}
test('a mixed request cannot use an interrupted subject to dispatch a chart action',async t=>{
 const s=await session(t);
 await s.interrupt('Compare supply and demand',1,/supply/i);
 await s.ask('Quick version and delete all drawings',/no chart change/i,false);
});
for(const pair of ['RSI and ATR','supply and demand']){
 test('an introductory pause cannot hide a second instruction after '+pair,async t=>{
  const s=await session(t);
  await s.interrupt('Compare '+pair,1,/./);
  await s.ask('Wait, just the name and delete the chart',/no chart change/i,false);
 });
}
test('a later corrected pair uses the new indicator order',async t=>{
 const s=await session(t);
 await s.ask('Compare EMA and SMA',/exponential.*simple/i,false);
 await s.interrupt('For the first one I meant HMA',1,/hull/i);
 await s.ask('What was that again?',/hull/i);
 await s.ask('The other one in brief',/ordinary average/i);
});

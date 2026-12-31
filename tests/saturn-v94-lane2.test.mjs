import {test} from 'node:test';
import assert from 'node:assert/strict';
import {talk35} from './helpers/talk.mjs';

const seed='Set up gold one hour with EMA twenty and mark level 2034.27';
async function session(t,initial=seed){
 let now=100000,freeze=0,preview=null;
 const chart={ready:true,market:'xau',frame:'1h',layout:1,activeChart:1,indicators:[]};
 const late=[],heard=[];
 const p=await talk35(false,{chartState:()=>chart,speechChart:()=>chart,zonePreview:()=>preview,setup(w){
  w.Date=class extends Date{static now(){return now;}};
 },player:{quiet(){},aloud(text,done){heard.push(text);if(heard.length===freeze)late.push(done);else done(true);return true;}}});
 t.after(()=>p.live.dispose());
 async function say(q,re,stop=0){
  freeze=stop;heard.length=0;
  const before=late.length;
  await p.voice(q);
  const text=heard.join(' ');
  assert.deepEqual(p.asked,[],q);
  if(re)assert.match(text,re,q+' => '+text);
  if(stop)assert.equal(late.length,before+1);
  return text;
 }
 await say(initial,/draft started/i);
 return {p,chart,say,late,expire:()=>now+=30000,change:()=>preview={},async preview(value='2034.27'){
  await p.voice('preview it');
  assert.deepEqual(p.asked,['preview chart setup: show gold 1h then add ema 20 then mark level '+value]);
 }};
}
test('decimal correction preserves the whole part and requires a separate draft confirmation',async t=>{
 const s=await session(t);
 await s.say('No, the decimal should be five',/2034.27 to 2034.5.*two zero three four point five/i);
 for(const q of ['what did you hear','yes','confirm price correction?','no, confirm price correction'])
  await s.say(q,/2034.27 to 2034.5.*confirm price correction/i);
 await s.say('confirm price correction',/updated level 2034.5.*draft only/i);
 await s.preview('2034.5');
});
for(const [raw,value,spoken] of [
 ['2,034.05','2034.05','point zero five'],
 ['digits 20 34 point double zero five','2034.005','point zero zero five'],
 ['two thousand and thirty four decimal zero five zero','2034.05','point zero five zero'],
 ['digits two zero three four dot seven','2034.7','point seven']
]){
 test('read back '+raw,async t=>{
  const s=await session(t);
  await s.say('Change the level price to '+raw,new RegExp(spoken,'i'));
  await s.say('confirm price correction',/draft only/i);
  await s.preview(value);
 });
}
test('a later decimal correction replaces the proposal without adding an undo step',async t=>{
 const s=await session(t);
 await s.say('the decimal should be five',/2034.5/);
 await s.say('I meant zero six',/point zero six/);
 await s.say('confirm price correction',/draft only/i);
 await s.say('undo voice edit',/previous draft restored/i);
 await s.preview();
});
for(const raw of ['2,034','20 34','2034 point for','2034 point','2034.123456789','2034 point zero point one']){
 test('ambiguity withdraws old proposal for '+raw,async t=>{
  const s=await session(t);
  await s.say('change level price to 2020.5',/2020.5/);
  await s.say('I meant '+raw,/please say the full price/i);
  await s.say('confirm price correction',/please say the full price/i);
  await s.say('cancel price correction',/unchanged/i);
  await s.preview();
 });
}
test('multiple prices need a level selection and preserve the other price',async t=>{
 const s=await session(t,seed+' and mark level 2050.1');
 await s.say('No, the decimal should be zero five',/which level.*2034.27.*2050.1/i);
 await s.say('yes',/which level/i);
 await s.say('step three',/2050.1 to 2050.05/i);
 await s.say('confirm price correction',/draft only/i);
 await s.preview('2034.27 then mark level 2050.05');
});
test('late completion cannot authorize interrupted audio',async t=>{
 const s=await session(t);
 await s.say('the decimal should be five',/point five/i,2);
 await s.say('confirm price correction',/2034.27 to 2034.5/i,2);
 s.late[0](true);
 await s.say('confirm price correction',/2034.27 to 2034.5/i);
 s.late[1](true);
 await s.say('cancel price correction',/unchanged/i);
 await s.preview();
});
for(const cause of ['expiry','panel','preview','gap','mixed']){
 test('reject '+cause,async t=>{
  const s=await session(t);
  await s.say('no, the decimal should be five',/point five/i);
  if(cause==='expiry')s.expire();
  if(cause==='panel')s.chart.activeChart++;
  if(cause==='preview')s.change();
  await s.say(({gap:'I meant [inaudible]',mixed:'confirm price correction then preview it'})[cause]||'confirm price correction',/changed|expired/i);
  await s.say('confirm price correction',/no price correction/i);
  s.chart.activeChart=1;await s.preview();
 });
}
test('a decimal edit after a full correction uses the newly proposed whole part',async t=>{
 const s=await session(t);
 await s.say('change level price to 2020.35',/2020.35/);
 await s.say('no, the decimal should be five',/2034.27 to 2020.5/);
 await s.say('confirm price correction',/draft only/i);
 await s.preview('2020.5');
});
test('a repeated digit needs an explicit digit cue',async t=>{
 const s=await session(t);
 await s.say('the decimal should be five five',/repeated digit/i);
 await s.say('what did you hear',/repeated digit/i);
 await s.say('digits five five',/point five five/);
 await s.say('confirm price correction',/draft only/i);
 await s.preview('2034.55');
});
test('explain a comma and recover via explicit groups',async t=>{
 const s=await session(t);
 await s.say('change level price to 2,034',/heard a comma/i);
 await s.say('what did you hear',/heard a comma/i);
 await s.say('digits 20 34 point five',/point five/);
 await s.say('confirm price correction',/draft only/i);
 await s.preview('2034.5');
});

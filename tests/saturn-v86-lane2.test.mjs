import {test} from 'node:test';
import assert from 'node:assert/strict';
import {talk35} from './helpers/talk.mjs';

async function session(t){
 const a={now:0,studio:[],device:[],starts:[],lag:620};
 const p=await talk35(false,{
  speechChart:()=>({ready:true,market:'xau',frame:'1h',layout:1,activeChart:1}),
  setup(w){
   w.atob=atob;w.performance={now:()=>a.now};
   w.SpeechSynthesisUtterance=class{constructor(text){this.text=text;}};
   w.speechSynthesis={getVoices:()=>[{localService:true,voiceURI:'test',lang:'en-US'}],cancel(){},
    speak(u){a.now+=50;a.starts.push(a.now);a.device.push(u.text);u.onstart();u.onend();}};
   const hear=w.fetch;
   w.fetch=async(url,opt)=>{
    const req=JSON.parse(opt.body);
    if(req.do!=='say')return hear(url,opt);
    a.studio.push(req.text);
    const ok={ok:true,json:async()=>({audio:'AA=='})};
    if(a.delay)return new Promise(resolve=>{a.release=()=>resolve(ok);});
    a.now+=a.lag;return ok;
   };
   w.AudioContext.prototype.decodeAudioData=async()=>({duration:0.2});
   w.AudioContext.prototype.createBufferSource=()=>({connect(){},stop(){},start(){a.starts.push(a.now);queueMicrotask(()=>this.onended?.());}});
  }
 });
 p.live.offer({hear:true,say:true});t.after(()=>p.live.dispose());
 const ask=async q=>{
  const n=a.starts.length,at=a.now;
  await p.voice(q);
  return a.starts[n]-at;
 };
 return {...p,a,ask};
}
const studio=['Explain a higher low','Explain a lower high','Explain are ess eye'];
const local=['Explain a higher high','Explain a lower low','Explain a trend line'];
async function train(p){
 for(const q of [...studio,'Use fast local voice',...local,'Switch back to usual playback','Adapt voice startup'])await p.ask(q);
}
test('short help alone learns first starts and answers the second choice without extra synthesis',async t=>{
 const p=await session(t);
 await train(p);
 const n=p.a.studio.length,r=p.requests.length;
 assert.equal(await p.ask('Compare supply and demand'),50);
 assert.equal(await p.ask('The second one'),50);
 assert.match(p.a.device.at(-1),/demand/i);
 assert.equal(p.a.studio.length,n);assert.equal(p.requests.length,r+2);
 assert.deepEqual(p.asked,[]);
});
test('readback reports measured startup and pause, hides user content and resets',async t=>{
 const p=await session(t);
 assert.equal(await p.ask('Explain are ess eye'),620);
 await p.ask('Check follow-up timing');
 const report=p.a.studio.at(-1);
 assert.match(report,/player start, 1080 milliseconds.*studio, 620 milliseconds/i);
 assert.doesNotMatch(report,/RSI|relative strength|Explain are ess eye/i);
 await p.ask('Check playback speed');assert.match(p.a.studio.at(-1),/no player start/i);
 await p.ask('Reset talk timing');await p.ask('Check explanation speed');
 assert.match(p.a.studio.at(-1),/no short chart explanations/i);
 assert.deepEqual(p.asked,[]);
});
test('a repeated warm answer is excluded from evidence for adaptive switching',async t=>{
 const p=await session(t);
 for(const q of ['Explain are ess eye','Explain are ess eye','Explain are ess eye','Adapt voice startup'])await p.ask(q);
 await p.ask('Check followup timing');assert.match(p.a.studio.at(-1),/cached starts excluded, 2/i);
 p.a.delay=true;await p.ask('Explain a higher high');assert.ok(p.scheduled.has(1200));
 p.a.release();await p.flush();
});
test('quality preference overrides short help evidence and regular chart answers remain independent',async t=>{
 const p=await session(t);await train(p);
 assert.equal(await p.ask('Show silver'),620);
 await p.ask('Prefer the human voice');
 assert.equal(await p.ask('Compare EMA and SMA'),620);
 assert.equal(await p.ask('For the first one I meant HMA'),620);
 assert.deepEqual(p.asked,['Show silver']);
});
test('interruption cancels the 450 ms fallback and a late studio result cannot add a timing',async t=>{
 const p=await session(t);
 for(const q of [...studio,'Adapt voice startup'])await p.ask(q);
 p.a.delay=true;await p.ask('Explain a higher high');
 const timeout=p.scheduled.get(450),release=p.a.release,n=p.a.starts.length;
 assert.equal(typeof timeout,'function');
 await p.ask('stop');timeout();release();await p.flush();
 assert.equal(p.a.starts.length,n);p.a.delay=false;await p.ask('Check follow-up timing');
 assert.match(p.a.studio.at(-1),/explanations measured, 3\./i);
 assert.deepEqual(p.asked,[]);
});
test('fast studio evidence retains studio and saved settings never restore timings',async t=>{
 const p=await session(t);p.a.lag=210;await train(p);
 assert.equal(await p.ask('Compare EMA and SMA'),210);
 await p.ask('Remember my Talk settings');p.tap();await p.flush();await p.start();
 await p.ask('Check follow-up speed');assert.match(p.a.studio.at(-1),/no short chart explanations/i);
});
test('the same cold indicator correction takes 620 ms fixed and 50 ms adaptive with no new synthesis',async t=>{
 for(const adapt of [false,true]){
  const p=await session(t);
  await train(p);
  if(!adapt)await p.ask('Stop adapting voice startup');
  const n=p.a.studio.length;
  assert.equal(await p.ask('Compare EMA and SMA'),adapt?50:620);
  assert.equal(await p.ask('For the first one I meant HMA'),adapt?50:620);
  if(adapt){
   assert.equal(p.a.studio.length,n);
   assert.match(p.a.device.join(' '),/hull|h m a/i);
  }else assert.ok(p.a.studio.length>n);
  assert.deepEqual(p.asked,[]);
 }
});

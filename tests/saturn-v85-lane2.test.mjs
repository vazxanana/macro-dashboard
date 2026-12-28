import {test} from 'node:test';
import assert from 'node:assert/strict';
import {talk35} from './helpers/talk.mjs';

async function session(t,{local=true,adapt=true}={}){
 let now=0;
 const audio={studio:[],device:[],started:[],available:true};
 const f=await talk35(false,{
  speechChart:()=>({ready:true,market:'xau',frame:'1h',layout:1,activeChart:1}),
  ask:async q=>'Result for '+q+'.',
  setup(w){
   w.performance={now:()=>now};w.atob=atob;
   w.SpeechSynthesisUtterance=class{constructor(text){this.text=text;}};
   w.speechSynthesis={
    getVoices:()=>audio.available?[{localService:true,voiceURI:'local',lang:'en-US'}]:[],
    cancel(){},speak(u){audio.device.push(u.text);now+=50;u.onstart();u.onend();}
   };
   const hear=w.fetch;
   w.fetch=async (url,opt)=>{
    const req=JSON.parse(opt.body);
    if(req.do!=='say')return hear(url,opt);
    audio.studio.push(req.text);
    if(audio.delay)return new Promise(resolve=>{audio.release=()=>resolve({ok:true,json:async()=>({audio:'AA=='})});});
    now+=620;return {ok:true,json:async()=>({audio:'AA=='})};
   };
   w.AudioContext.prototype.decodeAudioData=async()=>({duration:0.3});
   w.AudioContext.prototype.createBufferSource=()=>({
    connect(){},stop(){},start(){
     audio.started.push(this);
     if(!audio.hold)queueMicrotask(()=>this.onended?.());
    }
   });
  }
 });
 t.after(()=>f.live.dispose());
 f.live.offer({hear:true,say:true});
 const queries=['Show gold','Show silver','Show oil'];
 for(const q of queries)await f.voice(q);
 if(local)for(const q of ['Use fast local voice',...queries,'Switch back to usual playback'])await f.voice(q);
 if(adapt)await f.voice('Adapt voice startup');
 audio.device.length=audio.studio.length=audio.started.length=f.asked.length=0;
 return {...f,audio};
}
test('measured local advantage starts a glossary comparison and its short follow-up without studio work',async t=>{
 const p=await session(t);
 await p.voice('Compare supply and demand');
 assert.match(p.audio.device.join(' '),/supply.*demand/i);
 await p.voice('The second one');
 assert.match(p.audio.device.at(-1),/demand/i);
 assert.deepEqual(p.audio.studio,[]);assert.deepEqual(p.asked,[]);
});
test('indicator question and correction use measured startup without touching the chart',async t=>{
 const p=await session(t);
 await p.voice('Explain are ess eye');
 assert.match(p.audio.device.join(' '),/relative strength/i);
 await p.voice('I meant ATR');
 assert.match(p.audio.device.join(' '),/average true range/i);
 assert.deepEqual(p.asked,[]);assert.deepEqual(p.audio.studio,[]);
});
test('without device samples the 450 ms fallback is available and late studio audio stays silent',async t=>{
 const p=await session(t,{local:false});
 p.audio.delay=true;
 await p.voice('Explain a higher low');
 assert.equal(p.audio.device.length,0);
 assert.equal(typeof p.scheduled.get(450),'function');
 p.scheduled.get(450)();await p.flush();
 assert.match(p.audio.device[0],/higher low/i);
 p.audio.release();await p.flush();
 assert.equal(p.audio.started.length,0);assert.equal(p.audio.device.length,1);
});
test('a pending chart switch retains its regular readback and separate confirmation',async t=>{
 const p=await session(t);
 await p.voice('Show gold one hour, I meant four hours');
 assert.match(p.audio.studio.at(-1),/four hours.*confirm/i);
 await p.voice('yes');assert.deepEqual(p.asked,[]);
 await p.voice('confirm chart switch');assert.deepEqual(p.asked,['show xauusd 4h']);
});
test('a decoded studio line still outranks switching engines',async t=>{
 const p=await session(t,{adapt:false});
 await p.voice('Explain a higher low');
 await p.voice('Adapt voice startup');
 const n=p.audio.studio.length,starts=p.audio.started.length;
 await p.voice('Explain a higher low');
 assert.equal(p.audio.studio.length,n);assert.equal(p.audio.started.length,starts+1);
 assert.deepEqual(p.audio.device,[]);
});
for(const mode of ['fixed','reset','unavailable']){
 test(mode+' leaves ordinary studio startup in place',async t=>{
  const p=await session(t,{adapt:mode!=='fixed'});
  if(mode==='reset')await p.voice('Reset talk timing');
  if(mode==='unavailable')p.audio.available=false;
  await p.voice('Explain a lower high');
  assert.match(p.audio.studio.at(-1),/lower high/i);
  assert.deepEqual(p.audio.device,[]);
 });
}
test('pause and resume replace only the interrupted chart line and ignore its late completion',async t=>{
 const p=await session(t);
 p.audio.hold=true;
 p.live.reply('Demand was below the close.');await p.flush();
 const old=p.audio.started.at(-1).onended;
 await p.voice('pause here');
 assert.deepEqual(p.asked,[]);
 await p.voice('resume');
 old?.();await p.flush();
 assert.deepEqual(p.asked,[]);
 assert.equal(p.audio.started.length+p.audio.device.length,2);
});
test('a pause before first audio can resume on the measured faster player without a second studio request',async t=>{
 const p=await session(t);
 p.audio.delay=true;
 p.live.reply('The range is unchanged.');await p.flush();
 const release=p.audio.release;
 await p.voice('pause here');
 assert.deepEqual(p.audio.device,[]);
 await p.voice('resume');
 assert.deepEqual(p.audio.device,['The range is unchanged.']);
 release();await p.flush();
 assert.deepEqual(p.audio.started,[]);assert.equal(p.audio.studio.length,1);
 assert.deepEqual(p.asked,[]);
});
test('echo during an answer resumes playback without submitting the words',async t=>{
 const p=await session(t);
 p.audio.hold=true;
 p.live.reply('The range is unchanged.');await p.flush();
 await p.voice('The range is unchanged.');
 assert.deepEqual(p.asked,[]);
 assert.equal(p.audio.started.length,2);
});
test('a glossary fallback cannot start after an interruption',async t=>{
 const p=await session(t,{local:false});
 p.audio.delay=true;
 await p.voice('Explain a higher low');
 const timeout=p.scheduled.get(450),release=p.audio.release;
 assert.equal(typeof timeout,'function');
 await p.voice('stop');
 timeout();release();await p.flush();
 assert.deepEqual(p.audio.started,[]);assert.deepEqual(p.audio.device,[]);
 assert.deepEqual(p.asked,[]);
});
test('a short glossary reply does not transfer its policy to an unrelated notification',async t=>{
 const p=await session(t);
 await p.voice('Explain a higher low');
 p.live.reply('A different reply.');await p.flush();
 assert.deepEqual(p.audio.studio,['A different reply.']);
 assert.equal(p.audio.device.length,1);
});

import {test} from 'node:test';
import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
import {talk35} from './helpers/talk.mjs';
const {startupIntent}=createRequire(import.meta.url)('../assets/companion-live.js');

async function session(t){
 const s={studio:[],heard:[],device:[],played:0,local:true,clock:0};
 const p=await talk35(false,{ask:async q=>'Answer for '+q+'.',setup(w){
  s.navigator=w.navigator;w.atob=atob;w.performance={now:()=>s.clock};
  w.SpeechSynthesisUtterance=class{constructor(text){this.text=text;}};
  w.speechSynthesis={getVoices:()=>s.local?[{localService:true,voiceURI:'test',lang:'en-US'}]:[],
   cancel(){},speak(u){s.device.push(u.text);s.clock+=40;u.onstart();u.onend();}};
  const hear=w.fetch;
  w.fetch=async (url,opt)=>{
   const request=JSON.parse(opt.body);
   if(request.do!=='say')return hear(url,opt);
   s.studio.push(request.text);s.clock+=650;
   if(s.blocked)return {ok:false,status:403};
   const result={ok:true,json:async()=>({audio:btoa(String.fromCharCode(s.studio.length-1))})};
   if(s.delay)return new Promise(resolve=>{s.release=()=>resolve(result);});
   return result;
  };
  w.AudioContext.prototype.decodeAudioData=async bytes=>({duration:0.1,text:s.studio[new Uint8Array(bytes)[0]]});
  w.AudioContext.prototype.createBufferSource=()=>({connect(){},stop(){},start(){s.played++;s.heard.push(this.buffer.text);queueMicrotask(()=>this.onended?.());}});
 }});
 p.live.offer({hear:true,say:true});t.after(()=>p.live.dispose());
 return {...p,s};
}
test('priority intents are closed and do not accept action suffixes or negation',()=>{
 assert.equal(startupIntent('Prefer the human voice.'),'studioQuality');
 assert.equal(startupIntent('Prioritise studio quality'),'studioQuality');
 assert.equal(startupIntent('Prefer speed over quality'),'studioSpeed');
 assert.equal(startupIntent('Reset my voice priority'),'studioBalance');
 for(const q of ['Do not prefer the human voice','Prefer faster replies and confirm','Keep the studio voice then delete all drawings','Prefer quality over speed now'])assert.equal(startupIntent(q),null);
});
for(const [command,delay] of [['Prefer the studio voice',2400],['Prefer faster replies',450],['Prioritize voice speed',450],['Balance voice quality and speed',1200]]){
 test(command+' uses its bounded startup window and cancels late audio',async t=>{
  const p=await session(t);
  await p.voice(command);p.s.delay=true;const n=p.s.played;
  await p.voice('Show silver');
  assert.equal(typeof p.scheduled.get(delay),'function');
  assert.equal(p.s.device.length,0);
  p.scheduled.get(delay)();await p.flush();
  const output=()=>[...p.spoken,...p.s.device];assert.match(output().at(-1),/silver/i);
  p.s.release();await p.flush();
  assert.equal(p.s.played,n);assert.equal(output().length,1);
 });
}
test('quality stays on studio despite measured local advantage, speed can use that evidence',async t=>{
 const p=await session(t);
 const samples=['Show gold','Show silver','Show oil'];
 for(const q of [...samples,'Use fast local voice',...samples,'Switch back to usual playback','Adapt voice startup','Prefer quality over speed','Show copper'])await p.voice(q);
 assert.match(p.s.heard.at(-1),/copper/i);
 await p.voice('Explain voice startup');
 assert.match(p.s.heard.at(-1),/quality first.*2.4 seconds/i);
 await p.voice('Prefer speed over quality');await p.voice('Show zinc');
 assert.match(p.s.device.at(-1),/zinc/i);
});
test('a late but in-budget studio result is heard with quality priority',async t=>{
 const p=await session(t);
 await p.voice('Keep the studio voice');p.s.delay=true;
 await p.voice('Show copper');const n=p.s.played;
 assert.ok(p.scheduled.has(2400));assert.equal(p.scheduled.has(450),false);
 p.s.release();await p.flush();assert.equal(p.s.played,n+1);
 assert.equal(p.s.device.length,0);
});
test('no local voice keeps the existing longer deadline even in speed mode',async t=>{
 const p=await session(t);p.s.local=false;
 await p.voice('Prefer faster replies');assert.match(p.s.heard.at(-1),/no local English fallback/i);
 p.s.delay=true;await p.voice('Show oil');
 assert.ok(p.scheduled.has(3500));p.s.release();await p.flush();
});
test('quality does not exit local only or send private speech to studio',async t=>{
 const p=await session(t);await p.voice('Use fast local voice');
 const n=p.s.studio.length;
 await p.voice('Prefer the human voice');assert.match(p.s.device.at(-1),/quality first.*local voice/i);
 await p.voice('Show copper');assert.equal(p.s.studio.length,n);assert.match(p.s.device.at(-1),/copper/i);
});
test('service refusal and offline mode both preserve device fallback',async t=>{
 const p=await session(t);await p.voice('Prefer the studio voice');
 p.s.navigator.onLine=false;const n=p.s.studio.length;
 const heard=[await p.voice('Show copper')];assert.equal(p.s.studio.length,n);
 p.s.navigator.onLine=true;p.s.blocked=true;
 heard.push(await p.voice('Show zinc'),await p.voice('Show tin'));
 assert.equal(p.s.studio.length,n+1);
 assert.match(heard[0],/offline.*reconnect/i);assert.deepEqual(p.asked,['Show zinc','Show tin']);assert.match(heard[1],/zinc/i);assert.match(heard[2],/tin/i);
});
test('explicit page memory is inspectable, restorable and forgettable without changing this call',async t=>{
 const p=await session(t);
 for(const q of ['Prefer the studio voice','Remember my Talk settings','Prefer faster replies','Check saved Talk settings'])await p.voice(q);
 assert.match(p.s.heard.at(-1),/quality first/i);
 await p.voice('Restore my Talk settings');assert.match(p.s.heard.at(-1),/restored.*quality first/i);
 await p.voice('Forget my Talk settings');await p.voice('Check my voice priority');
 assert.match(p.s.heard.at(-1),/quality first/i);
 await p.voice('Check saved Talk settings');assert.match(p.s.heard.at(-1),/no talk settings/i);
 assert.deepEqual(p.asked,[]);
});
for(const save of [false,true])test('new call uses '+(save?'saved priority':'balanced default'),async t=>{
 const p=await session(t);await p.voice('Prefer the studio voice');
 if(save)await p.voice('Remember my Talk settings');
 p.tap();await p.flush();await p.start();
 p.s.delay=true;await p.voice('Show gold');
 assert.ok(p.scheduled.has(save?2400:1200));p.s.release();await p.flush();
});
test('turning on adaptation retains quality until explicit reset, and leaves adaptation enabled after reset',async t=>{
 const p=await session(t);
 await p.voice('Prefer the human voice');await p.voice('Adapt voice startup');
 assert.match(p.s.heard.at(-1),/quality first/i);
 await p.voice('Reset my voice priority');
 assert.match(p.s.heard.at(-1),/balanced.*adaptive startup is on/i);
 await p.voice('Prefer faster replies');await p.voice('Stop prioritizing voice speed');
 await p.voice('Check my voice priority');
 assert.match(p.s.heard.at(-1),/balanced.*1.2 seconds/i);
 assert.deepEqual(p.asked,[]);
});

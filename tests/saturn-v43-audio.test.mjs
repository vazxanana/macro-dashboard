import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {runInNewContext} from 'node:vm';
import {talk35} from './helpers/talk.mjs';
const src=readFileSync(new URL('../assets/companion-neural.js',import.meta.url),'utf8');
const worker=readFileSync(new URL('../assets/companion-neural-worker.js',import.meta.url),'utf8');
const zoneClips=JSON.parse(worker.split('const zoneClips=')[1].split(';')[0]);
const question='Did you mean supply or demand?';
async function fixture(t,decode){
 const calls=[],starts=[],window={crypto:{subtle:{}}};
 class Worker{
  postMessage(msg){
   if(msg.type==='init')this.onmessage({data:{type:'ready',zoneClips}});
   if(msg.type==='say')calls.push(msg);
  }
  terminate(){}
 }
 class AudioContext{
  state='running';currentTime=0;
  decodeAudioData=decode;
  createBufferSource(){return {start(){starts.push(this);},stop(){},connect(){},disconnect(){}};}
  async close(){}
 }
 runInNewContext(src.replace('await fetchPack(task.signal,progress)','({buffers:{}})'),{window,Worker,AudioContext,atob,AbortController,setTimeout,clearTimeout});
 const v=window.AureumNeural.create();await v.install(()=>{});t.after(()=>v.dispose());
 return {v,calls,starts,say:(text=question,rate=1)=>v.say(text,'am_michael',rate,()=>{},()=>assert.fail())};
}
test('Every style has six distinct bundled prompts and skips inference at normal speed',async t=>{
 const {v,calls,starts}=await fixture(t,async buffer=>({duration:3,numberOfChannels:1,buffer}));
 const unique=new Set();
 for(const style of ['af_heart','am_michael','bm_george']){
  const entries=Object.entries(zoneClips[style]);assert.equal(entries.length,6);
  for(const [line,clip] of entries){
   unique.add(clip);assert.equal(v.canStart(line,style,1),true);
   await v.say(line,style,1,()=>{},()=>assert.fail());
   assert.equal(Buffer.from(starts.at(-1).buffer.buffer).toString('base64'),clip);
   v.stop();
  }
 }
 assert.equal(unique.size,18);assert.equal(calls.length,0);assert.equal(starts.length,18);
});
test('An alternate speed or different wording routes to normal synthesis',async t=>{
 const {v,calls,starts,say}=await fixture(t,async()=>assert.fail());
 assert.equal(v.canStart(question,'am_michael',1.1),false);
 await say(question,1.1);await say('Did you mean supply or demand on the second chart?');
 assert.equal(starts.length,0);assert.equal(calls.length,2);
});
test('Decode failure restores ordinary sentence boundaries',async t=>{
 const {calls,say}=await fixture(t,async()=>{throw Error('unsupported')});
 await say('The chart changed. Please repeat the full zone request.');
 assert.deepEqual([...calls[0].parts],['The chart changed.','Please repeat the full zone request.']);
});
test('Cancelling during decode never schedules late clarification audio',async t=>{
 let finish;
 const {v,say,calls,starts}=await fixture(t,()=>new Promise(r=>finish=r));
 const pending=say();v.stop();finish({duration:2,numberOfChannels:1});await pending;
 assert.equal(starts.length,0);assert.equal(calls.length,0);
});
test('Talk chooses matching fast clips for single and paired clarifications',async t=>{
 let selected;
 const played=[],player={quiet(){},aloud(text,done){played.push(text);done(true);return true;},
 natural:{choose(id){selected=id;return true},state:()=>({selected,ready:true}),canStart:text=>!!zoneClips[selected]?.[text]}};
 const p=await talk35(false,{player,speechChart:()=>({market:'xau',frame:'1h',activeChart:1,ready:true})});
 t.after(()=>p.live.dispose());
 await p.voice('Use Michael’s voice');await p.voice('watch the man for brakes');
 assert.equal(played.at(-1),question);
 await p.voice('neither');assert.equal(played.at(-1),'Cancelled the zone request.');
 await p.voice('watch sup ply and d man for returns');
 assert.equal(played.at(-1),'For the first watch, did you mean supply or demand?');
 await p.voice('supply');assert.equal(played.at(-1),'For the second watch, did you mean supply or demand?');
 assert.deepEqual(p.asked,[]);
});
import {createRequire} from 'node:module';
const {deviceOutput}=createRequire(import.meta.url)('../assets/companion-live.js');
function priority(t){
 t.mock.timers.enable({apis:['setTimeout']});
 const voices=[],listeners=new Set(),asked=[],heard=[],results=[],starts=[];
 const local={voiceURI:'fast',localService:true,lang:'en-GB'};
 const host={SpeechSynthesisUtterance:class{constructor(text){this.text=text}},speechSynthesis:{
  getVoices:()=>voices,speak:u=>heard.push(u),cancel(){},
  addEventListener:(name,f)=>listeners.add(f),removeEventListener:(name,f)=>listeners.delete(f)
 }};
 const player=deviceOutput(host,()=>true);
 const primary={natural:{state:()=>({selected:'am_michael'}),canStart:q=>q===question},
  aloud(text,end,start){asked.push({text,end,start});return true;},quiet(){asked.at(-1)?.end(false);}};
 const say=(text,mode='ready')=>player.say(primary,text,1,ok=>results.push(ok),engine=>starts.push(engine),mode);
 t.after(()=>player.reset());
 return {voices,local,listeners,asked,heard,results,starts,say,player,signal:()=>[...listeners].forEach(f=>f())};
}
test('Speed priority dispatches uncached sentences directly but retains the selected style for ready clips',t=>{
 const f=priority(t);f.voices.push(f.local);
 f.say('New answer');assert.equal(f.asked.length,0);assert.equal(f.heard[0].text,'New answer');
 f.heard[0].onstart();f.heard[0].onend();
 f.say(question);assert.equal(f.asked[0].text,question);f.asked[0].start();f.asked[0].end(true);
 assert.deepEqual(f.starts,['device','neural']);assert.deepEqual(f.results,[true,true]);
 f.say('Normal answer',false);assert.equal(f.asked.at(-1).text,'Normal answer');
});
test('A late local voice takes over only before audio begins, ignoring remote and non-English entries',t=>{
 const f=priority(t);f.say('Late voice');t.mock.timers.tick(450);
 assert.equal(f.listeners.size,1);
 f.voices.push({...f.local,localService:false},{...f.local,lang:'fr'});f.signal();
 assert.equal(f.heard.length,0);f.voices.push(f.local);f.signal();f.signal();
 assert.equal(f.listeners.size,0);assert.equal(f.heard.length,1);
 f.asked[0].start();f.asked[0].end(true);assert.equal(f.results.length,0);
 f.heard[0].onstart();f.heard[0].onend();assert.deepEqual(f.starts,['device']);
});
test('Delayed voice discovery respects the normal adaptive deadline and a neural start cancels it',t=>{
 const f=priority(t);f.say('Started',true);t.mock.timers.tick(1999);assert.equal(f.listeners.size,0);
 t.mock.timers.tick(1);assert.equal(f.listeners.size,1);f.asked[0].start();assert.equal(f.listeners.size,0);
 f.voices.push(f.local);f.signal();assert.equal(f.heard.length,0);
 f.asked[0].end(true);assert.deepEqual(f.results,[true]);
});
test('An interrupted answer cannot steal the next voice discovery listener',t=>{
 const f=priority(t);f.say('Old');t.mock.timers.tick(450);
 const stale=[...f.listeners][0];f.player.quiet();assert.equal(f.listeners.size,0);
 f.say('Current');t.mock.timers.tick(450);stale();assert.equal(f.listeners.size,1);
 f.voices.push(f.local);f.signal();assert.deepEqual(f.heard.map(u=>u.text),['Current']);
});
test('A failed direct start retries neural once and does not loop back to the failed player',t=>{
 const f=priority(t);f.voices.push(f.local);f.say('Recovery');
 f.heard[0].onerror();t.mock.timers.tick(5000);
 assert.equal(f.asked.length,1);assert.equal(f.heard.length,1);f.asked[0].end(false);
 assert.deepEqual(f.results,[false]);assert.equal(f.heard.length,1);
});
test('Spoken speed priority can be saved, recalled and turned off without changing the neural style',async t=>{
 let selected;const local=[],neural=[];
 const player={quiet(){},aloud(text,done,start){neural.push(text);start?.();done(true);return true;},
 natural:{choose(id){selected=id;return true},state:()=>({selected,ready:true}),canStart:()=>false}};
 const p=await talk35(false,{player,setup:w=>{
  w.SpeechSynthesisUtterance=class{constructor(text){this.text=text}};
  w.speechSynthesis={getVoices:()=>[{localService:true,lang:'en',voiceURI:'v'}],cancel(){},speak(u){local.push(u.text);u.onstart();u.onend();}};
 }});
 t.after(()=>p.live.dispose());
 await p.voice('Use Michael’s voice');await p.voice('Prioritize voice speed');
 assert.match(local.at(-1),/local voice for new replies/);
 await p.voice('Remember my Talk settings');p.live.end();await p.start();
 await p.voice('Check saved Talk settings');assert.match(local.at(-1),/Voice speed prioritized/i);
 await p.voice('Stop prioritizing voice speed');await p.voice('Tell me about gold');
 assert.equal(neural.at(-1),'Done.');assert.equal(selected,'am_michael');
});

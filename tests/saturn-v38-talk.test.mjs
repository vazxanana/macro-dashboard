import {test} from 'node:test';
import assert from 'node:assert/strict';
import {runInNewContext} from 'node:vm';
import {readFileSync} from 'node:fs';
async function talk35(fail=false,options={}){
 const elements=[];const el=()=>({dataset:{},style:{setProperty(){}},append(...a){this.children=a},prepend(){},setAttribute(){},toggleAttribute(){},remove(){}});
 let port;const asked=[],requests=[];const spoken=[],scheduled=new Map(),track={addEventListener(){},stop(){}};
 const w={AureumPetTasks:Tasks35,document:{createElement(){const e=el();elements.push(e);return e}},navigator:{mediaDevices:{getUserMedia:async()=>({getAudioTracks:()=>[track],getTracks:()=>[track]})}},
  MutationObserver:class{observe(){}},addEventListener(){},removeEventListener(){},clearInterval(){},
  setTimeout(fn,ms){scheduled.set(ms,fn);return ms},clearTimeout(ms){scheduled.delete(ms)},btoa,AbortSignal,AbortController,
  fetch:(_,o)=>new Promise(resolve=>requests.push({audio:JSON.parse(o.body).audio,signal:o.signal,finish:(text,status=200,delay)=>resolve({ok:status===200,status,headers:{get:()=>delay},json:async()=>({text})})})),
  AudioContext:class{state='running';audioWorklet={addModule:async()=>{}};async resume(){}async close(){}createGain(){return {gain:{},connect(){}}}createMediaStreamSource(){return {connect(){}}}},
  AudioWorkletNode:class{constructor(){this.port=port={}}connect(n){return n}disconnect(){}}
 };
 options.setup?.(w,track);w.window=w;runInNewContext(readFileSync(new URL('../assets/companion-live.js',import.meta.url),'utf8'),w);
 const form=el(),v=options.player||{quiet(){},aloud(t,done){spoken.push(t);done(true);return true}};
 const live=w.AureumCompanionLive.mount({chartState:options.chartState,onChart:options.onChart||(()=>true),root:el(),panel:el(),chat:el(),hello:el(),form,face:()=>'',voice:()=>v,alive:options.alive||(()=>true),busy:options.busy||(()=>false),stop:options.stop,status(){},ask:async (q,check)=>{asked.push(q);if(fail)throw Error('private details');live.reply(options.ask?await options.ask(q,check):'Done.')}});
 const flush=()=>new Promise(r=>setImmediate(r));
 const start=async()=>{form.children[0].onclick();await flush();scheduled.get(260)?.();spoken.length=0;};
 const speak=()=>{for(let i=0;i<80;i++)port.onmessage({data:{rms:i<25?.09:0,pcm:new Int16Array(340)}});};
 if(!options.manual)await start();
 const voice=async text=>{scheduled.get(260)?.();spoken.length=0;speak();requests.at(-1).finish(text);await flush();return spoken.join(' ');};
 return {live,asked,requests,spoken,flush,start,speak,voice,track,scheduled,elements,tap:()=>form.children[0].onclick(),mute:()=>elements.find(e=>e.className==="ac-live-mute").onclick(),feed:(r,x)=>port.onmessage({data:{rms:r,pcm:new Int16Array(340).fill(x)}})};
}
import {createRequire} from 'node:module';
const Tasks35=createRequire(import.meta.url)('../assets/pet-tasks.js');

test('A conversational lead-in waits for the next audio segment and submits one thought',async()=>{
 const p=await talk35();
 await p.voice('Um, I was wondering');
 assert.deepEqual(p.asked,[]);
 assert.ok(p.scheduled.has(2300));
 await p.voice('why does this level matter?');
 assert.equal(p.asked.length,1);
 assert.match(p.asked[0],/wondering why does this level matter/i);
 p.live.dispose();
});
test('A thinking pause times out without sending a fragment or swallowing the next question',async()=>{
 const p=await talk35();
 await p.voice('let me think');
 p.scheduled.get(2300)();
 await p.voice('What does that mean?');
 assert.deepEqual(p.asked,['What does that mean?']);
 p.live.dispose();
});
test('Hesitation and repeated words in a slow replay request do not rerun the task',async()=>{
 const heard=[],pace=[];
 const player={quiet(){},aloud(t,done){heard.push(t);done(true);return true},pace:n=>pace.push(n)};
 const p=await talk35(false,{player,ask:()=> 'The range is still open.'});
 await p.voice('Can you explain the range?');
 heard.length=0;
 await p.voice('Sorry, could you you say that a little more slow?');
 assert.deepEqual(pace,[-1]);
 assert.match(heard.join(' '),/range is still open/);
 assert.equal(p.asked.length,1);
 p.live.dispose();
});
const supportAnswer='Support held at the first test. Volume then increased. The next support is lower.';
test('Topic replay steps through only matching sentences without another assistant request',async t=>{
 const p=await talk35(false,{ask:()=>supportAnswer});
 t.after(()=>p.live.dispose());
 await p.voice('How does this chart look?');
 const first=await p.voice('what did you say about support?');
 assert.match(first,/support held at the first test/i);
 assert.doesNotMatch(first,/volume|next support/i);
 const next=await p.voice('next mention');
 assert.match(next,/next support is lower/i);
 assert.doesNotMatch(next,/volume|first test/i);
 const previous=await p.voice('previous mention');
 assert.match(previous,/support held at the first test/i);
 assert.doesNotMatch(previous,/volume|next support/i);
 assert.equal(p.asked.length,1);
});
test('Topic replay handles missing topics locally and resets mention selection for a new answer',async t=>{
 const p=await talk35(false,{ask:question=>/momentum/i.test(question)?'Momentum is steady.':supportAnswer});
 t.after(()=>p.live.dispose());
 await p.voice('How does this chart look?');
 const missing=await p.voice('what did you say about liquidity?');
 assert.ok(missing.trim());
 assert.doesNotMatch(missing,/support held|volume then|next support/i);
 assert.equal(p.asked.length,1);
 await p.voice('what did you say about support?');
 const fresh=await p.voice('How is momentum looking?');
 assert.match(fresh,/momentum is steady/i);
 const reset=await p.voice('next mention');
 assert.doesNotMatch(reset,/support held|next support/i);
 assert.equal(p.asked.length,2);
});
const averageAnswer='Resistance held. The EMA is rising. The SMA is flat.';
test('Voice topic clarification confirms a misheard resistance before replaying one sentence',async t=>{
 const p=await talk35(false,{ask:()=>averageAnswer});
 t.after(()=>p.live.dispose());
 await p.voice('How does this chart look?');
 const question=await p.voice('what did you say about resist ants?');
 assert.match(question,/resistance/i);
 assert.doesNotMatch(question,/resistance held|EMA is rising|SMA is flat/i);
 const replay=await p.voice('yes');
 assert.match(replay,/resistance held/i);
 assert.doesNotMatch(replay,/EMA|SMA/i);
 assert.equal(p.asked.length,1);
});
test('Voice topic clarification offers both moving averages and replays the selected second mention locally',async t=>{
 const p=await talk35(false,{ask:()=>averageAnswer});
 t.after(()=>p.live.dispose());
 await p.voice('How does this chart look?');
 const question=await p.voice('what did you say about moving average?');
 assert.match(question,/EMA.*SMA/i);
 assert.doesNotMatch(question,/is rising|is flat/i);
 const replay=await p.voice('the second one');
 assert.match(replay,/SMA is flat/i);
 assert.doesNotMatch(replay,/resistance held|EMA is rising/i);
 assert.equal(p.asked.length,1);
});
test('Voice topic clarification dismisses both choices without replaying or asking again',async t=>{
 const p=await talk35(false,{ask:()=>averageAnswer});
 t.after(()=>p.live.dispose());
 await p.voice('How does this chart look?');
 const question=await p.voice('what did you say about moving average?');
 assert.match(question,/EMA.*SMA/i);
 const dismissed=await p.voice('neither');
 assert.doesNotMatch(dismissed,/resistance held|is rising|is flat/i);
 assert.equal(p.asked.length,1);
});
test('A vague yes cannot pick between indicators and spaced speech can resolve the choice',async t=>{
 const p=await talk35(false,{ask:()=>averageAnswer});
 t.after(()=>p.live.dispose());
 await p.voice('Can we review this chart?');
 await p.voice('What did you say about moving average?');
 assert.match(await p.voice('yes please'),/EMA.*SMA/);
 assert.match(await p.voice('S M A'),/SMA is flat/);
 assert.equal(p.asked.length,1);
});
test('Late clarification cannot replay a previously offered topic',async t=>{
 let time=100;
 const p=await talk35(false,{ask:()=>averageAnswer,setup:w=>{w.Date=class extends Date{static now(){return time}}}});
 t.after(()=>p.live.dispose());
 await p.voice('Can we review this chart?');
 await p.voice('What did you say about resist ants?');
 time+=30000;
 assert.doesNotMatch(await p.voice('yes'),/resistance held/i);
 assert.equal(p.asked.length,1);
});

import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {runInNewContext} from 'node:vm';

const source=readFileSync(new URL('../assets/companion-avatar.js',import.meta.url),'utf8')
 .replace('function mountVoice(', 'window.mountVoice=mountVoice;function mountVoice(');

// Synthetic frame, watchdog and audio onset. Keep cancelled callbacks available
// to simulate a browser dispatching something already queued for execution.
function rig({frame=16,companion='saturn',pack=false}={}){
 let now=0;
 const jobs=[],nodes=[],starts=[],heard=[],rates=[],prepared=[];
 function schedule(fn,delay){
  const job={at:now+delay,fn};
  jobs.push(job);
  return job;
 }
 function cancel(job){if(job)job.cancelled=true;}
 function advance(ms){
  const end=now+ms;
  for(;;){
   const next=jobs.filter(j=>!j.cancelled&&j.at<=end).sort((a,b)=>a.at-b.at)[0];
   if(!next)break;
   now=next.at;cancel(next);next.fn();
  }
  now=end;
 }
 function make(){
  const el={value:'',selectedOptions:[],setAttribute(){},addEventListener(){},prepend(){},append(){},add(){},
   replaceChildren(...rows){this.value=rows[0]?.value||'';this.selectedOptions=rows.slice(0,1);}};
  nodes.push(el);return el;
 }
 let onset;
 function play(text,end,started){
  if(!starts.length&&text.startsWith('Hey,')){end();return;}
  starts.push(text);
  onset=schedule(()=>{started?.();heard.push({text,at:now});},25);
 }
 const window={performance:{now:()=>now},
  document:{createElement:make,addEventListener(){},removeEventListener(){}},
  MutationObserver:class{observe(){}disconnect(){}},addEventListener(){},removeEventListener(){},
  Option:class{constructor(text,value){Object.assign(this,{textContent:text,value});}},
  SpeechSynthesisUtterance:class{constructor(text){this.text=text;}},
  speechSynthesis:{cancel:()=>cancel(onset),getVoices:()=>[{voiceURI:'local',name:'Natural',lang:'en-GB',localService:true}],
   speak:u=>{rates.push(u.rate);play(u.text,u.onend,u.onstart);}},
  setTimeout:schedule,clearTimeout:cancel,requestAnimationFrame:fn=>schedule(fn,frame),cancelAnimationFrame:cancel
 };
 if(pack)window.AureumNeural={create:()=>({ready:()=>true,styles:[['test','Test','en-GB']],
  prime:(text,id,pace)=>prepared.push([text,pace]),say:(text,id,pace,end,error,started)=>{rates.push(pace);play(text,end,started);},stop:()=>cancel(onset),dispose(){}})};
 if(frame===null)delete window.requestAnimationFrame;
 window.queueMicrotask=queueMicrotask;window.window=window;
 runInNewContext(source,window);
 const panel={querySelector:()=>null};
 const voice=window.mountVoice({isConnected:true,dataset:{companion}},panel,make());
 const box=nodes.find(e=>e.className==='ac-voice');box.open=true;box.ontoggle();
 const click=text=>nodes.find(e=>e.textContent===text).onclick();
 click('Preview');click('Speak replies');assert.ok(voice.ready());
 return {voice,click,advance,starts,heard,panel,jobs,rates,prepared};
}

test('normal Saturn reply reaches simulated audio on the first frame plus 25 ms engine delay',t=>{
 for(const pack of [false,true]){
  const p=rig({pack});
  p.voice.reply('Hello there.');
  p.advance(500);
  t.diagnostic('Simulated onset '+p.heard[0]?.at+' ms');
  assert.deepEqual(p.heard,[{text:'Hello there.',at:41}]);
  assert.equal(p.starts.length,1);
 }
});

test('timer wins a stalled frame once and other companions retain their delay',()=>{
 for(const options of [{frame:500},{companion:'hyperion'}]){
  const p=rig(options);
  p.voice.reply('Ready.');
  p.advance(600);
  assert.deepEqual(p.heard,[{text:'Ready.',at:305}]);
  assert.equal(p.starts.length,1);
 }
});

test('replacement coalesces a burst and stale frame and timer callbacks cannot replay it',()=>{
 const p=rig();
 p.voice.reply('First.');
 const stale=p.jobs.filter(j=>!j.cancelled);
 p.voice.reply('Second.');
 for(const job of stale)job.fn();
 assert.deepEqual(p.starts,[]);
 const current=p.jobs.filter(j=>!j.cancelled);
 p.advance(50);
 for(const job of current)job.fn();
 p.advance(500);
 assert.deepEqual(p.starts,['Second.']);
});

test('stop, reset, disable, dispose, hide and manual replay supersede scheduled speech',()=>{
 for(const action of ['stop','reset','disable','dispose','hide','replay']){
  const p=rig();
  p.voice.reply('Ready.');
  const stale=p.jobs.filter(j=>!j.cancelled);
  if(action==='disable')p.click('Speak replies');
  else if(action==='hide')p.panel.hidden=true;
  else if(action==='replay')p.click('Read latest');
  else p.voice[action]();
  for(const job of stale)job.fn();
  p.advance(600);
  assert.deepEqual(p.starts,action==='replay'?['Ready.']:[],action);
 }
});

test('cancellation during engine startup prevents sound and the fallback cannot restart it',()=>{
 for(const pack of [false,true]){
  const p=rig({pack});
  p.voice.reply('Ready.');p.advance(20);
  assert.equal(p.starts.length,1);
  p.voice.stop();p.advance(600);
  assert.deepEqual(p.heard,[]);
  assert.equal(p.voice.busy(),false);
 }
});

test('a repeated notification during playback does not restart speech or block a distinct reply',()=>{
 const p=rig();
 p.voice.reply('Ready.');p.advance(50);
 p.voice.reply('Ready.');p.advance(300);
 assert.deepEqual(p.starts,['Ready.']);
 p.voice.reply('New answer.');p.advance(279);
 assert.deepEqual(p.starts,['Ready.']);
 p.advance(1);
 assert.deepEqual(p.starts,['Ready.','New answer.']);
});

test('182 slow replays leave the saved rate unchanged across both engines',()=>{
 for(const pack of [true,false]){
  const p=rig({pack});
  p.voice.reply('One part.',{slow:true,replay:true});p.advance(400);
  assert.equal(p.rates.at(-1),.85);
  assert.equal(p.voice.rate(),1);
  p.click('Read latest');assert.equal(p.rates.at(-1),.85);
  p.voice.reply('One part.',{replay:true});p.advance(400);
  assert.equal(p.rates.at(-1),1);
  p.voice.reply('One part.',{replay:true});p.advance(400);
  assert.equal(p.starts.length,4);
 }
});
test('182 prepare only current and visible local speech',async()=>{
 const p=rig({pack:true});
 p.voice.reply('Stale.');p.voice.reply('Current.',{slow:true,replay:true});
 await Promise.resolve();
 assert.deepEqual(p.prepared,[['Current.',.85]]);
 p.voice.reset();p.voice.reply('Hidden.');p.panel.hidden=true;
 await Promise.resolve();p.advance(500);
 assert.equal(p.prepared.length,1);
 assert.deepEqual(p.starts,[]);
});
test('182 missing frame API still coalesces idle replies',()=>{
 const p=rig({frame:null});
 p.voice.reply('Old.');p.voice.reply('New.');p.advance(1);
 assert.deepEqual(p.starts,['New.']);
});

test('182 distinguish reply scheduling from local playback startup',()=>{
 for(const pack of [false,true]){
  const {voice,advance}=rig({pack});
  const last=()=>voice.timing('Show my last voice delay');
  voice.reply('Sensitive words.');
  advance(40);assert.match(last(),/No recent/);
  advance(1);assert.match(last(),/41 ms.*16 ms.*25 ms/);
  assert.doesNotMatch(last(),/Sensitive/);
  assert.match(voice.timing('compare playback timings'),/need two/);
  voice.reply('Second.');advance(305);
  assert.match(voice.timing('compare playback delays'),/41 ms.*305 ms.*264 ms slower/);
  assert.match(voice.timing('recent playback timings'),/Average 173 ms, median 173 ms, range 41–305 ms/);
  advance(600000);assert.match(last(),/No recent/);
 }
});
test('182 local voice timing excludes cancelled replies and private leads',()=>{
 const {voice,advance}=rig();
 const latest=()=>voice.timing('check speech latency');
 voice.reply('Cancelled.');advance(20);voice.stop();advance(50);
 voice.reply('Summary.',{private:true});advance(100);
 assert.match(latest(),/No recent/);
 voice.stop();voice.reply('Normal.');advance(50);
 assert.match(latest(),/41 ms/);
 assert.equal(voice.timing('clear voice timings and sell'),null);
 assert.equal(voice.timing('clear voice timings'),null);
 assert.match(voice.timing('clear playback timings?'),/Nothing changed/);
 assert.match(voice.timing('clear playback timings'),/cleared/);
 assert.match(latest(),/No recent/);
 voice.stop();voice.reply('More.');advance(50);voice.reset();
 assert.match(latest(),/No recent/);
});

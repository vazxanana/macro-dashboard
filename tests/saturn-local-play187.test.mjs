import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {runInNewContext} from 'node:vm';

const source=readFileSync(new URL('../assets/companion-avatar.js',import.meta.url),'utf8')
 .replace('function spokenBrief(value){','function spokenBrief(value){window.formatted.push(value);')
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
 let onset,finish,wakes=0,taskCount=0;
 function play(text,end,started){
  if(!starts.length&&text.startsWith('Hey,')){end();return;}
  starts.push(text);finish=end;
  onset=schedule(()=>{started?.();heard.push({text,at:now});},25);
 }
 const window={formatted:[],performance:{now:()=>now},
  document:{createElement:make,addEventListener(){},removeEventListener(){}},
  MutationObserver:class{observe(){}disconnect(){}},addEventListener(){},removeEventListener(){},
  Option:class{constructor(text,value){Object.assign(this,{textContent:text,value});}},
  SpeechSynthesisUtterance:class{constructor(text){this.text=text;}},
  speechSynthesis:{cancel:()=>cancel(onset),getVoices:()=>[{voiceURI:'local',name:'Natural',lang:'en-GB',localService:true}],
   speak:u=>{rates.push(u.rate);play(u.text,u.onend,u.onstart);}},
  setTimeout:schedule,clearTimeout:cancel,requestAnimationFrame:fn=>schedule(fn,frame),cancelAnimationFrame:cancel
 };
 if(pack)window.AureumNeural={create:()=>({ready:()=>true,styles:[['test','Test','en-GB']],
  wake(){wakes++;},prime:(text,id,pace)=>prepared.push([text,pace]),say:(text,id,pace,end,error,started)=>{rates.push(pace);play(text,end,started);},stop:()=>cancel(onset),dispose(){}})};
 if(frame===null)delete window.requestAnimationFrame;
 window.queueMicrotask=fn=>{taskCount++;queueMicrotask(fn);};window.window=window;
 runInNewContext(source,window);
 const panel={querySelector:()=>null};
 const voice=window.mountVoice({isConnected:true,dataset:{companion}},panel,make());
 const box=nodes.find(e=>e.className==='ac-voice');box.open=true;box.ontoggle();
 const click=text=>nodes.find(e=>e.textContent===text).onclick();
 click('Preview');click('Speak replies');assert.ok(voice.ready());
 window.formatted.length=0;
 return {voice,click,advance,starts,heard,panel,jobs,rates,prepared,window,
  finish:()=>finish(),formatted:window.formatted,wakes:()=>wakes,tasks:()=>taskCount};
}

test('prepare the surviving ordinary chat reply once, before the first frame',async()=>{
 for(const pack of [true,false]){
  const p=rig({pack});
  for(let i=0;i<30;i++)p.voice.reply('Draft '+i);
  p.voice.reply('Gold moved 2%.');
  assert.equal(p.tasks(),1);
  await Promise.resolve();
  assert.deepEqual(p.formatted,['Gold moved 2%.']);
  assert.equal(p.wakes(),Number(pack));
  assert.deepEqual(p.prepared,pack?[['Gold moved 2 percent.',1]]:[]);
  assert.equal(p.starts.length,0);
  p.advance(41);
  assert.deepEqual(p.starts,['Gold moved 2 percent.']);
  assert.equal(p.formatted.length,1);
  assert.match(p.voice.timing('check speech latency'),/41 ms.*16 ms.*25 ms/);
 }
});
test('duplicates keep the first deadline even while replacing active speech',async()=>{
 const p=rig({pack:true});
 p.voice.reply('A.');await Promise.resolve();p.advance(14);
 p.voice.reply('A.');p.advance(2);
 assert.deepEqual(p.starts,['A.']);
 p.voice.reply('B.');p.advance(270);p.voice.reply('B.');
 assert.equal(p.tasks(),1);
 p.advance(10);assert.deepEqual(p.starts,['A.','B.']);
 assert.equal(p.prepared.length,1);
});
test('private labels suppress preparation and timing, including while awaiting onset',async()=>{
 for(const pack of [true,false]){
  const p=rig({pack});
  p.voice.reply('Summary.');
  p.voice.reply('Summary.',{private:true});
  p.voice.reply('Summary.');
  await Promise.resolve();
  assert.deepEqual(p.formatted,[]);assert.equal(p.wakes(),0);
  p.advance(50);
  assert.deepEqual(p.starts,['Summary.']);
  assert.match(p.voice.timing('check speech latency'),/No recent/);
  p.voice.stop();p.voice.reply('Next.');p.advance(18);
  p.voice.reply('Next.',{private:true});p.advance(50);
  assert.match(p.voice.timing('check speech latency'),/No recent/);
 }
});
test('timing clear before submission does not revive an earlier queued sample',()=>{
 const p=rig();
 p.voice.reply('Before clear.');
 p.voice.timing('clear playback timings');
 p.advance(50);
 assert.match(p.voice.timing('check speech latency'),/No recent/);
 p.voice.stop();p.voice.reply('After clear.');p.advance(41);
 assert.match(p.voice.timing('check speech latency'),/41 ms/);
});
test('natural completion releases a pending chat answer, including after live voice',async()=>{
 for(const live of [true,false]){
  const p=rig({pack:true});
  if(live)p.voice.aloud('Live.',()=>{});
  else p.voice.reply('First.');
  p.advance(50);
  p.voice.reply('Reply.');
  await Promise.resolve();
  assert.equal(p.wakes(),0);
  p.finish();await Promise.resolve();
  assert.equal(p.wakes(),1);assert.deepEqual(p.prepared,[['Reply.',1]]);
  p.advance(16);assert.equal(p.starts.at(-1),'Reply.');
  p.advance(500);assert.equal(p.starts.length,2);
 }
});
test('a stopped reply never wakes the pack or formats text, and native voices are rechecked',async()=>{
 const p=rig({pack:true});
 p.voice.reply('Cancelled.');p.voice.stop();await Promise.resolve();
 assert.equal(p.wakes(),0);assert.deepEqual(p.formatted,[]);
 const n=rig();n.voice.reply('Changed.');await Promise.resolve();
 n.window.speechSynthesis.getVoices=()=>[{voiceURI:'local',lang:'en-GB',localService:false}];
 n.advance(400);assert.deepEqual(n.starts,[]);
});
test('the first eligible onset synchronously reports milliseconds once with no message data',()=>{
 for(const pack of [true,false]){
  const p=rig({pack}),reports=[];
  p.voice.reply('A chat answer.',{onStart:info=>{
   reports.push({...info});info.wait=900;throw Error('consumer failed');
  }});
  p.advance(40);
  const onset=p.jobs.find(j=>j.at===41&&!j.cancelled);
  assert.deepEqual(reports,[]);
  p.advance(1);onset.fn();
  assert.deepEqual(reports,[{engine:pack?'neural':'device',wait:16,total:41}]);
  assert.match(p.voice.timing('recent playback timings'),/1 recent.*Average wait 16 ms, engine startup 25 ms/);
 }
});
test('private, replayed, ambiguous, hidden or cancelled starts have no chat linkage',()=>{
 for(const pack of [true,false])for(const reason of ['replay','private','queued duplicate','active duplicate','stop','reset','hidden','off','clear','dispose']){
  const p=rig({pack}),reports=[];
  const hooks={onStart:data=>reports.push(data)};
  p.voice.reply('Reply.',{...hooks,private:reason==='private',replay:reason==='replay'});
  if(reason==='queued duplicate')p.voice.reply('Reply.',hooks);
  p.advance(20);
  const onset=p.jobs.find(j=>j.at===41);
  if(reason==='active duplicate')p.voice.reply('Reply.',hooks);
  if(reason==='hidden')p.panel.hidden=true;
  if(reason==='clear')p.voice.clearTimings();
  if(reason==='off')p.click('Speak replies');
  if(['stop','reset','dispose'].includes(reason))p.voice[reason]();
  p.advance(50);onset.fn();
  assert.deepEqual(reports,[],reason);
 }
});
test('only the surviving callback runs and voice timing clear notifies once',()=>{
 const p=rig(),events=[];
 p.voice.reply('Old.',{onStart:()=>events.push('old'),onClear:()=>events.push('old clear')});
 p.voice.reply('New.',{onStart:()=>events.push('new'),onClear:()=>events.push('new clear')});
 p.advance(50);
 p.voice.timing('clear playback timings?');
 assert.deepEqual(events,['new']);
 p.voice.timing('clear local speech timings');
 p.voice.timing('clear playback timings');
 assert.deepEqual(events,['new','new clear']);
 assert.match(p.voice.timing('check speech latency'),/No recent/);
});
test('external clear is silent and invalidates both queued and in-flight measurements',()=>{
 const p=rig(),events=[];
 const hooks={onStart:()=>events.push('start'),onClear:()=>events.push('clear')};
 p.voice.reply('Measured.',hooks);p.advance(41);
 p.voice.stop();p.voice.reply('Queued.',hooks);p.voice.clearTimings();p.advance(41);
 p.voice.stop();p.voice.reply('In flight.',hooks);p.advance(20);p.voice.clearTimings();p.advance(30);
 p.voice.reset();
 assert.deepEqual(events,['start']);
 p.voice.reply('Again.',hooks);p.advance(41);p.voice.reset();
 assert.deepEqual(events,['start','start','clear']);
});

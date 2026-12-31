import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {runInNewContext} from 'node:vm';
import Tasks42 from '../assets/pet-tasks.js';
const js=readFileSync(new URL('../assets/companion-live.js',import.meta.url),'utf8')
 .replace('root.AureumCompanionLive={mount,','root.AureumCompanionLive={deviceDictation,mount,');
function harness(status='available'){
 const make=()=>({children:[],style:{},append(...items){this.children.push(...items)},replaceChildren(){this.children=[]},
  get options(){return this.children},setAttribute(){},addEventListener(type,fn){this[type]=fn}});
 const calls=[],records=[],tools=make(),options={...make(),open:true};
 const input={...make(),value:'show silver now',selectionStart:5,selectionEnd:11,maxLength:2000,focus(){},dispatchEvent(){},
  setRangeText(text,a,b){this.value=this.value.slice(0,a)+text+this.value.slice(b);this.selectionStart=this.selectionEnd=a+text.length;}};
 class R{
  static async available(config){calls.push(['available',config.langs[0],config.processLocally]);return status;}
  static async install(config){calls.push(['install',config.langs[0],config.processLocally]);status='available';return true;}
  start(){records.push(this);assert.equal(this.processLocally,true);}
  abort(){this.aborted=true;}
 }
 R.prototype.processLocally=false;
 const document={...make(),createElement:make};
 const w={document,Event:class{},navigator:{language:'en-GB',onLine:false},SpeechRecognition:R,setTimeout:()=>1,clearTimeout(){},
  fetch(){calls.push(['network']);throw Error('network forbidden')}};
 const timers=new Map(),workers=[],tracks=[];
 if(status==='whisper'){
  Object.assign(w,{AbortController,URL,Blob,crypto:globalThis.crypto,caches:{},setTimeout(fn,ms){timers.set(ms,fn);return ms},clearTimeout(ms){timers.delete(ms)},
   Worker:class{
    constructor(){workers.push(this)}
    postMessage({id,files}){this.id=id;if(files)this.onmessage({data:{ready:true,id}})}
    terminate(){this.ended=true}
   },
   MediaRecorder:class{
    start(){this.state='recording'}
    stop(){this.state='inactive';this.ondataavailable({data:new Blob(['test'])})}
   },
   AudioContext:class{
    async close(){}
    async decodeAudioData(){return {sampleRate:16000,length:16000,getChannelData:()=>new Float32Array(16000).fill(.1)}}
   }});
  w.navigator.mediaDevices={async getUserMedia(){const t={stop(){this.ended=true}};tracks.push(t);return {getTracks:()=>[t]}}};
 }
 w.AureumPetTasks=Tasks42;
 w.window=w;runInNewContext(status==='whisper'?js.replace('async function whisperPack(download,signal){','async function whisperPack(download,signal){return {};'):js,w);
 const cancel=w.AureumCompanionLive.deviceDictation({dictation:{tools,input,options},panel:{hidden:false},alive:()=>true,busy:()=>false},()=>false);
 const [language,button,note,choices,mode]=tools.children[0].children;
 if(status==='whisper')language.value='whisper';
 const result=(...texts)=>records.at(-1).onresult({results:[Object.assign(texts.map(transcript=>({transcript})),{isFinal:true})]});
 return {language,button,note,choices,calls,records,input,document,options,result,cancel,multiple:mode.children[0],workers,tracks,timers};
}
test('Offline dictation keeps uncertain alternatives out of the draft until selected',async()=>{
 const d=harness();await d.button.onclick();
 assert.equal(d.records[0].lang,'en-GB');
 d.result('gold','oil','gold');
 assert.equal(d.choices.children.length,2);assert.equal(d.input.value,'show silver now');
 d.choices.children[1].onclick();assert.equal(d.input.value,'show oil now');
 assert.deepEqual(d.calls,[['available','en-GB',true]]);assert.equal(d.options.open,false);
});
test('A device language pack requires a separate install gesture and a fresh local check',async()=>{
 const d=harness('downloadable');d.language.value='en-IN';await d.button.onclick();
 assert.equal(d.records.length,0);assert.equal(d.calls.length,1);
 assert.match(d.button.textContent,/install/i);await d.button.onclick();
 assert.deepEqual(d.calls,[['available','en-IN',true],['install','en-IN',true],['available','en-IN',true]]);
 assert.equal(d.records[0].processLocally,true);
});
test('No server fallback on missing pack, recognition failure or cancellation',async()=>{
 for(const reason of ['unavailable','error','cancel','hidden','input','close']){
  const d=harness(reason==='unavailable'?reason:'available');await d.button.onclick();
  if(reason==='unavailable')assert.equal(d.records.length,0);
  else{
   if(reason==='error')d.records[0].onerror();
   if(reason==='cancel')await d.button.onclick();
   if(reason==='hidden'){d.document.hidden=true;d.document.visibilitychange();}
   if(reason==='input')d.input.input();
   if(reason==='close'){d.options.open=false;d.options.toggle();}
   assert.equal(d.records[0].aborted,true);d.result('approve setup');
  }
  assert.equal(d.choices.children.length,0);assert.equal(d.input.value,'show silver now');
  assert.deepEqual(d.calls,[['available','en-GB',true]]);
 }
});
test('A delayed local check cannot reopen listening after dismissal',async()=>{
 const d=harness();const pending=d.button.onclick();d.cancel();await pending;
 assert.equal(d.records.length,0);
});
test('Device dictation never silently truncates or overwrites newer typing',async()=>{
 const d=harness();await d.button.onclick();d.result('gold');
 const pick=d.choices.children[0];d.input.value='edited';pick.onclick();
 assert.equal(d.input.value,'edited');
 d.input.maxLength=8;await d.button.onclick();d.result('gold');d.choices.children[0].onclick();
 assert.equal(d.input.value,'edited');assert.match(d.note.textContent,/limit/);
});
test('An ambiguous MA transcript offers labeled corrections without choosing or executing one',async()=>{
 const d=harness();d.input.value='';d.input.selectionStart=d.input.selectionEnd=0;
 await d.button.onclick();const heard='Set up Gold 1 hour with the MA20 and RSI 14.';
 d.result(heard);
 assert.match(d.note.textContent,/first line is the transcript/i);
 assert.equal(d.input.value,'');assert.equal(d.choices.children[0].textContent,heard);
 assert.deepEqual(d.choices.children.slice(1).map(b=>b.textContent),['EMA','SMA','WMA','HMA'].map(s=>heard.replace('the MA20',s+' 20')));
 d.choices.children[1].onclick();assert.equal(d.input.value,'Set up Gold 1 hour with EMA 20 and RSI 14.');
});
test('Local Whisper chart punctuation errors offer an exact optional preview without editing the original',async()=>{
 for(const [heard,expected] of [
  ['EM, a 20 and RSI 14','EMA 20 and RSI 14'],['EM, a 20 in RSI 14','EMA 20 and RSI 14'],
  ['SMA 50 in ATR 10','SMA 50 and ATR 10'],['W, M A 8 and R S, I 10','WMA 8 and RSI 10']
 ]){
  const d=harness(),prefix='Set up gold one hour with ';
  d.input.value='';d.input.selectionStart=d.input.selectionEnd=0;
  await d.button.onclick();d.result(prefix+heard+'.');
  assert.equal(d.choices.children[0].textContent,prefix+heard+'.');
  assert.equal(d.input.value,'');assert.equal(d.choices.children.length,2);
  d.choices.children[1].onclick();
  assert.equal(d.input.value,prefix+expected+'.');
  assert.equal(Tasks42.plan(d.input.value)[0].action,'preview');
 }
});
test('Dictation repairs refuse missing letters, invalid periods, partial plans and unrelated prose',async()=>{
 for(const heard of ['EM, 20 in RSI 14','EM, a 0','EM, a 501','EM, a 20 in EMA 20','EM, a 20 in RSI 14 then apply','EM, a 20 in Paris','EM, a 20.5']){
  const d=harness();await d.button.onclick();d.result('Set up gold one hour with '+heard);
  assert.equal(d.choices.children.length,1);assert.equal(d.input.value,'show silver now');
 }
});
test('Device dictation keeps a fused study intact and selects only the uncertain text for correction',async()=>{
 const d=harness(),heard='Set up Gold 1 hour with the M820 and RSI14.';
 await d.button.onclick();d.result(heard);
 assert.equal(d.choices.children.length,1);assert.equal(d.input.value,'show silver now');
 assert.match(d.note.textContent,/the M820/);
 d.choices.children[0].onclick();
 assert.equal(d.input.value,'show '+heard+' now');
 assert.equal(d.input.value.slice(d.input.selectionStart,d.input.selectionEnd),'the M820');
});
test('A second dictation replaces only the selected study, leaving a complete chart preview',async()=>{
 const d=harness();d.input.value='';d.input.selectionStart=d.input.selectionEnd=0;d.multiple.checked=true;
 await d.button.onclick();d.result('Set up Gold 1 hour with the M820 and RSI14.');
 d.choices.children[0].onclick();assert.match(d.note.textContent,/unclear study/i);
 await d.button.onclick();d.result('EMA 20');d.choices.children[0].onclick();
 assert.equal(d.input.value,'Set up Gold 1 hour with EMA 20 and RSI14.');
 const plan=Tasks42.plan(d.input.value)[0];assert.equal(plan.do,'setupPreview');
 assert.deepEqual(plan.steps.slice(1).map(x=>x.list[0].n),[20,14]);
});
test('An intact compact indicator list offers a spaced alternative without changing periods',async()=>{
 const d=harness();await d.button.onclick();d.result('Set up gold one hour with EMA20 and RSI14.');
 assert.deepEqual(d.choices.children.map(x=>x.textContent),['Set up gold one hour with EMA20 and RSI14.','Set up gold one hour with EMA 20 and RSI 14.']);
});
test('Repeated dictation does not insert sentence punctuation inside a chart setup',async()=>{
 const d=harness();d.input.value='';d.input.selectionStart=d.input.selectionEnd=0;d.multiple.checked=true;
 await d.button.onclick();d.result('Set up Gold 1 hour with RSI14 and M820.');
 d.choices.children[0].onclick();
 await d.button.onclick();d.result('EMA20.');d.choices.children[0].onclick();
 assert.equal(d.input.value,'Set up Gold 1 hour with RSI14 and EMA20.');
});
test('Offline model rejects corrupt files before creating a worker and never downloads without consent',async()=>{
 let removed=0,requests=0,cached=false;
 const cache={match:async()=>cached?new Response('wrong data'):undefined,delete:async()=>{removed++;}};
 const w={crypto:globalThis.crypto,caches:{open:async()=>cache},fetch:async()=>{requests++;return new Response('wrong data');}};
 w.window=w;runInNewContext(js.replace('{deviceDictation,mount,','{whisperPack,deviceDictation,mount,'),w);
 const load=w.AureumCompanionLive.whisperPack;
 assert.equal(await load(false,{}),null);assert.equal(requests,0);
 cached=true;await assert.rejects(load(false,{}),/Invalid file/);
 assert.equal(removed,1);assert.equal(requests,0);
 cached=false;await assert.rejects(load(true,{aborted:true}),/Cancelled/);assert.equal(requests,0);
 await assert.rejects(load(true,{}),/Invalid file/);assert.equal(requests,1);
});
async function record(d){
 await d.button.onclick();await new Promise(r=>setImmediate(r));
 assert.match(d.button.textContent,/finish dictation/i);
 await d.button.onclick();await new Promise(r=>setImmediate(r));
 assert.equal(d.tracks.at(-1).ended,true);
 return d.workers.at(-1);
}
test('Multiple reviewed phrases share one model, never a microphone or an old result',async()=>{
 const d=harness('whisper');d.multiple.checked=true;
 const worker=await record(d),id=worker.id;
 worker.onmessage({data:{id,text:'gold'}});d.choices.children[0].onclick();
 assert.equal(d.input.value,'show gold now');assert.equal(d.options.open,true);
 assert.equal(d.tracks.length,1);
 assert.equal(await record(d),worker);
 assert.equal(d.workers.length,1);assert.equal(d.tracks.length,2);
 worker.onmessage({data:{id,text:'stale'}});
 assert.equal(d.choices.children.length,0);
 worker.onmessage({data:{id:worker.id,text:'one hour'}});d.choices.children[0].onclick();
 assert.equal(d.input.value,'show gold one hour now');
 d.timers.get(60000)();assert.equal(worker.ended,true);
 assert.notEqual(await record(d),worker);d.cancel();
});
test('Closing tools, hiding the page or changing language releases a warm model immediately',async()=>{
 for(const action of ['hide','close','change','cancel']){
  const d=harness('whisper'),worker=await record(d);
  worker.onmessage({data:{id:worker.id,text:'gold'}});
  assert.equal(worker.onmessage,null);
  if(action==='hide'){d.document.hidden=true;d.document.visibilitychange();}
  if(action==='close'){d.options.open=false;d.options.toggle();}
  if(action==='change')d.language.onchange();
  if(action==='cancel')d.cancel();
  assert.equal(worker.ended,true);assert.equal(d.choices.children.length,0);
 }
});

test('Whisper padding shortcut preserves each row, final nonzero window and full dimensions',()=>{
 const code=js.slice(js.indexOf('function accelerateWhisper('),js.indexOf('let transcribe;',js.indexOf('function accelerateWhisper(')));
 const accelerate=runInNewContext(code+';accelerateWhisper',{Float32Array});
 const config={n_fft:400,hop_length:160,n_samples:480000,nb_max_frames:3000,feature_size:80};
 let used;
 const original=function(padded){
  const size=used=this.config.nb_max_frames;
  const data=new Float32Array(80*size);
  for(let f=0;f<size;f++){
   const feature=padded.subarray(Math.max(0,f*160-200),f*160+200).some(x=>x!==0)?f+1:0;
   for(let b=0;b<80;b++)data[b*size+f]=b+feature;
  }
  return {data,dims:[80,size]};
 };
 const feature_extractor={config,_extract_fbank_features:original};
 assert.equal(accelerate({processor:{feature_extractor}}),true);
 for(const n of [0,1,159,160,161,31999,32000,320001,479998]){
  const samples=new Float32Array(480000);
  if(n)samples[n-1]=1e-22;
  const full=original.call(feature_extractor,samples);
  const fast=feature_extractor._extract_fbank_features(samples);
  assert.deepEqual([...fast.dims],[80,3000]);
  assert.equal(used,Math.min(3000,Math.ceil((n+200)/160)+1));
  assert.equal(Buffer.compare(Buffer.from(fast.data.buffer),Buffer.from(full.data.buffer)),0);
 }
 assert.equal(config.nb_max_frames,3000);
 assert.equal(accelerate({processor:{feature_extractor:{config:{...config,n_fft:512},_extract_fbank_features:original}}}),false);
});

test('Pause detection requires sustained speech then uninterrupted quiet, rejecting dropouts and isolated clicks',()=>{
 const detect=runInNewContext(js.slice(js.indexOf('function dictationPause('),js.indexOf('function whisperRecorder('))+';dictationPause');
 const listen=detect();
 for(let t=0;t<2000;t+=50)assert.equal(listen(t===200?.2:0,t),false);
 for(let t=2000;t<=2250;t+=50)assert.equal(listen(.03,t),false);
 for(let t=2300;t<3700;t+=50)assert.equal(listen(.001,t),false);
 assert.equal(listen(.006,3700),false);
 for(let t=3750;t<5300;t+=50)assert.equal(listen(.001,t),false);
 assert.equal(listen(0,5300),true);
 const delayed=detect();
 for(let t=0;t<=500;t+=50)delayed(.02,t);
 assert.equal(delayed(0,3000),false);
});
test('A rushed offline phrase retries once, clears both buffers and preserves the first reading on failure',async()=>{
 const source=js.slice(js.indexOf('function whisperThread()'),js.indexOf('const whisperFiles=')).replace('let transcribe;','let transcribe=decode;');
 for(const mode of ['fast','failure','plain','long']){
  const self={postMessage:msg=>self.result=msg},buffers=[];
  const first=mode==='plain'?'Set up gold one hour with EMA 20.':'Set up gold one hour with EM, a 20-in-hour SI-14.';
  const decode=async samples=>{
   buffers.push(samples);assert.equal(samples[0],0.5);
   if(buffers.length===2&&mode==='failure')throw Error('recognition stopped');
   return {text:buffers.length===1?first:'Set up gold one hour with EM, a 20 in RSI 14.'};
  };
  runInNewContext(source+';whisperThread();',{self,Float32Array,decode});
  await self.onmessage({data:{samples:new Float32Array(mode==='long'?320000:16000).fill(.5),id:42}});
  assert.equal(self.result.text,first);assert.equal(self.result.id,42);
  assert.equal(buffers.length,['plain','long'].includes(mode)?1:2);
  assert.equal(!!self.result.alternate,mode==='fast');
  assert.ok(buffers.every(buf=>buf.every(x=>x===0)));
 }
});
test('Both offline readings remain visible and the verified correction requires a separate click',async()=>{
 const d=harness('whisper'),worker=await record(d);
 const text='Set up gold one hour with EM, a 20-in-hour SI-14.';
 const alternate='Set up gold one hour with EM, a 20 in RSI 14.';
 worker.onmessage({data:{id:worker.id,text,alternate}});
 assert.deepEqual(d.choices.children.map(c=>c.textContent),[text,alternate,'Set up gold one hour with EMA 20 and RSI 14.']);
 assert.equal(d.input.value,'show silver now');assert.equal(d.tracks.length,1);
 d.choices.children[2].onclick();assert.equal(d.input.value,'show Set up gold one hour with EMA 20 and RSI 14. now');
});

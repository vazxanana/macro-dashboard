import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {runInNewContext} from 'node:vm';
const source=readFileSync(new URL('../assets/companion-live.js',import.meta.url),'utf8')
 .replace('root.AureumCompanionLive={mount,','root.AureumCompanionLive={deviceDictation,mount,');
function harness(){
 const node=()=>({children:[],style:{},append(...xs){this.children.push(...xs)},get options(){return this.children},
  replaceChildren(){this.children=[]},setAttribute(){},addEventListener(){}});
 const timers=new Map(),records=[],options={...node(),open:true},tools=node();
 const input={...node(),value:'my note',selectionStart:7,selectionEnd:7,maxLength:2000,setRangeText(){assert.fail('unexpected insert')}};
 class R{
  static async available(){return 'available'}
  start(){records.push(this)}
  abort(){this.aborted=true;this.onend?.()}
  result(text,final=true){this.onresult({results:[Object.assign([{transcript:text}],{isFinal:final})]})}
 }
 R.prototype.processLocally=false;
 const w={SpeechRecognition:R,navigator:{language:'en-GB'},document:{...node(),createElement:node},
  setTimeout(fn,ms){const id={fn,ms};timers.set(id,id);return id},clearTimeout(id){timers.delete(id)}};
 w.window=w;runInNewContext(source,w);
 const cancel=w.AureumCompanionLive.deviceDictation({dictation:{tools,input,options},panel:{hidden:false},alive:()=>true,busy:()=>false},()=>false);
 const [language,button,note,choices,,guide]=tools.children[0].children;
 const find=ms=>[...timers.keys()].find(t=>t.ms===ms);
 const fire=ms=>{const t=find(ms);assert.ok(t,'timer '+ms);timers.delete(t);t.fn()};
 return {R,records,language,button,note,choices,guide:guide.children[0],input,cancel,fire,find,timers};
}
test('hung local support check recovers controls and ignores late success after retry',async()=>{
 const h=harness();let resolve;
 h.R.available=()=>new Promise(r=>resolve=r);
 const pending=h.button.onclick();
 assert.equal(h.button.disabled,true);h.fire(8000);
 assert.equal(h.button.disabled,false);assert.equal(h.language.disabled,false);assert.match(h.note.textContent,/timed out/);
 h.R.available=async()=>'available';await h.button.onclick();resolve('available');await pending;
 assert.equal(h.records.length,1);assert.equal(h.records[0].aborted,undefined);h.cancel();
 assert.equal(h.timers.size,0);
});
test('hung install cannot launch the microphone when the browser later reports success',async()=>{
 const h=harness();let resolve;
 h.R.available=async()=>'downloadable';h.R.install=()=>new Promise(r=>resolve=r);
 await h.button.onclick();const pending=h.button.onclick();h.fire(180000);
 assert.equal(h.button.disabled,false);resolve(true);await pending;assert.equal(h.records.length,0);
});
test('guided final without an end event offers review once and keeps the draft',async()=>{
 const h=harness();h.guide.checked=true;await h.button.onclick();
 const r=h.records[0];r.result('circle the last candle');h.fire(450);
 assert.equal(r.aborted,true);assert.match(h.choices.children[0].textContent,/circle the last candle/);
 r.onend();h.fire(350);assert.equal(h.records.length,2);
 h.records[1].result('choose option one');assert.equal(h.find(450),undefined);h.fire(15000);
 assert.match(h.choices.children[0].textContent,/circle the last candle/);
 assert.equal(h.input.value,'my note');h.cancel();assert.equal(h.timers.size,0);
});
test('later interim cancels recovery of an earlier final and an empty round can retry',async()=>{
 const h=harness();h.guide.checked=true;await h.button.onclick();
 const r=h.records[0];r.result('mark supply');r.result('mark demand',false);
 assert.equal(h.find(450),undefined);h.fire(15000);assert.equal(r.aborted,true);
 h.fire(350);assert.equal(h.records.length,2);h.records[1].onerror({error:'no-speech'});
 assert.equal(h.records[1].aborted,true);assert.equal(h.input.value,'my note');h.cancel();
});
test('normal completion and cancellation both disarm missing-end fallback',async()=>{
 const h=harness();h.guide.checked=true;await h.button.onclick();
 const r=h.records[0];r.result('trace ten closes');const delayed=h.find(450);
 r.onend();assert.equal(h.find(450),undefined);h.cancel();delayed.fn();
 assert.equal(h.timers.size,0);assert.equal(h.records.length,1);assert.equal(h.choices.children.length,0);
});

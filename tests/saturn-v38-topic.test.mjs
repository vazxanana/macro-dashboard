import {test} from 'node:test';
import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
const {matchingSentences}=createRequire(import.meta.url)('../assets/companion-live.js');
test('A phrase must match consecutive whole normalized words and returns each sentence once in order',()=>{
 const lines=Object.freeze(['The Café, menu.','Menu in the cafe','Cafe menus','Cafe menu and café menu','Café lunch menu']);
 assert.deepEqual(matchingSentences(lines,'CAFE menu'),[0,3]);
});
test('Only specified market acronyms can match their spelled-out equivalents in either direction',()=>{
 for(const acronym of ['EMA','RSI','MACD','VWAP']){
  const spelled=acronym.split('').join(' ');
  const lines=[acronym+' above',spelled+' above',spelled.split(' ').join('.')+' above',acronym+'s above'];
  assert.deepEqual(matchingSentences(lines,spelled+' above'),[0,1,2]);
  assert.deepEqual(matchingSentences(lines,acronym+' above'),[0,1,2]);
 }
 assert.deepEqual(matchingSentences(['S M A','SMA'],'SMA'),[1]);
});
test('Numeric identifiers match exactly without fuzzy expansion or partial tokens',()=>{
 const lines=['EMA 200','E M A 20','ema 020','EMA20','EMA twenty','EMA 20, next','EMA fast 20'];
 assert.deepEqual(matchingSentences(lines,'ema 20'),[1,5]);
});
test('Empty and malformed input never produces a match',()=>{
 for(const lines of [null,[],['ema',null],{},Array(1)])assert.deepEqual(matchingSentences(lines,'ema'),[]);
 for(const topic of [null,{},'','?!',20])assert.deepEqual(matchingSentences(['EMA 20'],topic),[]);
});
test('Topic lookup keeps decimal prices distinct from whole numbers',()=>{
 const lines=['At 20.5 there was a pause.','At 20 it rose.'];
 assert.deepEqual(matchingSentences(lines,'20'),[1]);
 assert.deepEqual(matchingSentences(lines,'20.5'),[0]);
});
test('Device voice distinguishes questions and gentle repair prompts at the selected pace',()=>{
 const live=createRequire(import.meta.url)('../assets/companion-live.js');
 const voice={localService:true,lang:'en-US',voiceURI:'local'};
 const heard=[];
 const host={SpeechSynthesisUtterance:class{pitch=1},speechSynthesis:{getVoices:()=>[voice],speak:u=>{heard.push([u.pitch,u.rate]);u.onend();},cancel(){}}};
 const device=live.deviceOutput(host,()=>true);
 for(const phrase of ['Which one did you mean?','I missed the last part.','Here is the chart.'])
  device.say(null,phrase,1.1,()=>{});
 assert.deepEqual(heard,[[1.06,1.1],[.96,1.1],[1,1.1]]);
});
test('Adaptive neural startup switches only unstarted sentences to an available local voice',t=>{
 t.mock.timers.enable({apis:['setTimeout']});
 const live=createRequire(import.meta.url)('../assets/companion-live.js');
 const voice={localService:true,lang:'en-US',voiceURI:'local'};
 const heard=[],results=[];
 let ready,finish,stops=0,starts=0;
 const primary={natural:{state:()=>({selected:'bm_george'})},quiet(){stops++;finish(false);},
  aloud(text,done,start){finish=done;ready=start;return true;}};
 const host={SpeechSynthesisUtterance:class{constructor(text){this.text=text;}},
  speechSynthesis:{getVoices:()=>[voice],speak(u){heard.push(u.text);u.onstart();u.onend();},cancel(){}}};
 const d=live.deviceOutput(host,()=>true);
 const speak=(text,adapt=true)=>d.say(primary,text,1,ok=>results.push(ok),()=>starts++,adapt);
 speak('Slow sentence');
 t.mock.timers.tick(1999);
 assert.equal(stops,0);
 t.mock.timers.tick(1);
 ready();finish(true);
 assert.deepEqual(heard,['Slow sentence']);
 assert.deepEqual(results,[true]);
 speak('Already playing');
 ready();ready();t.mock.timers.tick(3000);finish(false);
 assert.deepEqual(results,[true,false]);
 assert.equal(starts,2);
 speak('Interrupted');d.quiet();t.mock.timers.tick(3000);
 speak('Opted out',false);t.mock.timers.tick(3000);finish(true);
 voice.localService=false;
 speak('No local voice');t.mock.timers.tick(3000);finish(true);
 assert.equal(stops,1);
 assert.deepEqual(heard,['Slow sentence']);
 assert.deepEqual(results,[true,false,true,true]);
});

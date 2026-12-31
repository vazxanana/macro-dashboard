import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {runInNewContext} from 'node:vm';
import {createRequire} from 'node:module';
const {deviceOutput,startupPolicy}=createRequire(import.meta.url)('../assets/companion-live.js');
const source=readFileSync(new URL('../assets/companion-live.js',import.meta.url),'utf8');
const helpers=source.match(/^function (?:playbackSummary|playbackSample|playbackAdvice)\([^\n]*\{[\s\S]*?^\}/gm).join('\n');
const alertSpeechSource=source.slice(source.indexOf('const numerals='),source.indexOf('function wholeWords('));
const outSource=source.slice(source.indexOf(' function out(t,done){'),source.indexOf(' function next(){',source.indexOf(' function out(t,done){')));
const {playbackSample,playbackSummary,playbackAdvice}=runInNewContext(helpers+'\n({playbackSample,playbackSummary,playbackAdvice})');
const sample=(engine,startup)=>({engine,startup,ready:200});
test('Neural scheduling is measured separately from player starts and excludes private data',()=>{
 const neural=playbackSample({readyAt:800,ready:200,text:'private'},'neural',1200);
 assert.deepEqual({...neural},sample('neural',400));
 assert.equal(playbackSample({readyAt:800,ready:200},'neural',799),null);
 const only=playbackSummary([neural]);
 assert.match(only,/neural audio scheduling, 600 milliseconds.*400 milliseconds.*does not confirm audible sound/i);
 assert.doesNotMatch(only,/device|player start|private/i);
 const mixed=playbackSummary([neural,sample('device',50),sample('studio',150)]);
 assert.match(mixed,/player start, 300 milliseconds.*device, 50 milliseconds.*studio, 150 milliseconds.*neural audio scheduling, 600 milliseconds/i);
});
test('Neural and delayed fallback samples do not train device versus studio adaptation',()=>{
 const studio=Array(3).fill(sample('studio',600));
 const indirect=[...Array(12).fill(sample('neural',20)),...Array(3).fill({...sample('device',2100),fallback:true})];
 const data=[...studio,...indirect];
 assert.deepEqual(startupPolicy(data,true),{mode:'shorter',studio:600,device:null,wait:450});
 assert.match(playbackAdvice(data,true),/unconfirmed/i);
 assert.doesNotMatch(playbackAdvice(data,true),/was faster/i);
 assert.equal(startupPolicy([...studio,...Array(3).fill(sample('device',30)),...indirect],true).mode,'device');
});
function fixture(){
 let scheduled,finish,native;
 const primary={natural:{state:()=>({selected:'bm_george'})},aloud(text,done,start){scheduled=start;finish=done;return true;},quiet(){finish(false);}};
 const root={SpeechSynthesisUtterance:class{},speechSynthesis:{getVoices:()=>[{localService:true,lang:'en-US'}],speak:u=>{native=u;},cancel(){}}};
 const context={root,awaitingStart:null,turn:1,on:()=>true,H:{alive:()=>true,voice:()=>primary},now:0,
  playbackTimes:[],fallback:deviceOutput(root,()=>true),localOnly:false,fastRemainder:false,adaptStartup:true,
  selectedPack:'bm_george',localEnglish:host=>host.speechSynthesis.getVoices().find(v=>v.localService),
  fine:()=>false,rate:()=>1,paceClock:()=>context.now};
 const out=runInNewContext(helpers+'\n'+alertSpeechSource+'\n'+outSource+'\nout',context);
 const say=()=>{
  context.awaitingStart={readyAt:0,ready:200,mine:1};
  out('Example',()=>{});
 };
 return {context,say,schedule:()=>scheduled(),finish:()=>finish(true),native:()=>native};
}
test('The live output path records one neural scheduling event and preserves direct startup history',()=>{
 const f=fixture(),direct=sample('studio',700);
 f.context.playbackTimes.push(direct);
 for(let i=0;i<14;i++){
  f.say();f.context.now=300+i;f.schedule();f.schedule();f.finish();
 }
 assert.equal(f.context.playbackTimes[0],direct);
 assert.equal(f.context.playbackTimes.length,13);
 assert.deepEqual({...f.context.playbackTimes.at(-1)},sample('neural',313));
});
test('Timeout fallback attributes the native start to a delayed attempt and ignores stale neural scheduling',t=>{
 t.mock.timers.enable({apis:['setTimeout']});
 const f=fixture();
 f.say();t.mock.timers.tick(2000);f.schedule();
 assert.equal(f.context.playbackTimes.length,0);
 f.context.now=2050;f.native().onstart();f.native().onend();
 assert.deepEqual({...f.context.playbackTimes[0]},{...sample('device',2050),fallback:true});
 assert.match(playbackSummary(f.context.playbackTimes),/device, no samples.*fallback delay.*2050 milliseconds/i);
 f.context.localOnly=true;
 f.say();f.context.now=35;f.native().onstart();f.native().onend();
 assert.deepEqual({...f.context.playbackTimes[1]},sample('device',35));
});
test('Long price lists pause between complete quotes without splitting labels or thousands',()=>{
 const neural=readFileSync(new URL('../assets/companion-neural.js',import.meta.url),'utf8');
 const phrases=runInNewContext(neural.slice(neural.indexOf('function chartPronunciation('),neural.indexOf('// Keep margins around soft consonants'))+'\nphrases');
 const text=Array.from({length:18},(_,i)=>'level '+(i+1)+' at 2,'+(540+i)+'.52').join(', ')+'.';
 const parts=phrases(text);
 assert.equal(parts.join(' '),text);
 assert.ok(parts.length>=3);
 assert.ok(parts.every(line=>line.length<=185&&/^level /.test(line)&&/\.52[,.]$/.test(line)));
});

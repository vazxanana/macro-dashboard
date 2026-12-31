import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {runInNewContext} from 'node:vm';
import {createRequire} from 'node:module';
const {deviceOutput,startupIntent}=createRequire(import.meta.url)('../assets/companion-live.js');
const source=readFileSync(new URL('../assets/companion-live.js',import.meta.url),'utf8');
const helpers=source.match(/^function (?:playbackSummary|playbackSample|playbackAdvice)\([^\n]*\{[\s\S]*?^\}/gm).join('\n');
const alertSpeechSource=source.slice(source.indexOf('const numerals='),source.indexOf('function wholeWords('));
const outSource=source.slice(source.indexOf(' function out(t,done){'),source.indexOf(' function next(){',source.indexOf(' function out(t,done){')));
const {playbackSample,playbackSummary,playbackAdvice}=runInNewContext(helpers+'\n({playbackSample,playbackSummary,playbackAdvice})');
const sample=(engine,startup)=>({engine,startup,ready:200});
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

for(const [phrase,mode,limit] of [['Give the neural voice half a second to start','halfStartup',500],['Wait for my neural voice for one second','secondStartup',1000]]){
 test(phrase,t=>{
  assert.equal(startupIntent(phrase),mode);
  t.mock.timers.enable({apis:['setTimeout']});
  const f=fixture();f.context.adaptStartup=limit;f.say();
  t.mock.timers.tick(limit-1);assert.equal(f.native(),undefined);
  t.mock.timers.tick(1);const local=f.native();assert.ok(local);
  f.schedule();assert.equal(f.context.playbackTimes.length,0);
  f.context.now=limit+25;local.onstart();local.onend();assert.equal(f.context.playbackTimes.length,1);
 });
}
test('already scheduled speech never starts a second voice',t=>{
 t.mock.timers.enable({apis:['setTimeout']});
 const f=fixture();f.context.adaptStartup=500;f.say();t.mock.timers.tick(480);f.schedule();
 t.mock.timers.tick(3000);assert.equal(f.native(),undefined);f.finish();
});
test('no device voice keeps the selected pack running',t=>{
 t.mock.timers.enable({apis:['setTimeout']});
 const f=fixture();f.context.root.speechSynthesis.getVoices=()=>[];
 f.context.adaptStartup=500;f.say();t.mock.timers.tick(3000);f.schedule();f.finish();
 assert.equal(f.native(),undefined);assert.equal(f.context.playbackTimes[0].engine,'neural');
});
test('mixed, negative and ambiguous requests leave the wait unchanged',()=>{
 for(const s of ['give the neural voice half a second and delete it','wait one second','do not give the neural voice 1 second'])assert.equal(startupIntent(s),null);
 assert.equal(startupIntent('stop limiting neural startup'),'fixedStartup');
});

import {talk35} from './helpers/talk.mjs';
test('voice conversation can choose, inspect, remember and restore a time limit',async t=>{
 const lines=[];
 const p=await talk35(false,{setup:w=>{w.localStorage={getItem:k=>k.startsWith('aureum.pet.voice.natural.v1.')?'bm_george':null,setItem(){}}},player:{quiet(){},natural:{choose:()=>true,state:()=>({selected:'bm_george',ready:true})},aloud(text,done,start){lines.push(text);start?.();done(true);return true;}}});
 t.after(()=>p.live.dispose());
 const say=async q=>{lines.length=0;await p.voice(q);return lines.join(' ')};
 assert.match(await say('Give the neural voice half a second'),/half a second/);
 assert.match(await say('explain voice startup'),/half a second/);
 await say('Remember my Talk settings');
 await say('Give the neural voice one second');
 assert.match(await say('explain voice startup'),/one second/);
 await say('Restore my Talk settings');
 assert.match(await say('explain voice startup'),/half a second/);
 await say('stop limiting neural startup');
 assert.doesNotMatch(await say('explain voice startup'),/give the neural voice half/);
 assert.deepEqual(p.asked,[]);
});

import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {runInNewContext} from 'node:vm';

const source=file=>readFileSync(new URL('../assets/'+file,import.meta.url),'utf8');
const avatar=source('companion-avatar.js');
const live=source('companion-live.js');
const local={voiceURI:'local',lang:'en-GB',localService:true};
const remote={voiceURI:'remote',lang:'en-US',localService:false};

function start(initial=[]){
 const spoken=[],done=[],listeners=new Set(),timers=new Map();
 let voices=initial;
 const synth={
  getVoices:()=>voices,speak:u=>spoken.push(u),cancel(){},
  addEventListener:(event,f)=>{assert.equal(event,'voiceschanged');listeners.add(f);},
  removeEventListener:(event,f)=>listeners.delete(f)
 };
 const host={module:{exports:{}},speechSynthesis:synth,synth,native:true,
  SpeechSynthesisUtterance:class{constructor(text){this.text=text;}},
  select:{value:initial[0]?.voiceURI||''},pace:{value:1},stop(){},refresh(){},neuralId:()=>null,
  setTimeout:(f,ms)=>{timers.set(f,ms);return f;},clearTimeout:f=>timers.delete(f)};
 runInNewContext(live,host);
 const idle=avatar.slice(avatar.indexOf('function scheduleIdleReply(){'),avatar.indexOf('function reply(value,playback='));
 assert.ok(idle.startsWith('function scheduleIdleReply(){'));
 const primary=runInNewContext('let scheduled=null;'+idle+avatar.slice(avatar.indexOf('let loud=null'),avatar.indexOf('function wake(){if(neural'))+';({aloud,quiet})',host);
 const output=host.module.exports.deviceOutput(host,()=>true);
 const text='A'.repeat(150);
 assert.equal(output.say(primary,text,1,ok=>done.push(ok)),true);
 return {spoken,done,listeners,timers,output,text,load(list){
  voices=list;
  for(const fn of [...listeners])fn();
 }};
}

test('a delayed local voice speaks once without exposing text to the default or remote voice',()=>{
 const p=start();
 assert.equal(p.spoken.length,0);
 assert.deepEqual([...p.timers.values()],[750]);
 p.load([remote]);
 assert.equal(p.spoken.length,0);
 p.load([remote,local]);
 p.load([local]);
 assert.equal(p.listeners.size,0);
 assert.equal(p.spoken.length,1);
 assert.equal(p.spoken[0].voice,local);
 assert.equal(p.spoken[0].text,p.text);
 p.spoken[0].onend();
 assert.deepEqual(p.done,[true]);
 assert.equal(p.timers.size,0);
});
for(const initial of [[],[remote]])test('unavailable local voice reports failure in 750 ms, initial voices '+initial.length,()=>{
 const p=start(initial);
 assert.deepEqual([...p.timers.values()],[750]);
 [...p.timers.keys()][0]();
 p.load([local]);
 assert.deepEqual(p.done,[false]);
 assert.equal(p.spoken.length,0);
 assert.equal(p.listeners.size,0);
 assert.equal(p.timers.size,0);
});
test('interruption prevents a delayed local voice from reading the old reply',()=>{
 const p=start();
 p.output.quiet();
 p.load([local]);
 assert.equal(p.listeners.size,0);
 assert.equal(p.timers.size,0);
 assert.deepEqual(p.spoken,[]);
 assert.deepEqual(p.done,[]);
});
test('a selected local voice starts directly',()=>{
 const p=start([local,remote]);
 assert.equal(p.listeners.size,0);
 assert.equal(p.spoken.length,1);
 assert.equal(p.spoken[0].voice,local);
 p.spoken[0].onend();
 assert.deepEqual(p.done,[true]);
});

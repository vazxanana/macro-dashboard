import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {runInNewContext} from 'node:vm';
const source=readFileSync(new URL('../assets/companion-live.js',import.meta.url),'utf8');
const english={voiceURI:'local',lang:'en-US',localService:true};
function startup(){
 const timers=new Map(),frames=new Map(),listeners=new Set(),spoken=[],done=[],voices=[];
 const host={module:{exports:{}},speechSynthesis:{
  getVoices:()=>voices,speak:u=>spoken.push(u),cancel(){},
  addEventListener:(type,f)=>listeners.add(f),removeEventListener:(type,f)=>listeners.delete(f)
 },SpeechSynthesisUtterance:class{},
 setTimeout:(f,n)=>{timers.set(f,n);return f;},clearTimeout:f=>timers.delete(f),
 requestAnimationFrame:f=>{frames.set(0,f);return 0;},cancelAnimationFrame:id=>frames.delete(id)};
 runInNewContext(source,host);
 const output=host.module.exports.deviceOutput(host,()=>true);
 assert.equal(output.say(null,'Hello',1,ok=>done.push(ok)),true);
 assert.deepEqual([...timers.values()],[750]);
 return {frames,timers,listeners,spoken,done,voices,output,frame:frames.get(0),event:[...listeners][0],deadline:[...timers.keys()][0]};
}
for(const first of ['frame','event','deadline'])test('first usable local voice wins once via '+first,()=>{
 const f=startup();
 f.voices.push(english);
 f[first]();
 assert.equal(f.spoken.length,1);
 assert.equal(f.spoken[0].voice,english);
 assert.equal(f.listeners.size,0);
 assert.equal(f.frames.size,0);
 f.frame();f.event();f.deadline();
 assert.equal(f.spoken.length,1);
 assert.deepEqual(f.done,[]);
 f.spoken[0].onend();
 assert.deepEqual(f.done,[true]);
 assert.equal(f.timers.size,0);
});
test('silent local voice can appear between first frame and deadline',()=>{
 const f=startup();
 f.voices.push({...english,localService:false},{...english,lang:'fr-FR'});
 f.frame();
 assert.equal(f.spoken.length,0);
 f.voices.push(english);
 f.deadline();
 assert.equal(f.spoken[0].voice,english);
 assert.deepEqual(f.done,[]);
});
test('interrupting a device startup discards the queued callbacks',()=>{
 const f=startup();
 f.output.quiet();
 assert.equal(f.frames.size+f.listeners.size+f.timers.size,0);
 f.voices.push(english);
 f.frame();f.event();f.deadline();
 assert.equal(f.spoken.length,0);
 assert.deepEqual(f.done,[]);
});

import {test} from 'node:test';
import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
const {deviceOutput}=createRequire(import.meta.url)('../assets/companion-live.js');

function session(t,mode,events=true){
 t.mock.timers.enable({apis:['setTimeout']});
 const voices=[],listeners=new Set(),spoken=[],starts=[],results=[];
 const local={lang:'en-US',localService:true,voiceURI:'dev'};
 let reads=0,stops=0;
 const synth={getVoices(){reads++;return voices;},speak:u=>spoken.push(u),cancel(){}};
 if(events)Object.assign(synth,{addEventListener:(_,fn)=>listeners.add(fn),removeEventListener:(_,fn)=>listeners.delete(fn)});
 const player=deviceOutput({speechSynthesis:synth,SpeechSynthesisUtterance:class{constructor(text){this.text=text;}}},()=>true);
 const neural={natural:{state:()=>({selected:'am_michael'}),canStart:()=>false},
  aloud(text,done,start){this.done=done;this.start=start;return true;},quiet(){stops++;this.done(false);}};
 assert.ok(player.say(neural,'Testing.',1,ok=>results.push(ok),engine=>starts.push(engine),mode));
 t.after(()=>player.reset());
 return {voices,listeners,spoken,starts,results,local,neural,player,reads:()=>reads,stops:()=>stops,tick:ms=>t.mock.timers.tick(ms)};
}
for(const [mode,deadline] of [['ready',450],[true,2000]])for(const events of [true,false]){
 test('Silent local voice discovery after '+deadline+' ms with events '+events,t=>{
  const f=session(t,mode,events);
  f.tick(deadline);f.voices.push(f.local);
  f.tick(149);assert.equal(f.spoken.length,0);
  f.tick(1);assert.equal(f.spoken.length,1);
  assert.equal(f.spoken[0].voice,f.local);assert.equal(f.stops(),1);
  assert.equal(f.listeners.size,0);
  f.neural.start();f.neural.done(true);
  f.spoken[0].onstart();f.spoken[0].onend();f.tick(4000);
  assert.deepEqual(f.starts,['device']);assert.deepEqual(f.results,[true]);
 });
}
for(const action of ['interrupt','neural starts','adaptation disabled'])test('No delayed takeover after '+action,t=>{
 const f=session(t,action==='adaptation disabled'?false:'ready');
 f.tick(450);
 if(action==='interrupt')f.player.quiet();
 if(action==='neural starts')f.neural.start();
 const reads=f.reads();f.voices.push(f.local);f.tick(5000);
 assert.equal(f.reads(),reads);assert.equal(f.stops(),0);assert.equal(f.spoken.length,0);
});
test('Discovery checks are bounded and exclude remote and non-English voices',t=>{
 const f=session(t,'ready');
 f.voices.push({...f.local,localService:false},{...f.local,lang:'fr-FR'});
 f.tick(450);const reads=f.reads();
 for(const delay of [150,350,750,1500])f.tick(delay);
 assert.equal(f.reads()-reads,4);f.tick(15000);assert.equal(f.reads()-reads,4);
 assert.equal(f.spoken.length,0);assert.equal(f.stops(),0);
});

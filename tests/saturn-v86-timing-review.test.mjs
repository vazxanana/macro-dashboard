import {test} from 'node:test';
import assert from 'node:assert/strict';
import {talk35} from './helpers/talk.mjs';

async function timing(t){
  const s={now:0,studio:[],device:[],played:0};
  const p=await talk35(false,{speechChart:()=>({ready:true,market:'xau',frame:'1h',layout:1,activeChart:1}),setup(w){
    w.atob=atob;w.performance={now:()=>s.now};
    w.SpeechSynthesisUtterance=class{constructor(text){this.text=text;}};
    w.speechSynthesis={getVoices:()=>[{localService:true,voiceURI:'test',lang:'en-US'}],cancel(){},
      speak(u){s.device.push(u.text);s.now+=40;u.onstart();u.onend();}};
    const hear=w.fetch;
    w.fetch=async(url,opt)=>{
      const req=JSON.parse(opt.body);
      if(req.do!=='say')return hear(url,opt);
      s.studio.push(req.text);
      const result={ok:true,json:async()=>({audio:'AA=='})};
      if(s.delay)return new Promise(resolve=>{s.release=()=>resolve(result);});
      s.now+=640;return result;
    };
    w.AudioContext.prototype.decodeAudioData=async()=>({duration:0.1});
    w.AudioContext.prototype.createBufferSource=()=>({connect(){},stop(){},start(){
      s.played++;queueMicrotask(()=>this.onended?.());
    }});
  }});
  p.live.offer({hear:true,say:true});t.after(()=>p.live.dispose());
  return {...p,s};
}
const explain='Explain are ess eye';
const train=['Explain a higher low','Explain a trend line',explain];
test('warm repetitions cannot displace measured cold evidence or change adaptive routing',async t=>{
  const p=await timing(t);
  for(const q of train)await p.voice(q);
  const count=p.s.studio.length;
  for(let i=0;i<19;i++)await p.voice(explain);
  assert.equal(p.s.studio.length,count);
  await p.voice('Check follow-up timing');
  assert.match(p.s.studio.at(-1),/explanations measured, 3\..*cached starts excluded, 19/i);
  await p.voice('Adapt voice startup');
  p.s.delay=true;await p.voice('Compare EMA and SMA');
  assert.equal(typeof p.scheduled.get(450),'function');
  p.s.release();await p.flush();
});
test('reset clears cold and warm statistics without relabelling a cache hit as a cold start',async t=>{
  const p=await timing(t);
  for(const q of [explain,explain,'Reset Talk timing',explain,'Check follow-up timing'])await p.voice(q);
  const report=p.s.studio.at(-1);
  assert.match(report,/measured, 0\..*cached starts excluded, 1/i);
  assert.doesNotMatch(report,/RSI|relative strength|640 milliseconds/i);
});
test('local explanation and timing requests never send content to studio or planner',async t=>{
  const p=await timing(t);
  await p.voice('Use fast local voice');
  const sent=p.s.studio.length;
  for(const q of [explain,'Prefer the studio voice','Check follow-up timing'])await p.voice(q);
  assert.equal(p.s.studio.length,sent);
  assert.deepEqual(p.asked,[]);
  assert.match(p.s.device.at(-1),/measured, 1\./i);
  assert.doesNotMatch(p.s.device.at(-1),/RSI|relative strength/i);
});
for(const end of ['reset','restart'])test('late fallback and studio completion cannot recreate measurements after '+end,async t=>{
  const p=await timing(t);
  await p.voice('Prefer faster replies');
  p.s.delay=true;await p.voice(explain);
  const timeout=p.scheduled.get(450),release=p.s.release;
  assert.equal(typeof timeout,'function');
  p.s.delay=false;
  if(end==='reset')await p.voice('Reset talk timing');
  else{p.live.end();await p.start();}
  const played=p.s.played,local=p.s.device.length;
  timeout();release();await p.flush();
  assert.equal(p.s.played,played);assert.equal(p.s.device.length,local);
  await p.voice('Check follow-up timing');
  assert.match(p.s.studio.at(-1),/no short chart explanations/i);
});

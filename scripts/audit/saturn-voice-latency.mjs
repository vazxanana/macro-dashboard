// node scripts/audit/saturn-voice-latency.mjs: the parts of a live-talk turn that run on the device, before (without assets/saturn-voice.js)
// and after (with it). Offline: the upload, the transcription and the studio voice are network time and are not measured.
import {createRequire} from 'node:module';
import {performance} from 'node:perf_hooks';
import {talk35} from '../../tests/helpers/talk.mjs';
const R=createRequire(import.meta.url),V=R('../../assets/saturn-voice.js'),L=R('../../assets/companion-live.js');
const COMPLETE=['turn markup on','turn the markup on','turn the alerts on','switch the grid on','switch it on','turn that back on','zoom in','zoom in a bit','please zoom back in','can you turn on the sessions',
  'what am I looking at','where are we at','what can you help me with','is the markup on','is the grid on','are the alerts on','is the sound on'];
const chart=()=>({market:'xau',frame:'1h',activeChart:1,layout:1,ready:true});
async function sent(q,on){
  const p=await talk35(false,{speechChart:chart,setup:w=>{if(on)w.AureumSaturnVoice=V;}});
  const t=performance.now();await p.voice(q);
  // a held sentence is dispatched by the wait timer: its length is the delay added after the words arrived
  const wait=p.asked.length?0:Math.max(0,...[...p.scheduled.keys()].filter(ms=>ms>=1000&&ms<=5000));
  const ms=performance.now()-t;p.live.dispose();return {wait,ms};
}
const median=a=>{a.sort((x,y)=>x-y);return a[Math.floor(a.length/2)];};
for(const on of [false,true]){
  const rows=[];for(const q of COMPLETE)rows.push(await sent(q,on));
  console.log((on?'after ':'before')+': extra wait after the words arrive, '+rows.filter(r=>r.wait).length+' of '+rows.length+' complete commands held, median '+median(rows.map(r=>r.wait))+' ms');
}
// when a sentence is taken to have ended (unchanged by this work)
for(const [name,voiced] of [['short sentence (0.8 s)',40],['long sentence (2 s)',100]]){
  const h=L.hearer();for(let i=0;i<voiced;i++)h.push(i%2?.09:.07);let n=0;while(h.push(0)!=='end')n++;
  console.log('pause detection, '+name+': '+(n+1)*20+' ms');
}
const lines=['show nas deck on the five minute','add e may 200 and tell me the price','what do you think about the week ahead for gold'];
let t=performance.now();for(let i=0;i<30000;i++)V.fix(lines[i%3]);console.log('saturn-voice fix: '+((performance.now()-t)/30000).toFixed(4)+' ms a sentence');
const frames=Array.from({length:250},()=>new Int16Array(320).fill(1000));
t=performance.now();for(let i=0;i<50;i++)L.wav(frames);console.log('WAV encoding, 5 s of speech: '+((performance.now()-t)/50).toFixed(2)+' ms');

/* Live talk with the pet (25 Dec 2026, owner: "i want to have live conversation with him"). One tap opens the microphone and it stays open like a call:
   the page itself hears when a sentence starts and ends, the site's own host writes it down (api/ai-tools.js `hear`), the pet's usual ask() answers, and
   the device's own voice (or the neural pack, assets/companion-neural.js) says it aloud. Speak over it and it stops and listens.
   Sound leaves the device only as finished sentences, to the site's host, which keeps none; silence and noise are never sent. Nothing is recorded.
   The pure parts (hearer, spoken, echo, command, wav) are tested in tests/companion-live.test.mjs; scripts/audit/companion-live.cjs talks to it with a made-up microphone. */
(function(root){
'use strict';
const FRAME=20;   // ms in one frame of assets/companion-ear.js

// ---- when somebody speaks. push(loudness) -> 'start', 'end' or null; the room's own noise is learnt while nobody does ----
function hearer(longPause=false){
 let floor=.004,run=0,on=false,quiet=0,voiced=0,echo=0;
 return {
  // over = the pet is speaking: only a clear, lasting voice above what the microphone picks up of the pet itself counts
  push(rms,over=false){
   const line=over?Math.max(.03,floor*4,echo*1.8):Math.max(.011,floor*3);
   if(!on){
    if(rms>line)run++;else{run=Math.max(0,run-2);if(over)echo=Math.max(echo*.995,rms);else floor+=(Math.min(rms,.05)-floor)*(rms<floor?.2:.02);}
    if(run>=(over?13:5)){on=true;voiced=run;run=0;quiet=0;return 'start';}
    return null;
   }
   if(rms>Math.max(.009,floor*2.2)){voiced++;quiet=0;}else quiet++;
   if(quiet*FRAME>=(longPause==="quick"?(voiced*FRAME<=1200?300:480):longPause?1000:voiced*FRAME<=1200?460:600)){on=false;run=0;return 'end';}
   return null;
  },
  voiced:()=>voiced*FRAME,tail:()=>quiet,speaking:()=>on,floor:()=>floor,
  newVoice(){echo=0;},rest(){on=false;run=0;quiet=0;}
 };
}

// ---- finished sentence -> a WAV file as text ----
function wav(frames){
 const n=frames.reduce((s,f)=>s+f.length,0),b=new Uint8Array(44+n*2),v=new DataView(b.buffer),w=(o,t)=>{for(let i=0;i<t.length;i++)b[o+i]=t.charCodeAt(i);};
 w(0,'RIFF');v.setUint32(4,36+n*2,true);w(8,'WAVEfmt ');v.setUint32(16,16,true);v.setUint16(20,1,true);v.setUint16(22,1,true);v.setUint32(24,16000,true);v.setUint32(28,32000,true);v.setUint16(32,2,true);v.setUint16(34,16,true);w(36,'data');v.setUint32(40,n*2,true);
 let o=44;for(const f of frames)for(const x of f){v.setInt16(o,x,true);o+=2;}
 let s='';for(let i=0;i<b.length;i+=8190)s+=btoa(String.fromCharCode.apply(null,b.subarray(i,i+8190)));   // 8190 divides by 3: the pieces join without padding
 return s;
}

// ---- what is written -> what is said: numbers, signs and short forms as a person reads them out ----
const PAIR={EUR:'euro',GBP:'pound',AUD:'aussie',NZD:'kiwi',USD:'dollar',JPY:'yen',CAD:'loonie',CHF:'swiss franc'};
function spoken(value){
 const t=String(value||'').slice(0,5000).replace(/```[\s\S]*?(?:```|$)/g,' The code is on the screen. ').replace(/\[([^\]]+)\]\([^)]+\)/g,'$1').replace(/https?:\/\/\S+/gi,'the link on the screen')
  .split('\n').map(l=>l.replace(/^\s*(?:[•*-]|\d+[.)])\s+/,'').trim()).filter(Boolean).map(l=>/[.!?:,;…]$/.test(l)?l.replace(/:$/,'.'):l+'.').join(' ')
  .replace(/[“”"*_#`]/g,'').replace(/\s*[·|]\s*/g,', ')
  .replace(/\b(\d{4})-(\d\d)-(\d\d)\b/g,(date,y,m,d)=>{
   const time=Date.parse(date+'T00:00:00Z');
   if(!Number.isFinite(time)||new Date(time).toISOString().slice(0,10)!==date)return date;
   return 'January February March April May June July August September October November December'.split(' ')[Number(m)-1]+' '+Number(d)+', '+y;
  })
  .replace(/\b([A-Z]{3})([A-Z]{3})\b/g,(sym,a,b)=>PAIR[a]&&PAIR[b]&&a!==b?PAIR[a]+' '+PAIR[b]:sym)
  .replace(/\b(EMA|SMA|WMA|HMA|ATR|RSI) (\d{1,3}(?:\/\d{1,3}){1,7})\b(?!\/)/gi,(_,type,periods)=>{
   const all=periods.split('/'),last=all.pop();
   return type+' '+all.join(', ')+' and '+last;
  })
  .replace(/(<=|>=|<|>|\u2264|\u2265)\s*(?=[+\u2212-]?\d)/g,(_,sign)=>' '+({'<':'less than','>':'greater than','<=':'at most','>=':'at least','\u2264':'at most','\u2265':'at least'})[sign]+' ')
  .replace(/([:=,;])(?=[+\u2212-]\d)/g,'$1 ')
  .replace(/\b(\d+(?:\.\d+)?)\s*(?:bps|bp)\b/gi,(_,n)=>n+(Number(n)===1?' basis point':' basis points'))
  .replace(/\b(\d+[mhdw])\/(?=\d+[mhdw]\b)/g,'$1 and ')
  .replace(/\b(\d+)([HdwDW])\b/g,(_,n,u)=>n+' '+({h:'hour',d:'day',w:'week'})[u.toLowerCase()]+(n==='1'?'':'s'))
  .replace(/\bXAU\/?USD\b/gi,'gold').replace(/\bXAG\/?USD\b/gi,'silver').replace(/\b([A-Z]{3})\/([A-Z]{3})\b/g,(m,a,b)=>PAIR[a]&&PAIR[b]?PAIR[a]+' '+PAIR[b]:m)
  .replace(/\bDXY\b/g,'the dollar index').replace(/\bNAS100\b|\bNQ\b/g,'Nasdaq').replace(/\bSPX500\b/g,'S and P 500').replace(/\bVWAP\b/g,'vee wap').replace(/\bATR\b/g,'average range')
  .replace(/\b([01]?\d|2[0-3]):([0-5]\d) UTC\b/g,(_,h,m)=>{
   const hour=Number(h);
   if(m==='00'&&(hour===0||hour===12))return (hour?'noon':'midnight')+' UTC';
   return (hour%12||12)+(m==='00'?'':m[0]==='0'?' oh '+m[1]:' '+m)+(hour<12?' A M':' P M')+' UTC';
  }).replace(/\bUTC\b/g,'U T C')
  .replace(/\bM(\d+)\b/g,'$1 minute').replace(/\bH(\d+)\b/g,'$1 hour')
  .replace(/\b(\d+)-(minute|hour)\b/g,'$1 $2').replace(/\b(\d+) ?h ?(\d+) ?m(?:in)?\b/g,(m,h,x)=>h+(h==='1'?' hour ':' hours ')+x+' minutes').replace(/\b(\d+) ?m(?:in)?\b(?![\w/])/g,(m,x)=>x+(x==='1'?' minute':' minutes')).replace(/\b(\d+) ?h\b/g,(m,x)=>x+(x==='1'?' hour':' hours'))
  .replace(/(\d),(?=\d{3}\b)/g,'$1').replace(/(^|[\s(])[−-](?=[\d$])/g,'$1minus ').replace(/(^|[\s(])\+(?=[\d$])/g,'$1plus ').replace(/(\d)\.(\d*?)0+(?!\d)/g,(m,a,b)=>b?a+'.'+b:a)
  .replace(/(\d)\s*%/g,'$1 percent').replace(/\b(?:up|down) 0 percent\b/g,'unchanged').replace(/(\d)R\b/g,'$1 R').replace(/\s*\(([^)]*)\)/g,', $1').replace(/\s*[–—]\s*/g,', ').replace(/→/g,' to ').replace(/\s+([,.!?])/g,'$1').replace(/,\s*,/g,',').replace(/([,;])\./g,'.').replace(/\s+/g,' ').trim();
 return (t.match(/.+?(?:[.!?…]+(?=\s|$)|$)/g)||[]).map(x=>x.trim()).filter(x=>/[a-z0-9]/i.test(x));
}
// the first breath of an answer, and what is left for "go on"
function breath(list,max=300){
 let n=0,i=0;while(i<list.length&&i<4&&(i===0||n+list[i].length<=max)){n+=list[i].length;i++;}
 return {now:list.slice(0,i),rest:list.slice(i)};
}

// ---- did the microphone only hear the pet itself? most of its words are the ones just said ----
const words=t=>String(t||'').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g,'').match(/[a-z0-9]+/g)||[];
function echo(heard,said){
 const h=words(heard),o=words(said);if(h.length<3)return false;const s=new Set(o),two=new Set(o.map((w,i)=>w+' '+o[i+1]));
 return h.filter(w=>s.has(w)).length/h.length>=.75&&h.slice(1).filter((w,i)=>two.has(h[i]+' '+w)).length/(h.length-1)>=.5;   // and in his order: a long answer holds most small words
}
// ---- the words that steer the talk itself ----
function command(text){
 const t=words(text).join(' ').replace(/^(?:ok|okay|alright|thanks|thank you|please|saturn|hyperion|atassa) (?=.)/,'').replace(/ (?:please|saturn|hyperion|atassa|now|thanks)$/,'');
 if(/^(?:good ?bye|bye|bye bye|end (?:the )?(?:call|conversation|talk)|hang up|stop listening|that s all|that is all|talk (?:to you )?later|tchau|adeus|ate logo)$/.test(t))return 'end';
 if(/^(?:stop|shut up|be quiet|quiet|enough|wait|hold on|cancel|never ?mind|para|chega|espera)$/.test(t))return 'hush';
 if(t==='remember my talk settings')return 'saveTalk';
 if(t==='forget my talk settings')return 'forgetTalk';
 if(t==='check saved talk settings')return 'inspectTalk';
 if(t==='restore my talk settings')return 'restoreTalk';
 if(t==='skip the next greeting')return 'skipHello';
 if(t==='switch back to usual playback')return 'usualPlayback';
 if(t==='use quick pauses')return 'quickPause';
 if(t==='speed up talk')return 'fastTalk';
 if(t==='give me longer pauses')return 'longPause';
 if(t==='use normal pauses')return 'normalPause';
 if(t==='use fast local voice')return 'local';
 if(t==='try another local voice')return 'cycle';
 if(t==='resume missed audio')return 'resumeMissed';
 if(t==='test local audio')return 'testLocal';
 if(t==='repeat using local voice')return 'repeatLocal';
 if(t==='check voice status')return 'voiceStatus';
 if(t==='keep spoken replies short')return 'brief';
 if(t==='normal spoken replies')return 'normal';
 if(t==='count answer sentences')return 'countAnswer';
 if(t==='read numbered answer')return 'numberAnswer';
 const ending=/^read (?:the )?last ([a-z0-9]+) sentences$/.exec(t);
 if(ending)return 'seek:read last sentences '+ending[1];
 if(/^(?:read sentences |read from sentence |compare sentences |read last sentences )/.test(t))return 'seek:'+t;
 if(t==='restart the answer')return 'restart';
 if(t==='read the last sentence')return 'lastSentence';
 if(t==='how much is left to hear')return 'remaining';
 const sentence=/^read sentence ([1-9]\d{0,2}|one|two|three|four|five|six|seven|eight|nine|ten)$/.exec(t);
 if(sentence)return 'sentence:'+(Number(sentence[1])||'zero one two three four five six seven eight nine ten'.split(' ').indexOf(sentence[1]));
 if(/^(?:repeat(?: that)?|say (?:that|it) again|again|what did you say|pardon|sorry what|repete|outra vez)$/.test(t))return 'again';
 if(/^(?:go on|carry on|continue|more|tell me more|and the rest|the rest|keep going|continua|mais)$/.test(t))return 'more';
 if(/^(?:(?:speak |talk |go |a (?:bit|little) )*(?:slower|slow down|more slowly))(?: please)?$/.test(t))return 'slow';
 if(/^(?:(?:speak |talk |go |a (?:bit|little) )*(?:faster|speed up|quicker))(?: please)?$/.test(t))return 'fast';
 return null;
}
// ---- a word that only says "I'm with you" ----
const nod=t=>/^(?:yeah|yes|yep|yup|ok|okay|right|sure|m+h*m*|mhm|uh|huh|aha|ah|oh|hm+|i see|got it|cool|nice|wow|great|good|sim|pois|claro|ta|certo)(?: (?:yeah|yes|yep|yup|ok|okay|right|sure|m+h*m*|mhm|uh|huh|aha|ah|oh|hm+|i see|got it|cool|nice|wow|great|good|sim|pois|claro|ta|certo))*$/.test(words(t).join(' '));
// ---- a sentence that is plainly not finished: it stops on a joining word, or trails off ----
const open=t=>/(?:,|…|\.\.\.|-)$/.test(String(t).trim())||/ (?:and|but|or|so|because|if|when|the|a|an|my|to|of|for|with|on|at|in|from|about|than|then|is|are|was|what|how|um|uh|e|mas|ou|de|para|com|que)$/.test(' '+words(t).join(' '))&&!/\?\s*$/.test(t)&&words(t).length>1;
// ---- the studio voice: sentences spoken by the site's voice service (api/_pet-voice.js), for the owner, Fred and Macro. The next sentence is fetched while this one is
// said; the few lines he says every day are kept on the device. done(null) = it could not: the device's own voice takes over for the rest of the talk ----
function studio(who,kept,alive=()=>true){
 let ctx,src=null,gen=0,timer=0;const got=new Map(),BOX='aureum-pet-voice-v1';
 const pendingAudio=new Map();
 function cancelAudio(){
  for(const [p,request] of pendingAudio){
   if(got.get(request.key)===p)got.delete(request.key);
   request.control.abort();clearTimeout(request.timer);
  }
  pendingAudio.clear();
 }
 async function load(text,rate,signal){
  const url='/pet-voice/'+who+'/'+rate+'/'+encodeURIComponent(text);let box=null;
  if(kept.includes(text))try{box=await caches.open(BOX);const hit=await box.match(url);if(hit)return await hit.arrayBuffer();}catch{box=null;}
  if(signal.aborted||!alive())throw Error('stopped');
  const r=await fetch('/api/ai-tools',{method:'POST',credentials:'same-origin',headers:{'Content-Type':'application/json'},body:JSON.stringify({do:'say',text,pace:rate}),signal});if(!r.ok)throw Error('refused');
  const raw=atob((await r.json()).audio),b=new Uint8Array(raw.length);for(let i=0;i<raw.length;i++)b[i]=raw.charCodeAt(i);
  if(box)box.put(url,new Response(b.slice())).catch(()=>{});return b.buffer;
 }
 function get(text,rate){
  const key=rate+'|'+text;
  if(got.has(key))return got.get(key);
  const control=new AbortController();
  const timer=setTimeout(()=>control.abort(),9000);
  const p=load(text,rate,control.signal);
  got.set(key,p);pendingAudio.set(p,{key,control,timer});
  const clear=()=>{pendingAudio.delete(p);clearTimeout(timer);};
  p.then(clear,()=>{clear();if(got.get(key)===p)got.delete(key);});
  if(got.size>14)got.delete(got.keys().next().value);
  return p;
 }
 return {
  wake(){try{ctx=ctx||new (window.AudioContext||window.webkitAudioContext)();ctx.resume().catch(()=>{});}catch{}},
  ahead(text,rate){if(text&&text.length<=400)get(text,rate).catch(()=>{});},
  speak(text,rate,done,started){
   const mine=++gen,end=ok=>{if(mine!==gen)return;gen++;src=null;clearTimeout(timer);if(ok===null)cancelAudio();if(alive())done(ok);};this.wake();
   timer=setTimeout(()=>end(null),localEnglish(root)?1200:3500);
   get(text,rate).then(b=>mine===gen?ctx.decodeAudioData(b.slice(0)):null).then(sound=>{
    if(mine!==gen)return;if(!alive()){this.quiet();return;}clearTimeout(timer);if(ctx.state!=='running')throw Error('asleep');src=ctx.createBufferSource();src.buffer=sound;src.connect(ctx.destination);src.onended=()=>end(true);src.start();timer=setTimeout(()=>end(true),sound.duration*1000+2500);started?.();
   }).catch(()=>end(null));
  },
  quiet(){gen++;cancelAudio();clearTimeout(timer);if(src){src.onended=null;try{src.stop();}catch{}src=null;}},close(){this.quiet();ctx?.close().catch(()=>{});ctx=null;got.clear();}
 };
}
// Keep 160 ms after the final detected sound. Never trim a forced duration cutoff.
function speechFrames(frames,quiet){
 const trim=Math.max(0,quiet-8);
 return trim?frames.slice(0,-trim):frames;
}
function localVoices(host){
 try{return host.speechSynthesis.getVoices().filter(v=>v.localService===true&&/^en(?:-|_|$)/i.test(v.lang));}catch{return [];}
}
function localEnglish(host){return localVoices(host)[0];}
function deviceOutput(host,alive){
 let active=null,timer,waiting,generation=0,preferred=null;
 let synth;try{synth=host.speechSynthesis;}catch{}
 function clear(){
  clearTimeout(timer);
  if(waiting)synth?.removeEventListener?.('voiceschanged',waiting);
  waiting=null;
 }
 function quiet(){
  generation++;clear();
  if(!active)return;
  active=null;
  try{synth.cancel();}catch{}
 }
 function reset(){quiet();preferred=null;}
 function say(primary,text,rate,done){
  quiet();
  const mine=generation,current=()=>mine===generation&&alive();
  const complete=ok=>{if(!current())return;generation++;clear();active=null;done(ok);};
  let attempted=false;
  function retry(){
   if(attempted||!current())return false;
   attempted=true;
   const list=localVoices(host);
   if(!list.length){
    if(!synth?.addEventListener||!synth.removeEventListener)return false;
    waiting=()=>{
     if(mine!==generation)return;
     if(!alive()){clear();return;}
     const loaded=localVoices(host);
     if(loaded.length){clear();if(!play(loaded.slice(0,3)))complete(false);}
    };
    synth.addEventListener('voiceschanged',waiting);
    timer=setTimeout(()=>{if(mine===generation){clear();complete(false);}},750);
    return true;
   }
   return play(list.slice(0,3));
  }
  function play(list){
   if(!current()||!list.length)return false;
   const voice=list[0];
   let started=false;
   try{
    const u=new host.SpeechSynthesisUtterance(text);
    u.voice=voice;u.lang=voice.lang;u.rate=rate;active=u;
    const valid=()=>active===u&&current();
    const fail=()=>{
     if(!valid())return;
     active=null;clear();
     if(started||list.length<2||!play(list.slice(1,3)))complete(false);
    };
    u.onstart=()=>{
     if(!valid())return;
     started=true;clearTimeout(timer);
     timer=setTimeout(()=>{if(valid()){active=null;try{synth.cancel();}catch{}complete(false);}},4000+text.length*110);
    };
    u.onend=()=>{if(valid()){preferred=voice.voiceURI||null;complete(true);}};
    u.onerror=fail;
    timer=setTimeout(()=>{
     if(!valid())return;
     if(synth.speaking){u.onstart();return;}
     u.onend=u.onerror=null;
     try{synth.cancel();}catch{}
     fail();
    },1800);
    synth.speak(u);return true;
   }catch{active=null;clear();return list.length>1&&play(list.slice(1,3));}
  }
  const known=preferred&&localVoices(host).find(v=>v.voiceURI===preferred);
  if(known)return play([known,...localVoices(host).filter(v=>v.voiceURI!==preferred).slice(0,2)]);
  let expired=false;
  try{
   if(primary?.aloud(text,ok=>{
    if(expired||!current()||attempted)return;
    clearTimeout(timer);
    if(ok===false&&retry())return;
    complete(ok);
   })){
    if(current()&&!attempted)timer=setTimeout(()=>{
     if(!current()||attempted)return;
     expired=true;
     try{primary.quiet?.();}catch{}
     complete(false);
    },5000+Math.ceil(text.length*120/Math.max(.5,Number(rate)||1)));
    return true;
   }
  }catch{}
  return attempted||retry();
 }
 function cycle(){
  const choices=[...new Map(localVoices(host).filter(v=>v.voiceURI).map(v=>[v.voiceURI,v])).values()];
  if(choices.length<2)return false;
  const i=choices.findIndex(v=>v.voiceURI===preferred);
  preferred=choices[(Math.max(0,i)+1)%choices.length].voiceURI;
  return true;
 }
 return {say,quiet,reset,cycle,choice:()=>preferred,select:id=>{preferred=id||null;}};

}
const pure={speechFrames,deviceOutput,studio,hearer,wav,spoken,breath,echo,command,nod,open};
if(typeof module==='object'&&module.exports){module.exports=pure;return;}

const el=(tag,cls,text)=>{const e=document.createElement(tag);if(cls)e.className=cls;if(text!=null)e.textContent=text;return e;};
const svg=d=>'<svg viewBox="0 0 24 24" aria-hidden="true">'+d+'</svg>';
const WAVE=svg('<path d="M4 10v4M8 7v10M12 4v16M16 7v10M20 10v4"/>'),MIC=svg('<rect x="9" y="3" width="6" height="11" rx="3"/><path d="M5 11a7 7 0 0 0 14 0M12 18v3"/>'),OFF=svg('<rect x="9" y="3" width="6" height="11" rx="3"/><path d="M5 11a7 7 0 0 0 14 0M12 18v3M4 4l16 16"/>'),END=svg('<path d="M6 6l12 12M18 6L6 18"/>');
const HELLO=['I’m here. What’s on your mind?','Hey. I’m listening.','Go ahead, I’m all ears.'],WAIT=['One moment.','Let me look.','Give me a second.'],KEY='aureum.pet.live.v1',VOICE='aureum.pet.voice.natural.v1',OWN='aureum.pet.voice.own.v1',NOTE='Your finished sentences go to the site’s own host to be written down. No recording is kept.',IDLE=180000,LONGEST=28000;

// H: {root,panel,chat,form,hello,name,face(),voice(),ask(q),stop(),busy(),alive(),toggle(on)}
function mount(H){
 // Only normalized chart instructions are retained, never a transcript.
 let voiceSetup=null;
 const numerals='zero one two three four five six seven eight nine ten eleven twelve thirteen fourteen fifteen sixteen seventeen eighteen nineteen'.split(' ');
 const tens='x x twenty thirty forty fifty sixty seventy eighty ninety'.split(' ');
 function wholeWords(text){
  const pair=words=>{
   if(words.length===1&&numerals.includes(words[0]))return numerals.indexOf(words[0]);
   const t=tens.indexOf(words[0]),n=words.length===1?0:numerals.indexOf(words[1]);
   return t>=2&&words.length<=2&&n>=0&&n<=9&&(words.length===1||n>0)?10*t+n:null;
  };
  const group=words=>{
   if(words[1]!=='hundred')return pair(words);
   const h=numerals.indexOf(words[0]);
   if(h<1||h>9)return null;
   if(words.length===2)return h*100;
   const rest=pair(words.slice(words[2]==='and'?3:2));
   return rest?h*100+rest:null;
  };
  const words=text.replace(/\b(twenty|thirty|forty|fifty|sixty|seventy|eighty|ninety)-(?=[a-z])/g,'$1 ').split(' ');
  const i=words.indexOf('thousand');
  if(i<0)return group(words);
  const high=group(words.slice(0,i));
  if(!high)return null;
  if(i===words.length-1)return high*1000;
  const low=group(words.slice(words[i+1]==='and'?i+2:i+1));
  return low?high*1000+low:null;
 }
 function priceWords(text){
  const digits=s=>s.split(' ').map(x=>numerals.indexOf(x)).map(n=>n>=0&&n<=9?n:'?').join('');
  const [integer,fraction,...extra]=text.split(' point ');
  if(extra.length)return null;
  const whole=integer.startsWith('digits ')?digits(integer.slice(7)):/^\d+$/.test(integer)?integer:wholeWords(integer);
  if(whole===null)return null;
  const tail=fraction===undefined?'':/^\d+$/.test(fraction)?fraction:digits(fraction);
  return String(whole)+(tail?'.'+tail:'');
 }
 function draftStep(q){
  const named=/^add (ema|sma|wma|hma|atr|rsi) ([a-z -]{1,80})$/.exec(q);
  if(named)q='add '+named[1]+' '+wholeWords(named[2]);
  if(/^mark level [a-z0-9 -]{1,140}$/.test(q))q='mark level '+priceWords(q.slice(11));
  const level=/^mark level ((?:0|[1-9]\d{0,7})(?:\.\d{1,8})?)$/.exec(q);
  if(level){
   const value=Number(level[1]),fixed=value.toFixed(8);
   const canonical=n=>n.replace(/(\.\d*?)0+$/,'$1').replace(/\.$/,'');
   if(value<=0||canonical(fixed)!==canonical(level[1]))return null;
   return 'mark level '+canonical(fixed);
  }
  if(/^(?:add (?:ema|sma|wma|hma|atr|rsi) [1-9]\d{0,2}|mark previous (?:day|week) high and low)$/.test(q))return q;
  return null;
 }
 function draftTarget(base){
  const plan=root.AureumPetTasks?.plan?.(base);
  const chart=plan?.[0];
  return plan?.length===1&&chart.do==='chart'&&chart.market&&chart.frame?chart:null;
 }
 function currentChart(){
  try{
   const state=H.chartState?.();
   if(!state||state.ready!==true)return null;
   const key=root.AureumPetTasks.handoffMarket(state);
   const market=({xau:'gold',xag:'silver',wtico:'oil',eurusd:'eurusd',gbpusd:'gbpusd'})[key];
   if(typeof market!=='string')return null;
   const frame=['1m','5m','15m','30m','1h','4h'].find(tf=>root.AureumPetTasks.handoffTarget({market:key,frame:tf},state)?.matches);
   if(!frame)return null;
   const all=state.indicators;
   const studies=Array.isArray(all)&&all.length<12&&all.every(x=>typeof x==='string'&&/^(?:ema|sma|wma|hma|rsi|atr) [1-9]\d{0,2}$/i.test(x))?
    [...new Set(all.map(x=>'add '+x.toLowerCase()))]:null;
   return {base:'show '+market+' '+frame,studies};
  }catch{return null;}
 }
 let coaching=null,studyGoal=null,parked=null,clarification=null,pausedPlan=null;
 let preferences=[],repairVotes=[];
 const preference=()=>{
  const fixed=preferences.filter(x=>x.value==='charts').length,periods=preferences.length-fixed;
  return {fixed,periods,lean:Math.abs(fixed-periods)>=2?(fixed>periods?'charts':'periods'):null};
 };
 const tips={
  duplicate:'Repeated additions. Read the voice setup before adding another study.',
  capacity:'Draft capacity reached. Check the voice draft for free slots.',
  transfer:'Prices belong to one market. Review levels before switching markets.',
  periods:'Incompatible periods. List compatible voice intervals before scaling.',
  panels:'Conflicting comparison targets. List voice panels before adding another.'
 };
 function coachingNote(kind,message){
  if(!coaching?.enabled||!voiceSetup)return {message};
  const seen=voiceSetup.flags||(voiceSetup.flags=new Set());
  if(seen.has(kind))return {message};
  seen.add(kind);
  const n=coaching.counts[kind]=Math.min(99,(coaching.counts[kind]||0)+1);
  return {message:n<2?message:message+' Seen in '+n+' drafts. '+tips[kind]};
 }
 // Exhaustively compare at most six intervals for each of three secondary panels.
 function solveIntervals(targets,studies,units,pinned,enumerate=false){
  const original=targets.map(x=>x.split(' ')[2]),anchor=units[original[0]];
  const allowed=Object.keys(units).filter(tf=>studies.every(x=>{
   const bars=Number(x.split(' ')[2])*anchor/units[tf];
   return Number.isInteger(bars)&&bars>=1&&bars<=999;
  }));
  const plans=[];
  function visit(next,changed,distance){
   const i=next.length;
   if(i===targets.length){plans.push({next,changed,distance});return;}
   for(const tf of allowed){
    const target=targets[i].replace(/[^ ]+$/,tf);
    if(next.includes(target)||(targets[i]===pinned&&target!==pinned))continue;
    visit([...next,target],changed+Number(tf!==original[i]),distance+Math.abs(Math.log2(units[tf]/units[original[i]])));
   }
  }
  visit([targets[0]],0,0);
  plans.sort((a,b)=>a.changed-b.changed||a.distance-b.distance);
  if(enumerate)return plans;
  const best=plans[0];
  return {allowed,best,ties:best?plans.filter(x=>x.changed===best.changed&&Math.abs(x.distance-best.distance)<1e-9):[]};
 }
 // Solve each indicator family as an ordered assignment, not independent rounding.
 function fitPeriods(parts,allowed,budget,locks,longer){
  const next=parts.slice();
  for(const type of new Set(parts.map(x=>x.split(' ')[1]))){
   const rows=parts.map((x,i)=>({i,x,n:Number(x.split(' ')[2])})).filter(r=>r.x.split(' ')[1]===type).sort((a,b)=>a.n-b.n);
   let prior=Array(allowed.length+1).fill({cost:0,values:[]});
   for(const row of rows){
    const current=[null];
    for(let j=0;j<allowed.length;j++){
     const value=allowed[j],delta=Math.abs(value-row.n),prev=prior[j],best=current[j];
     const take=prev&&delta<=budget&&(!delta||!locks.includes(row.x))&&
      (!best||prev.cost+delta<best.cost||(longer&&prev.cost+delta===best.cost));
     current.push(take?{cost:prev.cost+delta,values:prev.values.concat(value)}:best);
    }
    prior=current;
   }
   const end=prior[allowed.length];
   if(!end)return null;
   rows.forEach((r,i)=>next[r.i]='add '+type+' '+end.values[i]);
  }
  return next;
 }
 // Candidate anchor bars determine all other values by exact integer ratios.
 function proportionalFit(parts,allowed,budget,locks,longer){
  const values=parts.map(x=>Number(x.split(' ')[2])),usable=new Set(allowed);
  let best=null,cost=Infinity;
  for(const first of allowed){
   const next=values.map(n=>first*n/values[0]);
   if(next.some((n,i)=>!usable.has(n)||Math.abs(n-values[i])>budget||(n!==values[i]&&locks.includes(parts[i]))))continue;
   const total=next.reduce((sum,n,i)=>sum+Math.abs(n-values[i]),0);
   if(total<cost||(longer&&total===cost)){
    cost=total;best=parts.map((x,i)=>x.replace(/[0-9]+$/,String(next[i])));
   }
  }
  return best;
 }
 // Sorted periods have monotone bounds. The first available period leaves
 // maximal room for later entries of that family, including fixed goal periods.
 function diagnoseFit(targets,parts,units,focus,locks,limit){
  const frame=targets[0].split(' ')[2],anchor=units[frame],families=new Map();
  for(const x of parts){
   const [,type,n]=x.split(' ');
   if(!families.has(type))families.set(type,[]);
   families.get(type).push({n:Number(n),locked:locks.includes(x)});
  }
  for(const rows of families.values())rows.sort((a,b)=>a.n-b.n);
  const ranges=new Map();
  const layouts=solveIntervals(targets,[],units,null,true);
  function possible(budget,hold,protect){
   for(const layout of layouts){
    if(hold&&layout.next[targets.indexOf(focus)]!==focus)continue;
    const frames=[...new Set(layout.next.map(x=>x.split(' ')[2]))].sort();
    const signature=frames.join('|');
    if(!ranges.has(signature)){
     const first=Array.from({length:999},(_,i)=>i+1).find(k=>frames.every(tf=>k*anchor%units[tf]===0));
     const max=Math.min(...frames.map(tf=>Math.floor(999*units[tf]/anchor)));
     ranges.set(signature,{first,max});
    }
    const {first,max}=ranges.get(signature);
    if(!first)continue;
    let valid=true;
    for(const rows of families.values()){
     let prior=0;
     for(const row of rows){
      const span=protect&&row.locked?0:budget;
      const value=Math.ceil(Math.max(1,prior+1,row.n-span)/first)*first;
      if(value>max||value>row.n+span){valid=false;break;}
      prior=value;
     }
     if(!valid)break;
    }
    if(valid)return true;
   }
   return false;
  }
  const lines=[];let minimum=null;
  if(possible(999,!!focus,true)){
   let lo=limit+1,hi=999;
   while(lo<hi){
    const mid=Math.floor((lo+hi)/2);
    if(possible(mid,!!focus,true))hi=mid;else lo=mid+1;
   }
   minimum=lo;
   lines.push('Smallest feasible limit with current constraints, '+lo+' bars per study.');
  }else lines.push('Increasing the adjustment limit alone cannot solve this.');
  const unlock=focus&&possible(limit,false,true);
  const unprotect=locks.length&&possible(limit,!!focus,false);
  if(unlock)lines.push('Releasing focus alone would work within the original limit.');
  if(unprotect)lines.push('Allowing goal changes alone would work within the original limit.');
  if(focus&&locks.length&&!unlock&&!unprotect&&possible(limit,false,false))
   lines.push('Both focus and goal constraints would have to change at this limit.');
  if(focus){
   const tf=focus.split(' ')[2];
   const blockers=locks.filter(x=>{
    const bars=Number(x.split(' ')[2])*anchor/units[tf];
    return !Number.isInteger(bars)||bars>999;
   });
   if(blockers.length)lines.push('Incompatible with locked '+tf+', '+blockers.map(x=>x.slice(4)).join(', ')+'.');
  }
  return {message:lines.join(' '),minimum,unlock:!!unlock,unprotect:!!unprotect,both:!!(focus&&locks.length&&!unlock&&!unprotect&&possible(limit,false,false))};
 }
 function spokenFrame(label){
  const names={'one minute':'1m','five minutes':'5m','fifteen minutes':'15m','thirty minutes':'30m','one hour':'1h','four hours':'4h'};
  return Object.hasOwn(names,label)?names[label]:/^(1m|5m|15m|30m|1h|4h)$/.test(label)?label:null;
 }
 // Reserve exact studies first. Each remaining visible study may cover just one goal.
 function matchDurations(rows,visible,unit,limit){
  const open=rows.filter(r=>!visible.includes(r.target));
  const pool=visible.filter(x=>!rows.some(r=>r.target===x));
  // Track up to seven goals rather than all subsets of visible and queued studies.
  const size=1<<open.length,options=open.map(()=>new Set());
  const edges=pool.map(step=>{
   const [,type,n]=step.split(' ');
   return open.flatMap((r,i)=>{
    const delta=Math.abs(Number(n)*unit-r.span);
    return type===r.type&&delta<=limit?[{i,bit:1<<i,delta}]:[];
   });
  });
  const costs=[new Float64Array(size).fill(Infinity)];
  costs[0][0]=0;
  let counts=new Float64Array(size);counts[0]=1;
  for(const candidates of edges){
   const prior=costs.at(-1),next=prior.slice(),ways=counts.slice();
   for(let mask=0;mask<size;mask++){
    if(!counts[mask])continue;
    for(const {bit,delta} of candidates){
     if(mask&bit)continue;
     const dest=mask|bit,value=prior[mask]+delta;
     if(value<next[dest]){next[dest]=value;ways[dest]=counts[mask];}
     else if(value===next[dest])ways[dest]+=counts[mask];
    }
   }
   costs.push(next);counts=ways;
  }
  let best=null,states=new Set(),assignments=0;
  for(let mask=0;mask<size;mask++){
   if(!counts[mask])continue;
   let missing=0,blocked=0;
   for(let i=0;i<open.length;i++)if(!(mask&(1<<i))){missing++;if(!open[i].target)blocked++;}
   const cost=costs.at(-1)[mask];
   if(best&&(blocked>best.blocked||blocked===best.blocked&&(missing>best.missing||missing===best.missing&&cost>best.cost)))continue;
   if(!best||blocked!==best.blocked||missing!==best.missing||cost!==best.cost){
    states.clear();assignments=0;best={blocked,missing,cost};
   }
   states.add(mask);assignments+=counts[mask];
  }
  const gapSets=[...states].map(mask=>open.filter((_,i)=>!(mask&(1<<i))));
  for(const mask of states)options.forEach((set,i)=>{if(!(mask&(1<<i)))set.add(null);});
  // Trace every optimum so tied assignments never become arbitrary edits.
  for(let j=pool.length-1;j>=0;j--){
   const prior=new Set();
   for(const mask of states){
    const value=costs[j+1][mask];
    if(costs[j][mask]===value)prior.add(mask);
    for(const {i,bit,delta} of edges[j]){
     if((mask&bit)&&costs[j][mask^bit]+delta===value){
      prior.add(mask^bit);options[i].add(pool[j]);
     }
    }
   }
   states=prior;
  }
  return {...best,open,options,assignments,gapSets};
 }
 // Match non-integral targets first because adding them exactly is impossible.
 function durationFrontier(rows,visible,unit){
  const open=rows.filter(r=>!visible.includes(r.target)).sort((a,b)=>Number(!!a.target)-Number(!!b.target));
  const pool=visible.filter(x=>!rows.some(r=>r.target===x));
  const edges=open.map(r=>pool.flatMap((step,j)=>{
   const [,type,n]=step.split(' ');
   return type===r.type?[{j,d:Math.abs(Number(n)*unit-r.span)}]:[];
  }));
  const limits=[...new Set([0,...edges.flat().map(e=>e.d)])].sort((a,b)=>a-b);
  const points=[];
  let minMissing=open.length+1,blocked=[];
  for(const limit of limits){
   const owners=new Map();
   function assign(i,seen){
    for(const {j,d} of edges[i]){
     if(d>limit||seen.has(j))continue;
     seen.add(j);
     if(!owners.has(j)||assign(owners.get(j),seen)){owners.set(j,i);return true;}
    }
    return false;
   }
   blocked=[];
   for(const [i,row] of open.entries())if(!assign(i,new Set())&&!row.target)blocked.push(row.step.slice(4));
   const missing=open.length-owners.size;
   if(!blocked.length&&missing<minMissing){
    points.push({missing,limit});minMissing=missing;
    if(!missing)break;
   }
  }
  return {points,blocked,minMissing};
 }
 function comparisonStudies(body){
  if(!body||body.length>140)return null;
  const steps=body.split(/, (?:and )?| and (?=(?:ema|sma|hma|wma|atr|rsi) )/).map(x=>draftStep('add '+x));
  return steps.length<=7&&steps.every(Boolean)&&new Set(steps).size===steps.length?steps:null;
 }
 function completeComparison(answer){
  const pending=clarification,now=Date.now();
  const stop=message=>{clarification=null;return {message};};
  if(!H.alive()||!H.onChart?.()||now<pending.at||now-pending.at>=120000)return stop('Comparison question expired. Start again.');
  if(pending.active&&currentChart()?.base!==pending.active)return stop('Focus changed. Start the comparison again.');
  if(pending.goal&&studyGoal!==pending.goal)return stop('Saved goal changed. Start again.');
  if(answer==='discard comparison'||answer==='discard voice setup')return stop('Comparison question cleared.');
  const remember=()=>{
   const history=pending.history||(pending.history=[]);
   history.push({lock:pending.lock,active:pending.active,targets:pending.targets,parts:pending.parts,limit:pending.limit,goal:pending.goal});
   if(history.length>8)history.shift();
  };
  const updateTargets=(next,checkOnly=false)=>{
   const seen=new Set();
   for(const x of next){
    if(x.sameMarket)x.market=next[0].market;
    if(x.sameFrame)x.frame=next[0].frame;
    if(!x.frame)continue;
    const key=x.market+' '+x.frame;
    if(seen.has(key))return false;
    seen.add(key);
   }
   if(pending.lock&&next.every(x=>x.frame)&&!seen.has(pending.active.slice(5)))return false;
   if(checkOnly)return true;
   remember();pending.awaitingMain=false;pending.targets=next;return true;
  };
  if(answer==='undo comparison answer'){
   if(!pending.history?.length)return {message:'No earlier answer to undo.'};
   pending.awaitingMain=false;Object.assign(pending,pending.history.pop());return completeComparison();
  }
  const place=/^put locked chart on panel ([1-4])$/.exec(answer||'');
  if(place||['inspect chart lock','append locked chart','release request lock'].includes(answer)){
   if(!pending.lock)return {message:'No active chart lock on this request.'};
   if(answer==='release request lock'){
    remember();pending.lock=false;
    if(!pending.fromCurrent)pending.active=null;
    return completeComparison();
   }
   const [,market,frame]=pending.active.split(' '),targets=pending.targets;
   const existing=targets.findIndex(x=>x.market===market&&x.frame===frame);
   if(existing>=0)return {message:'Locked chart already included on panel '+(existing+1)+'.'};
   const replace=i=>targets.map((x,k)=>i===k?{market,frame}:{...x});
   if(answer==='inspect chart lock'){
    const options=[];
    for(let i=0;i<targets.length;i++){
     const next=replace(i);
     if(!updateTargets(next,true))continue;
     const linked=next.flatMap((x,k)=>i!==k&&(x.market!==targets[k].market||x.frame!==targets[k].frame)?[k+1]:[]);
     options.push('panel '+(i+1)+(linked.length?' also changes '+linked.join(', '):''));
    }
    return {message:'Missing '+market+' '+frame+'. '+(targets.length<4?'Room to append. ':'Four panels full. ')+
     'Replacement choices without known duplicates, '+(options.join('. ')||'none')+'.'};
   }
   if(place&&!targets[Number(place[1])-1])return {message:'Choose an existing panel.'};
   if(!place&&targets.length>=4)return {message:'Four panels full. Choose a replacement first.'};
   const next=place?replace(Number(place[1])-1):[...targets.map(x=>({...x})),{market,frame}];
   if(!updateTargets(next))return {message:'Replacement creates duplicate targets. Request unchanged.'};
   return completeComparison();
  }
  if(['merge study durations','keep shared durations','find common study intervals','use stricter tolerance','combine study constraints','compare unfinished plans','fill from paused intervals','use paused studies','match paused tolerance'].includes(answer)){
   const saved=pausedPlan,note=message=>({message});
   if(!saved||now<saved.at||now-saved.at>=120000){pausedPlan=null;return note('No unexpired comparison to consult.');}
   if(saved.goal&&studyGoal!==saved.goal){pausedPlan=null;return note('Paused goal changed. No answers copied.');}
   if(saved.active&&currentChart()?.base!==saved.active)return note('Restore '+saved.active.slice(5)+' before using the paused request.');
   const minutes={'1m':1,'5m':5,'15m':15,'30m':30,'1h':60,'4h':240};
   const main=minutes[pending.targets[0].frame],source=minutes[saved.targets[0].frame];
   const spans=p=>{
    const unit=minutes[p.goal?.frame||p.targets[0].frame];
    return unit&&p.parts?(p.goal?.steps||p.parts).map(step=>{
     const [,type,n]=step.split(' ');
     return {type,duration:Number(n)*unit};
    }):null;
   };
   if(['merge study durations','keep shared durations','find common study intervals','use stricter tolerance','combine study constraints'].includes(answer)){
    const combine=answer==='combine study constraints',onlyLimit=answer==='use stricter tolerance';
    const a=spans(pending),b=spans(saved);
    let parts=pending.parts,limit=pending.limit;
    if(!onlyLimit){
     if(!a||!b)return note('Specify study durations on both requests first.');
     const includes=(list,x)=>list.some(y=>x.type===y.type&&x.duration===y.duration);
     const selected=answer==='keep shared durations'?a.filter(x=>includes(b,x)):a.concat(b.filter(x=>!includes(a,x)));
     if(!selected.length)return note('No shared durations. Earlier studies retained.');
     const compatible=Object.keys(minutes).filter(tf=>selected.every(x=>x.duration%minutes[tf]===0&&x.duration/minutes[tf]<=999));
     if(answer==='find common study intervals')return note(compatible.length?
      'Exact intervals for all '+selected.length+' studies, '+compatible.join(', ')+'.':
      'No single supported interval represents all studies exactly.');
     if(pending.goal||saved.goal)return note('Protected goal present. Use the whole goal or select explicit studies before merging.');
     if(selected.length>7)return note('Combined set has '+selected.length+' studies. Maximum seven. No changes made.');
     if(!compatible.includes(pending.targets[0].frame))return note('Cannot preserve every duration on this main chart. '+
      (compatible.length?'Compatible intervals, '+compatible.join(', ')+'.':'No compatible interval.'));
     parts=selected.map(x=>'add '+x.type+' '+x.duration/main);
    }
    if(combine||onlyLimit){
     if(!main||!source||!pending.limit||!saved.limit)return note('Set both main intervals and adjustment limits first.');
     const bound=Math.min(main*pending.limit,source*saved.limit);
     if(bound%main)return note('Stricter limit of '+bound+' minutes cannot be represented exactly. Nothing changed.');
     limit=bound/main;
    }
    if(limit===pending.limit&&JSON.stringify(parts)===JSON.stringify(pending.parts))return note('Active request already satisfies that selection.');
    remember();pending.limit=limit;pending.parts=parts;
    return completeComparison();
   }
   if(answer==='compare unfinished plans'){
    const keys=p=>p.targets.filter(x=>x.frame).map(x=>x.market+' '+x.frame);
    const a=keys(pending),b=keys(saved),common=a.filter(x=>b.includes(x));
    const left=spans(pending),right=spans(saved);
    const same=left&&right&&left.filter(x=>right.some(y=>x.type===y.type&&x.duration===y.duration));
    return note('Shared confirmed charts, '+(common.join(', ')||'none')+'. '+
     (same?'Matching study durations, '+(same.map(x=>x.type+' '+x.duration+' minutes').join(', ')||'none')+'.':'Study durations incomplete.')+
     (main&&source&&pending.limit&&saved.limit?' Adjustment limits in minutes, active '+main*pending.limit+', paused '+source*saved.limit+'.':''));
   }
   if(answer==='fill from paused intervals'){
    const next=pending.targets.map(x=>({...x}));
    let count=0;
    for(const x of next){
     if(x.frame||x.sameFrame)continue;
     const options=saved.targets.filter(y=>y.market===x.market&&y.frame&&!next.some(z=>z.market===x.market&&z.frame===y.frame));
     if(!options.length)continue;
     if(options.length>1||next.filter(y=>!y.frame&&!y.sameFrame&&y.market===x.market).length>1)
      return note('Ambiguous '+x.market+' intervals. Specify a panel first. Nothing copied.');
     x.frame=options[0].frame;count++;
    }
    if(!count)return note('No matching missing intervals.');
    if(!updateTargets(next))return note('Copied intervals would conflict with the targets or chart lock.');
    return completeComparison();
   }
   if(!main)return note('Specify the active main interval first.');
   if(answer==='match paused tolerance'){
    if(!source||!saved.limit)return note('Paused tolerance or main interval missing.');
    const bars=saved.limit*source/main;
    if(!Number.isInteger(bars)||bars>999)return note('Cannot represent '+saved.limit*source+' minutes exactly. Choose a bar limit explicitly.');
    remember();pending.limit=bars;return completeComparison();
   }
   const studies=spans(saved);
   if(!studies)return note('Paused study durations incomplete.');
   if(pending.goal&&pending.goal!==saved.goal)return note('Replace the protected goal explicitly first.');
   const steps=studies.map(x=>draftStep('add '+x.type+' '+x.duration/main));
   if(steps.includes(null))return note('Cannot transfer all study durations exactly. Earlier studies retained.');
   remember();pending.goal=saved.goal;pending.parts=saved.goal?[]:steps;pending.awaitingMain=false;
   return completeComparison();
  }
  const scenario=/^(what if|resolve with) panel ([1-4]) (.+)$/.exec(answer||'');
  const exact=/^(best interval question|find exact intervals|fill forced intervals|choose (fastest|slowest) exact layout|exact options for panel ([1-4]))$/.exec(answer||'');
  if(exact||scenario){
   const targets=pending.targets,units={'1m':1,'5m':5,'15m':15,'30m':30,'1h':60,'4h':240};
   const open=targets.map((x,i)=>!x.frame&&!x.sameFrame?i:-1).filter(i=>i>=0);
   if(!open.length)return {message:'All intervals supplied.'};
   if(!pending.parts)return {message:'Specify studies first with use EMA 20 instead, or select your saved goal.'};
   const anchor=pending.goal?.frame||targets[0].frame;
   if(!anchor)return {message:'Give the main interval first to define your study durations.'};
   const spans=(pending.goal?.steps||pending.parts).map(x=>Number(x.split(' ')[2])*units[anchor]);
   const allowed=Object.keys(units).filter(tf=>spans.every(n=>n%units[tf]===0&&n/units[tf]<=999));
   const blocked=targets.findIndex(x=>x.frame&&!allowed.includes(x.frame));
   if(blocked>=0)return {message:'Panel '+(blocked+1)+' cannot preserve every duration. Exact intervals, '+allowed.join(', ')+'.'};
   const plans=[],frames=targets.map(x=>x.frame);
   function visit(j){
    if(j<open.length){
     for(const tf of allowed){frames[open[j]]=tf;visit(j+1);}
     return;
    }
    const next=targets.map((x,i)=>({...x,frame:frames[i]}));
    if(updateTargets(next,true))plans.push({next,cost:next.reduce((sum,x)=>sum+units[x.frame],0)});
   }
   visit(0);
   if(!plans.length)return {message:'No exact layout satisfies distinct targets'+(pending.lock?' and the active chart lock':'')+'. Earlier choices retained.'};
   const choices=i=>[...new Set(plans.map(p=>p.next[i].frame))];
   if(scenario){
    const i=Number(scenario[2])-1,tf=spokenFrame(scenario[3]);
    if(!tf||!open.includes(i))return {message:'Choose a missing independent panel and a supported interval.'};
    const matches=plans.filter(p=>p.next[i].frame===tf);
    if(!matches.length){
     const failures=spans.map((n,k)=>{
      const bars=n/units[tf],name=(pending.goal?.steps||pending.parts)[k].slice(4);
      return bars>999?name+' exceeds 999 bars':!Number.isInteger(bars)?name+' requires fractional bars':null;
     }).filter(Boolean);
     const collision=targets.findIndex(x=>x.market===targets[i].market&&x.frame===tf);
     const reason=failures.length?failures.join(', '):collision>=0?'Duplicates panel '+(collision+1):
      'No completion with distinct targets'+(pending.lock?' and the active chart lock':'');
     return {message:reason+'. Feasible choices, '+choices(i).join(', ')+'.'};
    }
    const implied=targets.map((x,k)=>!x.frame&&i!==k&&matches.every(p=>p.next[k].frame===matches[0].next[k].frame)?k:-1).filter(k=>k>=0);
    if(scenario[1]==='what if'){
     const periods=spans.map((n,k)=>(pending.goal?.steps||pending.parts)[k].split(' ')[1]+' '+n/units[tf]);
     return {message:matches.length+' of '+plans.length+' layouts remain. '+periods.join(', ')+'. '+
      (implied.length?'Also required, '+implied.map(k=>'panel '+(k+1)+' '+matches[0].next[k].frame).join(', ')+'.':'No other missing interval forced.')};
    }
    const next=targets.map((x,k)=>({...x,frame:k===i||implied.includes(k)?matches[0].next[k].frame:x.frame}));
    if(!updateTargets(next))return {message:'Cannot resolve this choice.'};
    return completeComparison();
   }
   if(answer==='best interval question'){
    const ranked=open.map(i=>{
     const counts=choices(i).map(tf=>plans.filter(p=>p.next[i].frame===tf).length);
     return {i,worst:Math.max(...counts),sum:counts.reduce((s,n)=>s+n*n,0)};
    }).sort((a,b)=>a.worst-b.worst||a.sum-b.sum);
    const {i,worst}=ranked[0];
    if(worst===plans.length)return {message:'Only one layout remains. You can fill all forced intervals.'};
    return {message:'Decide panel '+(i+1)+', '+targets[i].market+' first. At most '+worst+' of '+plans.length+' layouts remain after that choice. Options, '+choices(i).join(', ')+'.'};
   }
   if(exact[3]){
    const i=Number(exact[3])-1;
    return {message:targets[i]?'Panel '+(i+1)+' across all exact layouts, '+choices(i).join(', ')+'.':'Check the panel number.'};
   }
   const forced=open.filter(i=>choices(i).length===1);
   const summary=plans.length+' exact layouts. '+(forced.length?'Required, '+forced.map(i=>'panel '+(i+1)+' '+choices(i)[0]).join(', ')+'.':'No interval forced.');
   if(answer==='find exact intervals')return {message:summary};
   let next=targets.map(x=>({...x}));
   if(exact[2]){
    const best=Math[exact[2]==='fastest'?'min':'max'](...plans.map(p=>p.cost));
    const ties=plans.filter(p=>p.cost===best);
    if(ties.length>1){
     const i=open.find(i=>ties.some(p=>p.next[i].frame!==ties[0].next[i].frame));
     return {message:ties.length+' layouts tie at '+best+' total minutes. Specify panel '+(i+1)+', '+[...new Set(ties.map(p=>p.next[i].frame))].join(', ')+'.'};
    }
    next=ties[0].next;
   }else{
    if(!forced.length)return {message:summary};
    for(const i of forced)next[i].frame=choices(i)[0];
   }
   if(!updateTargets(next))return {message:'Unable to resolve intervals.'};
   return completeComparison();
  }
  if(answer?.startsWith('intervals ')){
   const sequence=answer.slice(10).split(/, (?:and )?| and /).map(spokenFrame);
   const open=pending.targets.filter(x=>!x.frame&&!x.sameFrame);
   if(!open.length||sequence.length!==open.length||sequence.some(x=>!x))
    return {message:'Give exactly '+open.length+' missing intervals in panel order.'};
   const next=pending.targets.map(x=>({...x,frame:x.frame||(!x.sameFrame?sequence.shift():null)}));
   if(!updateTargets(next))return {message:'Duplicate target or missing locked chart. No intervals changed.'};
   return completeComparison();
  }
  const primary=/^make panel ([2-4]) primary$/.exec(answer||'');
  if(primary){
   const index=Number(primary[1])-1;
   if(!pending.targets[index]||pending.targets.some(x=>!x.frame))return {message:'Check the panel number and fill all intervals first.'};
   const next=pending.targets.map(({market,frame})=>({market,frame}));
   [next[0],next[index]]=[next[index],next[0]];
   if(!updateTargets(next))return {message:'Cannot move that panel while keeping the locked chart.'};
   return completeComparison();
  }
  if(pending.awaitingMain&&spokenFrame(answer))answer='panel 1 '+answer;
  const numbered=/^panel ([1-4]) (.+)$/.exec(answer||'');
  if(numbered){
   const index=Number(numbered[1])-1,frame=spokenFrame(numbered[2]);
   if(!pending.targets[index]||!frame)return {message:'Check the panel number and interval.'};
   const next=pending.targets.map(x=>({...x}));
   Object.assign(next[index],{frame,sameFrame:false});
   if(!updateTargets(next))return {message:'Duplicate target or missing locked chart. No intervals changed.'};
   return completeComparison();
  }
  const budget=/^(?:limit to |within )([a-z0-9 -]{1,45}) bars?$/.exec(answer||'');
  if(budget){
   const k=/^[1-9]\d{0,2}$/.test(budget[1])?Number(budget[1]):wholeWords(budget[1]);
   if(!k||k>999)return {message:'Choose a whole limit from 1 to 999 bars.'};
   remember();pending.limit=k;return completeComparison();
  }
  if(answer==='review comparison request'){
   const targets=pending.targets.map((x,i)=>'Panel '+(i+1)+', '+x.market+' '+(x.frame||'interval missing'));
   const studies=pending.goal?'saved goal':pending.parts?.map(x=>x.slice(4)).join(', ')||'studies missing';
   return {message:targets.join('. ')+'. '+studies+'. '+(pending.limit?pending.limit+' bars.':'Limit missing.')};
  }
  const correction=/^change panel ([1-4]) to (gold|silver|oil|eurusd|gbpusd) (.+)$/.exec(answer||'');
  if(correction){
   const index=Number(correction[1])-1,market=correction[2],frame=spokenFrame(correction[3]);
   if(!pending.targets[index]||!frame||pending.targets.some((x,i)=>i!==index&&x.market===market&&x.frame===frame))
    return {message:'Check the panel and avoid duplicate targets.'};
   const next=pending.targets.map(x=>({...x}));
   next[index]={market,frame};
   if(!updateTargets(next))return {message:'That correction conflicts with a dependent panel. No changes made.'};
   return completeComparison();
  }
  const override=/^use (.+) instead$/.exec(answer||'');
  if(override){
   const goal=override[1]==='my study goal'?studyGoal:null;
   const steps=goal?[]:comparisonStudies(override[1]);
   if(!steps)return {message:'Check the replacement studies. Earlier choices retained.'};
   remember();pending.awaitingMain=false;pending.goal=goal;pending.parts=steps;
   return completeComparison();
  }
  const idx=pending.targets.findIndex(x=>!x.frame);
  if(idx>=0){
   const item=pending.targets[idx];
   if(answer){
    const tf=answer==='same interval'?pending.targets[0].frame:spokenFrame(answer);
    if(!tf)return {message:'Give just the interval for panel '+(idx+1)+', '+item.market+'.'};
    if(pending.targets.some(x=>x.market===item.market&&x.frame===tf))return {message:'Duplicate target. Choose another interval for panel '+(idx+1)+'.'};
    const next=pending.targets.map(x=>({...x}));
    Object.assign(next[idx],{frame:tf,sameFrame:answer==='same interval'});
    if(!updateTargets(next))return {message:'Duplicate target or missing locked chart. Choose another interval.'};
    return completeComparison();
   }
   return {message:'Which interval for panel '+(idx+1)+', '+item.market+'?'};
  }
  if(!pending.parts){
   if(!answer)return {message:'Which indicators and periods should I compare?'};
   const body=answer.replace(/^using /,'');
   const goal=body==='my study goal'?studyGoal:null;
   const steps=goal?[]:comparisonStudies(body);
   if(!steps)return {message:'Give exact studies and periods. Earlier targets retained.'};
   remember();pending.awaitingMain=false;pending.goal=goal;pending.parts=steps;
   return completeComparison();
  }
  if(!pending.limit){
   const m=/^(?:within )?([a-z0-9 -]{1,45}) bars?$/.exec(answer||'');
   const k=m&&(/^[1-9]\d{0,2}$/.test(m[1])?Number(m[1]):wholeWords(m[1]));
   if(!k||k>999)return {message:'What maximum adjustment per study, in bars?'};
   remember();pending.limit=k;answer=null;
  }
  if(H.busy())return {message:'Page busy. Say resume comparison planning when ready.'};
  if(answer&&answer!=='resume comparison planning')return {message:'Say resume comparison planning to continue.'};
  const targets=pending.targets.map(x=>'show '+x.market+' '+x.frame);
  if(targets.some(x=>!draftTarget(x)))return stop('Check each market and interval. No draft started.');
  if(pending.lock&&!targets.includes(pending.active))return {message:'Missing locked chart, '+pending.active.slice(5)+'. Request retained. '+(targets.length<4?'Add it or replace a panel.':'Choose a panel to replace.')};
  let parts=pending.parts;
  if(pending.goal){
   const frame=pending.targets[0].frame,minutes={'1m':1,'5m':5,'15m':15,'30m':30,'1h':60,'4h':240};
   const convert=to=>pending.goal.steps.map(x=>{
    const [,type,n]=x.split(' ');
    return draftStep('add '+type+' '+Number(n)*minutes[pending.goal.frame]/minutes[to]);
   });
   parts=convert(frame);
   if(parts.includes(null)){
    pending.awaitingMain=true;
    const failed=pending.goal.steps.filter((_,i)=>!parts[i]).map(x=>x.slice(4));
    const options=Object.keys(minutes).filter(tf=>!convert(tf).includes(null)&&
     updateTargets(pending.targets.map((x,i)=>i?{...x}:{...x,frame:tf}),true));
    return {message:'Cannot convert '+failed.join(', ')+' exactly from '+pending.goal.frame+' to '+frame+'. '+
     (options.length?'Compatible main intervals: '+options.join(', ')+'. Choose a main interval.':
      'No compatible main interval with these targets and locks. Change another panel or replace the studies.')};
   }
  }
  clarification=null;
  voiceSetup={at:pending.at,base:targets[0],panels:targets.slice(1),parts,past:[],future:[]};
  const result=compose('balance voice tradeoffs within '+pending.limit+' bars'+(pending.goal?' protecting goal':'')+(pending.lock?' keeping active chart':''));
  if(!voiceSetup?.tradeoffs&&!voiceSetup?.diagnosis){voiceSetup=null;return result;}
  return {message:'Draft ready. '+result.message};
 }
 // Call-local chart samples contain only verified targets and normalized studies.
 const samples=new Map();
 let sampleRevision=0,refreshRoute=null,intervalTrip=null;
 const sampleUnits={'1m':1,'5m':5,'15m':15,'30m':30,'1h':60,'4h':240};
 function sampleSpans(chart){
  const unit=sampleUnits[chart.base.split(' ')[2]];
  return chart.studies.map(step=>{
   const [,type,n]=step.split(' ');
   return type+' '+Number(n)*unit;
  });
 }
 function verifyChartPreview(base,parts){
   const notice=message=>({message});
   const preview='preview chart setup: '+[base,...parts].join(' then ');
   const invalid=()=>notice('Cannot verify every chart step exactly. Draft retained.');
   try{
    const plan=root.AureumPetTasks.plan(preview),steps=plan?.[0]?.steps,target=draftTarget(base);
    if(!parts.length||!target||plan.length!==1||plan[0].do!=='setupPreview'||plan[0].action!=='preview'||steps?.length!==parts.length+1||
       steps[0].do!=='chart'||steps[0].market!==target.market||steps[0].frame!==target.frame)return invalid();
    for(const [i,part] of parts.entries()){
     const s=steps[i+1];
     if(s.market||s.frame||s.fromAlert||s.continuation)return invalid();
     const exact=s.do==='ind'&&s.list.length===1?'add '+s.list[0].t+' '+s.list[0].n:
      s.do==='level'&&Number.isFinite(s.price)?draftStep('mark level '+s.price.toFixed(8)):
      s.do==='mark'?'mark previous '+s.what+' high and low':null;
     if(exact!==part)return invalid();
    }
    return {preview};
   }catch{return invalid();}
  }
 function planSampleVisits(evidence,end,need,copies){
  const count=(subset,x)=>new Set(subset.filter(e=>e.periods.includes(x)).map(e=>e.market)).size;
  const safe=evidence.filter(x=>x.expires>end),due=evidence.filter(x=>x.expires<=end).sort((a,b)=>a.expires-b.expires);
  let best=Infinity,plans=[];
  for(let mask=0;mask<1<<due.length;mask++){
   const chosen=due.filter((_,i)=>mask&(1<<i)),future=safe.concat(chosen);
   if(chosen.length>best||future.length<2||need.some(x=>count(future,x)<copies))continue;
   if(chosen.length<best){plans=[];best=chosen.length;}
   plans.push(chosen);
  }
  return {plans,best,due,missing:need.filter(x=>count(evidence,x)<copies)};
 }
 function sampleCommand(q,routeSources=null){
  const message=text=>({message:text});
  const now=Date.now();
  if(q==='clear chart samples'){intervalTrip=null;refreshRoute=null;sampleRevision++;samples.clear();return message('Chart samples cleared.');}
  if(!H.alive()||!H.onChart?.()){samples.clear();return message('Return to a ready chart before sampling.');}
  for(const [id,x] of samples)if(now<x.at||now-x.at>=120000)samples.delete(id);
  if(/^(continue|review|undo|cancel|diagnose|verify|reassess) interval switch$/.test(q)){
   const trip=intervalTrip;
   if(!trip||now<trip.at||now-trip.at>=120000){intervalTrip=null;return message('No recent interval switch available.');}
   if(q==='cancel interval switch'){intervalTrip=null;return message('Interval follow-up cleared. Current chart retained.');}
   const active=currentChart();
   if(!active||voiceSetup||clarification||H.busy())return message('Finish active work and verify the current chart first.');
   if(active.base!==trip.target)return message('Expected '+trip.target.slice(5)+'. Current chart, '+active.base.slice(5)+'. No action taken.');
   if(q==='undo interval switch'){
    if(!draftTarget(trip.from))return message('Cannot verify the original chart.');
    intervalTrip=null;
    return {navigate:trip.from,valid:()=>H.onChart?.()&&currentChart()?.base===trip.target&&Date.now()>=now&&Date.now()-trip.at<120000};
   }
   if(studyGoal!==trip.goal)return message('Saved goal changed. Choose the interval again.');
   if(!active.studies)return message('Verify the new indicator list first.');
   const present=sampleSpans(active),missing=trip.required.filter(x=>!present.includes(x));
   const size=sampleUnits[active.base.split(' ')[2]];
   const levels=items=>items.map(x=>{const [kind,n]=x.split(' ');return kind+' '+Number(n)/size;}).join(', ')||'none';
   if(q==='diagnose interval switch'){
    const retained=active.studies.filter(x=>trip.original.includes(x));
    const drift=retained.map(x=>{
     const [_,kind,n]=x.split(' ');
     return kind+' '+n+' now spans '+Number(n)*size+' instead of '+Number(n)*sampleUnits[trip.from.split(' ')[2]]+' minutes';
    });
    const conflicts=present.filter(x=>!trip.required.includes(x)&&missing.some(y=>y.split(' ')[0]===x.split(' ')[0]));
    return message('Same settings across intervals, '+(drift.join(', ')||'none')+'. Other periods of missing study types, '+levels(conflicts)+'. Still needed, '+levels(missing)+'. Existing studies will stay.');
   }
   if(q==='verify interval switch'){
    const lost=trip.landing?.filter(x=>!present.includes(x));
    return message((missing.length?'Still missing, '+levels(missing)+'.':'All saved periods visible.')+
     (!lost?' No pre-preview comparison available.':lost.length?' Previously visible studies lost, '+levels(lost)+'.':' All pre-preview studies retained.'));
   }
   if(q==='reassess interval switch'){
    const fresh=[...samples.values()].filter(s=>s.base!==trip.target);
    const gaps=missing.filter(x=>new Set(fresh.filter(s=>sampleSpans(s).includes(x)).map(s=>s.base.split(' ')[1])).size<trip.copies);
    if(fresh.length<2||gaps.length)return message('Cannot renew support. '+(fresh.length<2?'Need two other charts.':'Unconfirmed, '+levels(gaps)+'.'));
    intervalTrip={...trip,sources:fresh,rev:sampleRevision};
    return message('Rechecked '+fresh.length+' sources with the original confirmation requirement. Missing, '+levels(missing)+'. Request a new preview.');
   }
   if(sampleRevision!==trip.rev)return message('Goal or observations changed. Reassess the interval before previewing.');
   const sources=trip.sources.filter(s=>[...samples.values()].includes(s));
   if(q==='review interval switch'){
    const unsupported=missing.filter(x=>new Set(sources.filter(s=>sampleSpans(s).includes(x)).map(s=>s.base.split(' ')[1])).size<trip.copies);
    return message('On '+trip.target.slice(5)+'. Already present, '+(trip.required.length-missing.length)+'. Missing, '+missing.length+'. '+(sources.length<2?'Need two fresh sources.':unsupported.length?'Insufficient support for '+unsupported.join(', ')+' minutes.':trip.copies+' market confirmations met per missing period.')+' Original chart, '+trip.from.slice(5)+'.');
   }
   const result=sampleCommand(trip.copies===2?'preview redundant goal cover':'preview goal cover',sources);
   if(!result.preview)return result;
   trip.landing=present;
   return {...result,guard:()=>intervalTrip===trip&&Date.now()<trip.at+120000&&result.guard()};
  }
  const routePick=/^choose refresh route ([1-9])$/.exec(q);
  const reroute=/^replan refresh route(?: without sample ([1-4]))?$/.exec(q);
  const paceRoute=/^check refresh pace at ([1-9]\d?) seconds? per visit$/.exec(q);
  const timing=q==='check remaining timing';
  const retry=q==='reoptimize remaining visits';
  const optimizeRoute=/^optimize refresh visits (?:at ([1-9]\d?) seconds? plus|with) ([0-9]|[1-9]\d) seconds? per market change(?: keeping ([1-9]\d?) seconds? spare)?$/.exec(q);
  const timedPick=/^(read|choose) timed route ([1-9]\d?)$/.exec(q);
  const finishRoute=q==='explain route support'||q==='verify refresh route'||q==='preview route additions';
  if(timing||retry||optimizeRoute||timedPick||paceRoute||reroute||finishRoute||routePick||['review refresh route','open next sample','refresh route sample','return to destination chart','cancel refresh route'].includes(q)){
   if(q==='cancel refresh route'){refreshRoute=null;return message('Refresh route cleared.');}
   const route=refreshRoute;
   if(!route||route.goal!==studyGoal||now<route.at||now>=route.end){refreshRoute=null;return message('Route unavailable. Plan goal coverage again.');}
   const active=currentChart();
   if(!active||H.busy()||voiceSetup||clarification)return message('Use a ready chart and finish any open draft first.');
   const forecast=()=>{
    if(!route.pace||!route.queue)return null;
    const {visit,change}=route.pace;
    let market=active.base.split(' ')[1],seconds=0,limit=Infinity,step;
    for(const x of [...route.queue,{market:route.base.split(' ')[1],expires:route.end}]){
     seconds+=visit+(market===x.market?0:change);
     market=x.market;
     const latest=x.expires-seconds*1000;
     if(latest<limit){limit=latest;step=x.id?'sample '+x.id:'return';}
    }
    return {limit:limit-route.pace.reserve*1000,step,seconds};
   };
   const report=f=>f.limit<=now?'Timing no longer fits at '+f.step+'. Save more than '+(now-f.limit)/1000+' seconds.':
    'Return in '+f.seconds+' seconds. Start in under '+(f.limit-now)/1000+' seconds. Limiting step, '+f.step+'.';
   const move=(base,limit=Infinity)=>{
    if(!draftTarget(base))return message('Cannot verify the requested chart.');
    if(active.base===base)return message('Already on '+base.slice(5)+'.');
    const rev=sampleRevision;
    return {navigate:base,valid:()=>refreshRoute===route&&route.goal===studyGoal&&sampleRevision===rev&&
     H.onChart?.()&&currentChart()?.base===active.base&&Date.now()>=now&&Date.now()<route.end&&Date.now()<limit&&
     (base===route.base||Date.now()<route.queue?.[0]?.expires)};
   };
   if(q==='return to destination chart')return move(route.base);
   const liveEvidence=()=>[...samples].filter(([,x])=>x.base!==route.base).map(([id,x])=>({id,expires:x.at+120000,market:x.base.split(' ')[1],periods:sampleSpans(x)}));
   const remainingPlans=()=>planSampleVisits(liveEvidence().filter(x=>x.id!==route.excluded),route.end,route.need,route.copies);
   if(reroute||finishRoute){
    const evidence=liveEvidence();
    const excluded=reroute?Number(reroute[1])||null:route.excluded;
    if(reroute&&excluded&&!evidence.some(x=>x.id===excluded))return message('Choose a current source to leave out.');
    const {plans,best,missing}=planSampleVisits(evidence.filter(x=>x.id!==excluded),route.end,route.need,route.copies);
    if(!plans.length)return message('Cannot sustain the original coverage. '+(missing.length?'Insufficient support, '+missing.map(x=>x+' minutes').join(', ')+'.':'Need two other charts.')+' Destination retained.');
    if(reroute){
     refreshRoute={...route,timed:null,pace:null,plans,excluded,queue:best?null:[],started:false,rev:sampleRevision};
     return message('Original deadline in '+Math.ceil((route.end-now)/1000)+' seconds. '+(best?'Remaining routes, '+plans.map(plan=>plan.map(x=>'sample '+x.id).join(' then ')).join(' or ')+'.':'No further visits needed.'));
    }
    if(route.rev!==sampleRevision)return message('Source evidence changed. Replan before verifying.');
    if(best)return message('Coverage still needs '+best+' refreshes before the deadline.');
    if(active.base!==route.base||!active.studies)return message('Verify the destination on '+route.base.slice(5)+' first.');
    if(active.studies.slice().sort().join('|')!==route.signature)return message('Destination studies changed. Recalculate the goal on this chart.');
    const durable=evidence.filter(x=>x.id!==excluded&&x.expires>route.end);
    if(q==='explain route support')return message(route.need.map(x=>x+' minutes backed through deadline by '+
     durable.filter(e=>e.periods.includes(x)).map(e=>'sample '+e.id+' '+e.market).join(', ')).join('. ')+'.');
    if(q==='verify refresh route')return message('Coverage verified through the original deadline. '+route.need.length+' missing periods. '+route.copies+' market confirmations required per period.');
    const preview=sampleCommand(route.copies===2?'preview redundant goal cover':'preview goal cover',durable.map(e=>samples.get(e.id)));
    if(!preview.preview)return preview;
    const check=preview.guard;
    return {...preview,guard:()=>refreshRoute===route&&Date.now()<route.end&&check()};
   }
   if(route.rev!==sampleRevision)return message('Sample set changed. Return to the destination and replan.');
   if((retry||timing)&&!route.pace)return message('Select a timed sequence first.');
   if(timing)return message(report(forecast()));
   if(retry&&!route.queue.length)return message(report(forecast()));
   if(retry||optimizeRoute||timedPick){
    if(retry||optimizeRoute){
     delete route.timed;
     const {visit:fixed,change,reserve}=retry?route.pace:{visit:Number(optimizeRoute[1]),change:Number(optimizeRoute[2]),reserve:Number(optimizeRoute[3]||0)};
     const buffer=reserve*1000;
     const {plans:paths,missing}=remainingPlans();
     if(!paths.length)return message('No timing change can restore coverage. '+(missing.length?'Lost market support for '+missing.join(', ')+' minutes.':'Need two source charts.')+' Collect fresh samples and replan.');
     if(!paths.some(path=>path.length))return message('No more visits needed. Return to the destination to verify.');
     function solve(visit){
      const candidates=[];
      function walk(left,market,path,elapsed,margin,changes,legs){
       if(!left.length){
        const swap=Number(market!==route.base.split(' ')[1]),total=elapsed+visit+change*swap;
        const spare=Math.min(margin,route.end-now-total*1000);
        if(spare>buffer)candidates.push({path,total,spare,changes:changes+swap,legs});
        return;
       }
       for(const target of left){
        const swap=Number(target.market!==market),arrival=elapsed+visit+change*swap;
        const slack=target.expires-now-arrival*1000;
        if(slack<=buffer||!samples.has(target.id))continue;
        walk(left.filter(x=>x!==target),target.market,path.concat(target),arrival,Math.min(slack,margin),changes+swap,legs.concat(arrival));
       }
      }
      for(const path of paths)if(path.length)walk(path,active.base.split(' ')[1],[],0,Infinity,0,[]);
      return candidates;
     }
     let visit=fixed,candidates=fixed?solve(fixed):[];
     if(!candidates.length){
      let lo=0,hi=fixed||Math.ceil((route.end-now)/1000);
      while(hi-lo>1){
       const mid=Math.floor((hi+lo)/2);
       if(solve(mid).length)lo=mid;else hi=mid;
      }
      if(!lo||fixed)return message('No remaining visit sequence fits these times. Current route unchanged. '+(lo?'At most '+lo+' seconds per visit would fit.':'Even one second per visit cannot fit. Check the deadlines and market change cost.'));
      visit=lo;candidates=solve(visit);
     }
     candidates.sort((a,b)=>b.spare-a.spare||a.total-b.total||a.changes-b.changes);
     const best=candidates[0],choices=candidates.filter(x=>x.spare===best.spare&&x.total===best.total&&x.changes===best.changes);
     const replaces=route.started&&route.queue.some(x=>!best.path.some(y=>y.id===x.id));
     const alternative=replaces?' Option 1 uses '+best.path.map(x=>'sample '+x.id).join(' then ')+' instead. Current selection retained.':'';
     route.timed={visit,change,reserve,choices,at:now,base:active.base};
     return message((fixed?'':'Maximum whole seconds per visit, '+visit+'. ')+choices.length+' optimal '+(choices.length===1?'sequence':'sequences')+'. Minimum margin '+best.spare/1000+' seconds. Return in '+best.total+' seconds including '+best.changes+' market changes. No visits started.'+alternative);
    }
    const menu=route.timed,choice=menu?.choices[Number(timedPick[2])-1];
    if(!choice||menu.base!==active.base||now<menu.at)return message('Optimize visits again from the current chart.');
    const remaining=choice.spare-(now-menu.at);
    if(remaining<=menu.reserve*1000)return message('The timing margin elapsed. Recalculate before selecting.');
    if(timedPick[1]==='read')return message(choice.path.map((x,i)=>'Sample '+x.id+' in '+choice.legs[i]+' seconds').join('. ')+'. Return in '+choice.total+' seconds. Remaining margin '+remaining/1000+' seconds.');
    route.pace={visit:menu.visit,change:menu.change,reserve:menu.reserve};route.queue=choice.path.slice();delete route.timed;
    return message('Timed sequence selected. First, '+samples.get(route.queue[0].id).base.slice(5)+'. No navigation requested.');
   }
   if(paceRoute){
    const step=Number(paceRoute[1])*1000;
    const paths=route.started?[route.queue]:route.plans;
    const assessed=paths.map((path,i)=>{
     const deadlines=path.map((x,j)=>({name:'sample '+x.id,left:x.expires-now-(j+1)*step}));
     deadlines.push({name:'return',left:route.end-now-(path.length+1)*step});
     const bottleneck=deadlines.sort((a,b)=>a.left-b.left)[0];
     return {id:i+1,...bottleneck};
    });
    const best=Math.max(...assessed.map(x=>x.left));
    const choices=assessed.filter(x=>x.left===best);
    if(best<=0)return message('No route fits this pace. Tightest deadline on the best path, '+choices[0].name+'. Need more than '+(-best/1000)+' seconds saved.');
    return message((route.started?'Remaining visits fit':'Most margin on routes '+choices.map(x=>x.id).join(', '))+
     '. Minimum spare time '+best/1000+' seconds including return. Limiting step, '+choices[0].name+'.');
   }
   if(routePick){
    const path=route.plans[Number(routePick[1])-1];
    if(!path||route.started)return message('Select a listed route before beginning refreshes.');
    delete route.pace;route.queue=path.slice();delete route.timed;
   }
   if(!route.queue)return message('Choose a numbered refresh route first.');
   const first=route.queue[0];
   if(!first)return message('Refreshes complete. Return to '+route.base.slice(5)+' to verify coverage.');
   const original=samples.get(first.id);
   if(!original||now>=first.expires)return message('Next sample expired. Return to the destination and replan.');
   if(q==='open next sample'){
    const budget=forecast();
    if(budget&&budget.limit<=now&&active.base!==original.base)return message(report(budget)+' Recalculate visits before navigating.');
    return move(original.base,budget?.limit);
   }
   if(q==='refresh route sample'){
    if(active.base!==original.base||!active.studies)return message('Verify the indicators on '+original.base.slice(5)+' first.');
    const result=sampleCommand('refresh chart sample '+first.id);
    const updated=samples.get(first.id);
    if(!updated||updated===original)return result;
    route.started=true;delete route.timed;
    if(updated.studies.slice().sort().join('|')!==original.studies.slice().sort().join('|'))
     return message('Observation changed. Route paused. Return to the destination and recalculate coverage.');
    route.rev=sampleRevision;route.queue.shift();
    const budget=forecast();
    let hint='';
    if(budget&&route.queue.length===1){
     const next=route.queue[0],alternatives=remainingPlans().plans.filter(path=>path.length===1&&path[0].id!==next.id);
     const swap=alternatives.map(([x])=>x).filter(x=>x.market===next.market&&x.expires>next.expires).sort((a,b)=>b.expires-a.expires)[0];
     if(swap&&budget.step!=='return'){
      const extra=Math.min(swap.expires-next.expires,route.end-(budget.seconds+route.pace.reserve)*1000-budget.limit);
      if(extra>0&&budget.limit+extra>now)hint=' Sample '+swap.id+' offers '+extra/1000+' more seconds of margin at the same travel cost. Reoptimize to compare.';
     }
    }
    return message('Updated sample '+first.id+'. '+route.queue.length+' remaining. No chart changes.'+(budget?' '+report(budget):'')+hint);
   }
   return message('Next, sample '+first.id+', '+original.base.slice(5)+'. '+Math.ceil((first.expires-now)/1000)+' seconds left. Destination '+route.base.slice(5)+'.');
  }
  if(q==='sample current chart'){
   const active=currentChart();
   if(H.busy()||!active?.studies||!draftTarget(active.base))return message('Verify the focused chart and its full indicator list first.');
   for(const [id,x] of samples)if(x.base===active.base)return message('Already stored as sample '+id+'. No duplicate vote.');
   const id=[1,2,3,4].find(k=>!samples.has(k));
   if(!id)return message('Four samples stored. Forget one before adding another.');
   sampleRevision++;samples.set(id,{...active,at:now});
   return message('Sample '+id+', '+active.base.slice(5)+', '+active.studies.length+' indicators. Valid for two minutes in this call.');
  }
  const revision=/^(inspect|refresh|undo refresh of) chart sample ([1-4])$/.exec(q);
  if(revision){
   const id=Number(revision[2]),old=samples.get(id);
   if(!old)return message('Sample unavailable or expired.');
   if(revision[1]==='undo refresh of'){
    const previous=old.previous;
    if(!previous||now<previous.at||now-previous.at>=120000)return message('No unexpired earlier observation.');
    sampleRevision++;samples.set(id,{...previous});
    return message('Earlier observation restored with its original expiry. Chart unchanged.');
   }
   const active=currentChart();
   if(H.busy()||!active?.studies||active.base!==old.base)return message('Return to '+old.base.slice(5)+' and verify all indicators first.');
   const changes=(a,b)=>a.filter(x=>!b.includes(x));
   const list=items=>items.map(x=>x.slice(4)).join(', ')||'none';
   const delta='Added '+list(changes(active.studies,old.studies))+'. Removed '+list(changes(old.studies,active.studies))+'.';
   if(revision[1]==='inspect'){
    const peers=[...samples.values()].filter(x=>x!==old).map(sampleSpans);
    if(!peers.length)return message(delta);
    const majority=x=>{
     const group=[...peers,sampleSpans(x)];
     return [...new Set(group.flat())].filter(s=>group.filter(g=>g.includes(s)).length*2>group.length);
    };
    const before=majority(old),after=majority(active);
    const labels=items=>items.map(x=>x+' minutes').join(', ')||'none';
    return message(delta+' Would gain majority, '+labels(changes(after,before))+'. Would lose majority, '+labels(changes(before,after))+'.');
   }
   sampleRevision++;
   samples.set(id,{...active,at:now,previous:{base:old.base,studies:old.studies,at:old.at}});
   return message('Updated sample '+id+'. '+delta);
  }
  const entry=/^(read|forget) chart sample ([1-4])$/.exec(q);
  if(entry){
   const id=Number(entry[2]),sample=samples.get(id);
   if(!sample)return message('Sample unavailable or expired.');
   if(entry[1]==='forget'){sampleRevision++;samples.delete(id);return message('Sample '+id+' cleared.');}
   return message(sample.base.slice(5)+', '+(sample.studies.map(x=>x.slice(4)).join(', ')||'no studies')+'. '+Math.ceil((sample.at+120000-now)/1000)+' seconds left.');
  }
  const pair=/^compare chart samples ([1-4]) and ([1-4])$/.exec(q);
  const explain=/^explain sample support for (ema|sma|wma|hma|atr|rsi) ([1-9]\d{0,2})$/.exec(q);
  const goalQuery=/^(check|preview) (confirmed goal|goal and majority|goal first) additions$/.exec(q);
  const horizon=/^plan (redundant )?goal cover for ([1-9]\d?|1[01]\d) seconds?$/.exec(q);
  if(horizon)refreshRoute=null;
  const cover=horizon?['','plan',horizon[1]]:/^(find|preview|forecast) (?:a )?(redundant )?goal cover(?: without sample ([1-4]))?$/.exec(q);
  const intervalChoice=/^(find|open) best (redundant )?goal interval$/.exec(q);
  const goalReview=!!intervalChoice||!!cover||q==='compare study goal with samples'||q==='find closest goal samples';
  const transfer=goalQuery||goalReview?['',goalQuery?.[1]||cover?.[1]||'audit','majority']:explain||q==='check sample sensitivity'?['','audit','majority']:/^(check|preview) (shared|majority|market majority|stable) sample additions$/.exec(q);
  const destination=transfer&&currentChart();
  if(transfer&&!destination?.studies)return message('Verify the focused chart and indicator list first.');
  const group=pair?pair.slice(1).map(n=>samples.get(Number(n))):routeSources||[...samples.values()].filter(x=>intervalChoice||!transfer||x.base!==destination.base);
  if(transfer&&group.length<2)return message('Sample at least two other charts. The destination cannot vote for itself.');
  if(group.length<2||group.includes(undefined)||new Set(group).size!==group.length)return message('Choose at least two distinct unexpired samples.');
  const spans=group.map(sampleSpans),all=[...new Set(spans.flat())];
  const support=x=>spans.filter(s=>s.includes(x)).length;
  const list=items=>items.map(x=>x+' minutes').join(', ')||'none';
  if(pair)return message('Shared spans, '+list(all.filter(x=>support(x)===2))+'. First only, '+list(spans[0].filter(x=>!spans[1].includes(x)))+'. Second only, '+list(spans[1].filter(x=>!spans[0].includes(x)))+'.');
  if(q==='find shared chart studies')return message('In all '+group.length+' samples, '+list(all.filter(x=>support(x)===group.length))+'.');
  if(q==='find majority chart studies'){
   const winners=all.filter(x=>support(x)*2>group.length).sort((a,b)=>support(b)-support(a));
   return message('Strict majority, '+(winners.map(x=>x+' minutes in '+support(x)+' of '+group.length).join(', ')||'none')+'.');
  }
  if(transfer){
   const unit=sampleUnits[destination.base.split(' ')[2]],present=sampleSpans(destination);
   const markets=[...new Set(group.map(x=>x.base.split(' ')[1]))];
   const votes=x=>markets.filter(m=>group.every((chart,i)=>chart.base.split(' ')[1]!==m||spans[i].includes(x))).length;
   const stable=x=>group.length>=3&&(support(x)-1)*2>group.length-1;
   const label=i=>group[i].base.slice(5);
   if(explain){
    const target=explain[1]+' '+Number(explain[2])*unit;
    const yes=[],different=[],absent=[];
    for(const [i,studies] of spans.entries()){
     if(studies.includes(target))yes.push(label(i));
     else if(studies.some(x=>x.startsWith(explain[1]+' ')))different.push(label(i));
     else absent.push(label(i));
    }
    return message('Matching, '+(yes.join(', ')||'none')+'. Other periods, '+(different.join(', ')||'none')+'. Family absent, '+(absent.join(', ')||'none')+
     '. Consistent markets, '+votes(target)+' of '+markets.length+'.');
   }
   if(q==='check sample sensitivity'){
    if(group.length<3)return message('One removal would leave fewer than two sources.');
    const fragile=all.filter(x=>support(x)*2>group.length&&!stable(x));
    const tied=all.filter(x=>support(x)*2===group.length);
    return message('Majority lost if one supporter leaves, '+list(fragile)+'. Majority gained if one nonsupporter leaves, '+list(tied)+'.');
   }
   const perMarket=transfer[2]==='market majority';
   if(perMarket&&markets.length<2)return message('Use at least two different source markets.');
   if(transfer[2]==='stable'&&group.length<3)return message('Use at least three source charts to test one removal.');
   let selected=all.filter(x=>transfer[2]==='shared'?support(x)===group.length:perMarket?votes(x)*2>markets.length:
    transfer[2]==='stable'?stable(x):support(x)*2>group.length);
   const valid=(x,u)=>Number(x.split(' ')[1])%u===0&&Number(x.split(' ')[1])/u<=999;
   const sourceGoal=goalQuery||goalReview?studyGoal:null;
   if(goalQuery||goalReview){
    if(!sourceGoal)return message('Save a study goal first.');
    const required=sampleSpans({base:'show goal '+sourceGoal.frame,studies:sourceGoal.steps});
    if(intervalChoice){
     const market=destination.base.split(' ')[1],copies=intervalChoice[2]?2:1;
     const choices=[];
     for(const [frame,size] of Object.entries(sampleUnits)){
      if(!required.every(x=>valid(x,size)))continue;
      const base='show '+market+' '+frame;
      const other=[...samples.values()].filter(s=>s.base!==base);
      const need=base===destination.base?required.filter(x=>!present.includes(x)):required;
      if(other.length<2||need.some(x=>new Set(other.filter(s=>sampleSpans(s).includes(x)).map(s=>s.base.split(' ')[1])).size<copies))continue;
      choices.push({base,size,other,ratio:Math.max(size/unit,unit/size)});
     }
     choices.sort((a,b)=>a.ratio-b.ratio);
     if(!choices.length)return message('No exact interval has enough independent support. Sample more charts before switching.');
     const best=choices[0];
     const levels=required.map(x=>{const [type,n]=x.split(' ');return type+' '+Number(n)/best.size;}).join(', ');
     if(best.base===destination.base)return message('Current interval already fits. Goal periods, '+levels+'.');
     if(intervalChoice[1]==='find')return message('Nearest supported interval, '+best.base.slice(5)+'. Goal periods, '+levels+'. Verify the chart after switching.');
     if(voiceSetup||clarification||H.busy()||!draftTarget(best.base))return message('Finish active work and verify the target first.');
     const rev=sampleRevision;
     intervalTrip={original:destination.studies.slice(),from:destination.base,target:best.base,goal:sourceGoal,required,copies,rev,at:now,sources:best.other};
     return {navigate:best.base,valid:()=>H.onChart?.()&&currentChart()?.base===destination.base&&studyGoal===sourceGoal&&sampleRevision===rev&&
      Date.now()>=now&&best.other.every(s=>Date.now()<s.at+120000)};
    }
    const confirmed=required.filter(x=>selected.includes(x));
    const outside=selected.filter(x=>!required.includes(x));
    if(q==='compare study goal with samples')return message('Majority confirms, '+list(confirmed)+'. Goal without majority, '+list(required.filter(x=>!selected.includes(x)))+'. Majority outside goal, '+list(outside)+'.');
    if(q==='find closest goal samples'){
     const ranked=spans.map((s,i)=>({name:label(i),hits:s.filter(x=>required.includes(x)).length,extras:s.filter(x=>!required.includes(x)).length}));
     ranked.sort((a,b)=>b.hits-a.hits||a.extras-b.extras);
     const best=ranked[0];
     if(!best.hits)return message('No source chart matches a saved duration.');
     const names=ranked.filter(x=>x.hits===best.hits&&x.extras===best.extras).map(x=>x.name);
     return message('Closest, '+names.join(', ')+'. Matched '+best.hits+' of '+required.length+'. Extra periods, '+best.extras+'.');
    }
    if(cover){
     const need=required.filter(x=>!present.includes(x));
     if(!need.length)return message('All saved durations already visible.');
     const ids=new Map([...samples].map(([id,s])=>[s,id]));
     const sources=group.filter(s=>ids.get(s)!==Number(cover[3]));
     if(cover[3]&&sources.length===group.length)return message('Choose an available source sample to exclude.');
     const copies=cover[2]?2:1;
     const evidence=sources.map(s=>({id:ids.get(s),expires:s.at+120000,market:s.base.split(' ')[1],periods:sampleSpans(s)}));
     const count=(subset,x)=>new Set(subset.filter(e=>e.periods.includes(x)).map(e=>e.market)).size;
     const missing=need.filter(x=>!count(evidence,x)),single=need.filter(x=>count(evidence,x)===1);
     if(missing.length||copies===2&&single.length)return message('No complete cover. Missing from all sources, '+list(missing)+'. Only one market, '+list(single)+'. Nothing submitted.');
     if(cover[1]==='forecast'){
      const timeline=[...new Set(evidence.map(x=>x.expires))].sort((a,b)=>a-b);
      const loss=timeline.find(t=>{
       const left=evidence.filter(x=>x.expires>t);
       return left.length<2||need.some(x=>count(left,x)<copies);
      });
      const left=evidence.filter(x=>x.expires>loss);
      const lost=need.filter(x=>count(left,x)<copies);
      const seconds=t=>Math.ceil((t-now)/1000);
      return message('First expiry in '+seconds(timeline[0])+' seconds. Coverage fails in '+seconds(loss)+' seconds. '+
       'Lost durations, '+list(lost)+'. '+(left.length<2?'Fewer than two source charts remain.':'')+
       ' Assuming unchanged indicators.');
     }
     if(horizon){
      const impossible=need.filter(x=>!valid(x,unit));
      if(impossible.length)return message('Refreshes cannot fix the interval for '+list(impossible)+'. Find the best supported goal interval first. No route created.');
      const end=now+Number(horizon[2])*1000;
      const {plans,best,due}=planSampleVisits(evidence,end,need,copies);
      if(!plans.length)return message('The available sources cannot sustain this coverage.');
      if(!best)return message('No refresh needed for '+horizon[2]+' seconds if indicators stay unchanged.');
      refreshRoute={plans,at:now,end,base:destination.base,goal:sourceGoal,rev:sampleRevision,need,copies,signature:destination.studies.slice().sort().join("|")};
      const necessary=due.filter(x=>plans.every(plan=>plan.includes(x)));
      const show=x=>'sample '+x.id+' before '+Math.ceil((x.expires-now)/1000)+' seconds';
      return message('Minimum refresh count '+best+'. '+plans.map(plan=>plan.map(show).join(' then ')).join(' or ')+
       '. Required in all, '+(necessary.map(x=>x.id).join(', ')||'none')+'. Assumes unchanged periods. No sample refreshed.');
     }
     let min=Infinity,options=[];
     for(let mask=1;mask<1<<evidence.length;mask++){
      const subset=evidence.filter((_,i)=>mask&(1<<i));
      if(subset.length>min||need.some(x=>count(subset,x)<copies))continue;
      if(subset.length<min){min=subset.length;options=[];}
      options.push(subset);
     }
     if(cover[1]==='find'){
      const necessary=evidence.filter(e=>options.every(set=>set.includes(e)));
      const names=set=>set.map(e=>e.id).join(' and ');
      return message('Minimum source count '+min+'. Sample choices, '+options.map(names).join(' or ')+'. Required in all, '+(names(necessary)||'none')+'. Missing goal durations, '+list(need)+'.');
     }
     selected=required;
    }else if(goalQuery[2]==='confirmed goal')selected=confirmed;
    else if(goalQuery[2]==='goal first')selected=required.concat(outside.filter(x=>!required.some(y=>y.split(' ')[0]===x.split(' ')[0])));
    else selected=required.concat(outside);
   }
   if(!selected.length)return message('No qualifying durations across the other samples.');
   const gaps=selected.filter(x=>!present.includes(x));
   if(!gaps.length)return message('All qualifying durations already visible.');
   const blocked=gaps.filter(x=>!valid(x,unit));
   if(blocked.length){
    const frames=Object.keys(sampleUnits).filter(tf=>selected.every(x=>valid(x,sampleUnits[tf])));
    return message('Cannot convert '+list(blocked)+'. Compatible intervals, '+(frames.join(', ')||'none')+'. No partial preview.');
   }
   const steps=gaps.map(x=>{
    const [type,n]=x.split(' ');
    return 'add '+type+' '+Number(n)/unit;
   });
   if(steps.length>7)return message('Need '+steps.length+' additions. Seven fit in one preview. Nothing submitted.');
   if(transfer[1]==='check'){
    const first=Math.min(...group.map(x=>x.at))+120000;
    const expiring=group.filter(x=>x.at+120000===first).map(x=>x.base.slice(5));
    return message('From '+(perMarket?markets.length+' markets':group.length+' other charts')+', '+steps.map((s,i)=>s.slice(4)+' backed by '+(perMarket?votes:support)(gaps[i])).join(', ')+
     '. First expiry in '+Math.ceil((first-now)/1000)+' seconds, '+expiring.join(', ')+'.');
   }
   if(voiceSetup||clarification||H.busy())return message('Finish the active request before previewing sample additions.');
   const revisionAtPreview=sampleRevision;
   const guard=()=>{
    if(sampleRevision!==revisionAtPreview||sourceGoal&&studyGoal!==sourceGoal)return false;
    const time=Date.now(),live=currentChart();
    const sources=[...samples.values()].filter(x=>x.base!==destination.base&&(!routeSources||routeSources.includes(x)));
    return live?.base===destination.base&&live.studies?.slice().sort().join('|')===destination.studies.slice().sort().join('|')&&
     sources.length===group.length&&group.every(x=>sources.includes(x)&&time>=x.at&&time-x.at<120000);
   };
   if(!guard())return message('Chart evidence changed. No preview submitted.');
   return {...verifyChartPreview(destination.base,steps),guard};
  }
  if(q==='check sample gaps'){
   const current=currentChart();
   if(!current?.studies)return message('Verify the focused indicator list first.');
   const unit=sampleUnits[current.base.split(' ')[2]],present=sampleSpans(current);
   const shared=all.filter(x=>support(x)===group.length&&!present.includes(x));
   const missing=[],blocked=[];
   for(const x of shared){
    const [type,duration]=x.split(' '),bars=Number(duration)/unit;
    if(Number.isInteger(bars)&&bars<=999)missing.push(type+' '+bars);else blocked.push(x);
   }
   return message(current.base.slice(5)+'. Missing shared periods, '+(missing.join(', ')||'none')+'. Cannot represent exactly, '+list(blocked)+'.');
  }
  return message('Check the sample number or comparison request.');
 }
 function compose(text){
  const q=text.toLowerCase().trim().replace(/[.!?]$/,'').replace(/\s+/g,' ');
  if(voiceSetup?.durationRequest?.ties&&!['include that study','exclude that study','what changes either way','ask about another study'].includes(q))delete voiceSetup.durationRequest.ties.question;
  if(/^(?:(?:continue|review|undo|cancel|diagnose|verify|reassess) interval switch|(?:find|open) best (?:redundant )?goal interval|check remaining timing|reoptimize remaining visits|optimize refresh visits|(?:read|choose) timed route|check refresh pace|explain route support|replan refresh route|verify refresh route|preview route additions|choose refresh route|review refresh route|open next sample|refresh route sample|return to destination chart|cancel refresh route|(?:find|preview|forecast|plan) (?:a )?(?:redundant )?goal cover|compare study goal with samples|find closest goal samples|(?:check|preview) (?:confirmed goal|goal and majority|goal first) additions|sample current chart|(?:inspect|refresh|undo refresh of) chart sample|explain sample support for|check sample sensitivity|(?:check|preview) (?:shared|majority|market majority|stable) sample additions|(?:clear|compare|read|forget) chart samples?|find (?:shared|majority) chart studies|check sample gaps)\b/.test(q))return sampleCommand(q);
  if(['forget repair priorities','undo repair priority','review repair priorities'].includes(q)){
   if(q==='forget repair priorities'){repairVotes=[];return {message:'Repair priorities cleared for this call.'};}
   if(!H.alive()||!H.onChart?.())return {message:'Open a chart to review priorities.'};
   if(q==='undo repair priority')repairVotes.pop();
   const last=repairVotes.at(-1);
   return {message:last?repairVotes.length+(repairVotes.length===1?' choice':' choices')+' this call. Latest on '+last.market+', keep '+last.keep+' before '+last.drop+'.':'No repair choices remembered.'};
  }
  if(['pause comparison planning','resume paused comparison','review paused comparison','discard paused comparison','swap comparison questions'].includes(q)){
   const note=message=>({message}),now=Date.now();
   if(!H.alive()||!H.onChart?.()){pausedPlan=null;clarification=null;return note('Open a chart first.');}
   if(q==='discard paused comparison'){pausedPlan=null;return note('Paused comparison cleared.');}
   const expired=x=>x&&(now<x.at||now-x.at>=120000);
   if(expired(pausedPlan))pausedPlan=null;
   if(expired(clarification))clarification=null;
   if(q==='pause comparison planning'){
    if(!clarification)return note('No unfinished question to pause.');
    if(pausedPlan)return note('A question is already paused. Swap or discard it first.');
    pausedPlan=clarification;clarification=null;
    return note('Question paused for this call. Original deadline retained.');
   }
   if(!pausedPlan)return note('No unexpired question paused in this call.');
   const saved=pausedPlan;
   if(saved.goal&&saved.goal!==studyGoal){pausedPlan=null;return note('Saved goal changed. Paused question cleared.');}
   const focusLost=saved.active&&currentChart()?.base!==saved.active;
   if(q==='review paused comparison'){
    const missing=saved.targets.flatMap((x,i)=>!x.frame&&!x.sameFrame?['panel '+(i+1)+' '+x.market]:[]);
    if(!saved.parts)missing.push('studies');
    if(!saved.limit)missing.push('bar limit');
    return note(Math.ceil((saved.at+120000-now)/1000)+' seconds left. '+(focusLost?'Restore '+saved.active.slice(5)+'. ':'')+
     (missing.length?'Still needed, '+missing.join(', ')+'.':'All fields supplied. Review constraints.'));
   }
   if(focusLost)return note('Restore '+saved.active.slice(5)+' before resuming. Question still paused.');
   if(voiceSetup||H.busy())return note('Finish the active task first. Question still paused.');
   const swap=q==='swap comparison questions';
   if(swap&&!clarification)return note('No active question to swap.');
   if(!swap&&clarification)return note('Finish the active question or switch the two plans.');
   pausedPlan=clarification;clarification=saved;
   return completeComparison('review comparison request');
  }
  if(clarification&&!/^plan (?:a )?comparison\b/.test(q))return completeComparison(q);
  if(/^plan (?:a )?comparison\b/.test(q)){
   const note=message=>({message:message+(clarification?' Earlier request retained.':'')});
   if(!H.alive()||!H.onChart?.()||H.busy())return note('Use a ready chart page first.');
   if(voiceSetup)return note('Finish or park the open draft before planning another comparison.');
   const request=q.length<=360&&/^plan (?:a )?comparison of (.{1,180}?)(?: using (.{1,140}?))?(?: within ([a-z0-9 -]{1,45}) bars?)?( keeping active chart)?$/.exec(q);
   if(!request)return note('Specify the charts, indicators and maximum adjustment in bars. No draft started.');
   const limit=!request[3]?null:/^[1-9]\d{0,2}$/.test(request[3])?Number(request[3]):wholeWords(request[3]);
   if(request[3]&&(!limit||limit>999))return note('Choose a whole limit from 1 to 999 bars.');
   const labels=request[1].split(/ (?:versus|vs) /);
   if(labels.length<2||labels.length>4)return note('Choose two through four distinct targets.');
   const active=labels.includes('current chart')||request[4]?currentChart()?.base:null;
   const goal=request[2]==='my study goal';
   if(goal&&!studyGoal)return note('Save a study goal first.');
   const parts=goal?[]:comparisonStudies(request[2]);
   if(request[2]&&!parts)return note('Check every study. No draft started.');
   if((labels.includes('current chart')||request[4])&&!active)return note('Verify the current chart first.');
   const fields=[];
   for(const label of labels){
    const m=/^(gold|silver|oil|eurusd|gbpusd|same market)(?: (.+))?$/.exec(label==='current chart'?active.slice(5):label);
    if(!m)return note('Check each market and interval. No draft started.');
    const market=m[1]==='same market'?fields[0]?.market:m[1],frame=m[2]==='same interval'?fields[0]?.frame:spokenFrame(m[2]);
    if(!market||(m[2]&&!frame&&!(m[2]==='same interval'&&fields.length))||frame&&fields.some(x=>x.market===market&&x.frame===frame))return note('Check the comparison targets. No draft started.');
    fields.push({market,frame,sameMarket:m[1]==='same market',sameFrame:m[2]==='same interval'});
   }
   clarification={at:Date.now(),targets:fields,parts,limit,active,fromCurrent:labels.includes('current chart'),lock:!!request[4],goal:goal?studyGoal:null};
   return completeComparison();
  }
  if(q==='forget comparison preferences'){
   preferences=[];return {message:'Comparison preferences cleared.'};
  }
  if(q==='review comparison preferences'||q==='undo comparison preference'){
   if(!H.alive()||!H.onChart?.())return {message:'Open the chart first.'};
   if(q.startsWith('undo'))preferences.pop();
   const {fixed,periods,lean}=preference();
   return {message:'Recent choices favoring fewer chart changes, '+fixed+'. Smaller period changes, '+periods+'. '+(lean?'Current preference, '+lean+'.':'No clear preference.')};
  }
  if(['park voice comparison','review parked comparison','resume parked comparison','forget parked comparison','check parked comparison','resume parked comparison on current chart'].includes(q)){
   const message=text=>({message:text});
   if(!H.alive()||!H.onChart?.()){parked=null;return message('Open the chart to manage comparisons.');}
   if(q==='forget parked comparison'){parked=null;return message('Parked comparison cleared.');}
   const now=Date.now(),expired=x=>now<x.at||now-x.at>=120000;
   if(parked&&expired(parked))parked=null;
   if(q==='park voice comparison'){
    if(parked)return message('A saved layout already exists. Clear it before saving another.');
    const d=voiceSetup;
    if(!d||expired(d)||!d.panels?.length||!d.parts.length||d.parts.some(x=>!x.startsWith('add '))||d.panels.includes(d.base))return message('Use a valid studies-only comparison with distinct panels.');
    if(H.busy())return message('Wait for the current task to finish.');
    if(d.staged&&(d.staged.targets.join('|')!==[d.base,...d.panels].join('|')||d.staged.parts.join('|')!==d.parts.join('|')))return message('Resolve changes to the staged solution before parking.');
    parked={at:d.at,base:d.base,parts:d.parts.slice(),panels:d.panels.slice(),staged:d.staged,flags:d.flags,preferenceId:d.preferenceId};
    voiceSetup=null;return message('Comparison parked on this page. Original deadline retained. No actions queued.');
   }
   if(!parked)return message('No unexpired comparison parked here.');
   const {at,base,panels,parts,staged,flags,preferenceId}=parked;
   if(q==='review parked comparison')return message([base,...panels].map(x=>x.slice(5)).join(', ')+'. '+parts.map(x=>x.slice(4)).join(', ')+'. '+Math.ceil((at+120000-now)/1000)+' seconds remaining.');
   const active=currentChart();
   const issues=[];
   if(staged){
    if(staged.goal&&staged.goal!==JSON.stringify(studyGoal))issues.push('Saved goal changed');
    if(staged.focus&&staged.focus!==active?.base)issues.push('Locked chart lost focus');
    if(staged.targets.join('|')!==[base,...panels].join('|')||staged.parts.join('|')!==parts.join('|'))issues.push('Draft changed after solving');
   }
   if(q==='check parked comparison'){
    if(issues.length)return message(issues.join('. ')+'. Review before continuing.');
    if(active?.base!==base||!active.studies)return message('Open the primary chart with verified studies to check overlap.');
    const overlap=parts.filter(x=>active.studies.includes(x));
    return message(overlap.length?'Already on the primary chart, '+overlap.map(x=>x.slice(4)).join(', ')+'.':'No duplicate primary studies detected.');
   }
   if(voiceSetup||H.busy())return message('Finish the current draft or task before resuming.');
   if(issues.length)return message(issues.join('. ')+'. Restore the original conditions first.');
   let target=base,secondary=panels;
   if(q.endsWith('on current chart')){
    if(staged)return message('Resume the solved layout on its original targets first.');
    if(!active||active.base.split(' ')[2]!==base.split(' ')[2])return message('Choose a verified chart with the same interval.');
    target=active.base;
    secondary=panels.map(x=>x===target?base:x);
   }
   voiceSetup={at,base:target,panels:secondary,parts,staged,flags,preferenceId,past:[],future:[]};
   parked=null;return message('Resumed on '+target.slice(5)+'. Review before previewing. No approval carried over.');
  }
  if(/^(?:start|pause|resume|review|forget) voice coaching$/.test(q)||/^forget voice coaching for /.test(q)){
   if(!H.alive()||!H.onChart?.())return {message:'Open the chart to manage draft coaching.'};
   if(q==='forget voice coaching'){
    coaching=null;if(voiceSetup)delete voiceSetup.flags;
    return {message:'Draft coaching off. Counts cleared.'};
   }
   if(q==='start voice coaching'){
    if(!coaching)coaching={counts:{},enabled:true};
    coaching.enabled=true;
    return {message:'Draft coaching on. Only category counts stay on this page.'};
   }
   if(!coaching)return {message:'No draft coaching saved on this page.'};
   if(q==='review voice coaching'){
    const recurring=Object.entries(coaching.counts).filter(([,n])=>n>=2).sort((a,b)=>b[1]-a[1]);
    return {message:(coaching.enabled?'Active. ':'Paused. ')+(recurring.length?recurring.map(([k,n])=>k+', '+n+' drafts. '+tips[k]).join(' '):'No repeated patterns yet.')};
   }
   if(q.startsWith('forget voice coaching for ')){
    const key=q.split(' ').slice(4).join(' ');
    if(!Object.hasOwn(tips,key))return {message:'Choose duplicate, capacity, transfer, periods or panels.'};
    delete coaching.counts[key];voiceSetup?.flags?.delete(key);return {message:'Cleared that category.'};
   }
   coaching.enabled=q==='resume voice coaching';
   return {message:coaching.enabled?'Draft coaching resumed.':'Draft coaching paused. Counts frozen.'};
  }
  if(q==='forget voice study goal'){
   if(pausedPlan?.goal||pausedPlan?.history?.some(x=>x.goal))pausedPlan=null;
   repairVotes=[];studyGoal=null;return {message:'Study goal cleared for this page.'};
  }
  if(q==='review voice study goal'){
   if(!H.alive()||!H.onChart?.()||!studyGoal)return {message:'No study goal available here.'};
   return {message:'Study goal for '+studyGoal.frame+', '+studyGoal.steps.map(x=>x.slice(4)).join(', ')+'.'};
  }
  if(q.startsWith('fit my study goal here')){
   const note=message=>({message});
   if(voiceSetup)return note('Review or discard the current draft first.');
   if(!studyGoal||!H.alive()||!H.onChart?.()||H.busy())return note('Use a ready chart and a saved study goal first.');
   const active=currentChart();
   if(!active?.studies||!draftTarget(active.base))return note('Verify the focused chart and indicator list first.');
   const request=q.length<=280&&/^fit my study goal here (?:with at most ([a-z0-9-]+) additions?|without adding indicators|with fewest additions) within ([a-z0-9 -]{1,50}) (minutes?|hours?|bars?)(?: keeping (.{1,150}) exact)?$/.exec(q);
   if(!request)return note('Give an addition limit and a maximum difference in minutes, hours or bars.');
   const number=x=>/^(0|[1-9]\d{0,5})$/.test(x)?Number(x):wholeWords(x);
   const fewest=q.includes('with fewest additions');
   const cap=request[1]?number(request[1]):fewest?7:0;
   const amount=number(request[2]),frame=active.base.split(' ')[2];
   const unit=request[3].startsWith('hour')?60:request[3].startsWith('bar')?{'1m':1,'5m':5,'15m':15,'30m':30,'1h':60,'4h':240}[frame]:1;
   if(cap==null||cap>7||amount==null||amount*unit>999999)return note('Check the count and time limit. No draft created.');
   const protectedSteps=request[4]?comparisonStudies(request[4]):[];
   if(!protectedSteps||protectedSteps.some(x=>!studyGoal.steps.includes(x)))return note('Check every protected study against the saved goal. No draft created.');
   const draft=voiceSetup={at:Date.now(),base:active.base,parts:[],past:[],future:[],fit:{active,fewest,pins:protectedSteps.map(x=>x.slice(4))}};
   const result=compose('plan duration budget with '+cap+' additions within '+amount*unit+' minutes');
   delete draft.fit;
   if(!draft.durationRequest){voiceSetup=null;return result;}
   return note(active.base.slice(5)+', tolerance '+amount*unit+' minutes. '+result.message);
  }
  if(!voiceSetup&&!/^(?:(?:review|retry|restore) comparison constraints|(?:audit|inspect|reconcile|preview|match) duration goal|minimum duration tolerance|compare duration budgets|(?:plan|preview|explain|review) duration budget|explain voice goal conversion|(?:read|preview) recommended comparison|why that comparison|(?:learn|recommend|balance|read|preview|compare|limit|restore|explain) voice tradeoffs?|(?:solve|stage|inspect|compare) voice periods|(?:check|release) staged solution|solve voice comparison|(?:read|stage) voice alternative|stage voice solution|read voice solution|(?:save|replace|check|fill|scale|audit|project|reconcile|preview|inspect|capture|trim) voice study goal|(?:pin|review|scale) visible voice studies|check voice overlaps|change voice study|(?:suggest|keep|list) compatible voice|(?:add|replace|move|remove|list|undo|redo|sort|clear|keep|check) voice panels?|(?:preview|read) voice comparison|(?:replace|pair|remove|scale|sort|inspect|trim) voice studies|(?:shift|mirror|trim|center|inspect|bisect) voice levels|compare voice studies|skip visible voice studies|copy visible voice studies|check voice target|sort voice levels|(?:start|preview|read|discard) voice setup|verify voice price|read voice price digits|(?:read|replace|remove|move|undo|insert|append) voice steps?|(?:undo|redo|review) voice edits?|validate voice setup|(?:save|replace|compare|restore|merge|clear|change|check|scale|transfer) voice draft|keep new voice additions)\b/.test(q))return null;
  const notice=message=>({message});
  if(!H.onChart?.()||!H.alive()){voiceSetup=null;return notice('Open the chart page to compose a voice setup.');}
  if(voiceSetup&&Date.now()-voiceSetup.at>=120000){voiceSetup=null;return notice('Voice setup expired. Start a new setup.');}
  if(q==='discard voice setup'){voiceSetup=null;return notice('Draft cleared.');}
  const additions=body=>{
   if(!body||body.length>280)return null;
   const group=body.split(' then ').map(draftStep);
   return group.length<=7&&group.every(Boolean)&&new Set(group).size===group.length?group:null;
  };
  const initial=q.startsWith('start voice setup for ')?q.indexOf(' then '):-1;
  const startText=initial<0?q:q.slice(0,initial);
  const target=/^start voice setup for (gold|silver|bitcoin|oil|eurusd|gbpusd) (1m|5m|15m|30m|1h|4h|one minute|five minutes|fifteen minutes|thirty minutes|one hour|four hours)$/.exec(startText);
  if(target||startText==='start voice setup for current chart'){
   if(voiceSetup)return notice('Discard or preview the current voice setup first.');
   if(H.busy())return notice('Wait for the current task to finish before composing.');
   const tf=target&&(({'one minute':'1m','five minutes':'5m','fifteen minutes':'15m','thirty minutes':'30m','one hour':'1h','four hours':'4h'})[target[2]]||target[2]);
   const base=target?'show '+target[1]+' '+tf:currentChart()?.base;
   if(!base||!draftTarget(base))return notice('Choose a supported market and interval on a ready chart.');
   const seed=initial<0?[]:additions(q.slice(initial+6));
   if(!seed)return notice('Check each addition. No draft started.');
   voiceSetup={at:Date.now(),base,parts:seed,past:seed.length?[{base,parts:[]}]:[],future:[]};
   const pattern=coaching?.enabled&&Object.entries(coaching.counts).filter(([,n])=>n>=3).sort((a,b)=>b[1]-a[1])[0];
   const goalReminder=studyGoal?(studyGoal.frame===base.split(' ')[2]?' Saved study goal available.':' Saved study goal uses '+studyGoal.frame+'. Check the interval.'):'';
   return notice('Draft started. '+(seed.length?seed.length+' additions queued. ':'')+(pattern?tips[pattern[0]]:seed.length?'Review before previewing.':'Tell me the chart additions.')+goalReminder);
  }
  if(!voiceSetup)return notice('Say start voice setup for gold one hour, for example.');
  const {base,parts,past,future}=voiceSetup;
  const checkedPreview=(steps=voiceSetup.parts)=>verifyChartPreview(base,steps);
  if(q==='validate voice setup'){
   const result=checkedPreview();
   return result.message?result:notice('Verified target and '+parts.length+' additions locally. No preview submitted.');
  }
  const snapshot=()=>({base,parts:parts.slice()});
  const change=(next,message,nextBase=base)=>{
   if(next.length>7||new Set(next).size!==next.length)return coachingNote(next.length>7?'capacity':'duplicate','That edit would duplicate a step or exceed seven additions.');
   if(nextBase===base&&next.join('|')===parts.join('|'))return notice('Draft unchanged.');
   past.push(snapshot());if(past.length>16)past.shift();future.length=0;
   voiceSetup.base=nextBase;voiceSetup.parts=next;
   return notice(message);
  };
  const units={'1m':1,'5m':5,'15m':15,'30m':30,'1h':60,'4h':240};
  const tolerance=/^(match|preview) duration goal within ([1-9]\d{0,5}) minutes?(?: keeping ((?:ema|sma|wma|hma|atr|rsi) [1-9]\d{0,2}) exact)?$/.exec(q);
  const budgetGoal=/^minimum duration tolerance(?: with ([0-7]) additions?)?$/.exec(q);
  const budgetPlan=/^plan duration budget with ([0-7]) additions? within (0|[1-9]\d{0,5}) minutes?(?: keeping ((?:ema|sma|wma|hma|atr|rsi) [1-9]\d{0,2}) exact)?$/.exec(q);
  const adjustBudget=/^(?:set capacity to ([0-7]) additions?|set tolerance to (0|[1-9]\d{0,5}) minutes?|keep ((?:ema|sma|wma|hma|atr|rsi) [1-9]\d{0,2}) exact|release ((?:ema|sma|wma|hma|atr|rsi) [1-9]\d{0,2})|undo budget change|review budget constraints|prefer (fewest additions|lowest deviation|balanced limits))$/.exec(q);
  if(q.startsWith('plan duration budget')&&!budgetPlan){
   delete voiceSetup.durationPlan;delete voiceSetup.durationRequest;
   return notice('Specify zero to seven additions and a whole minute limit. Previous proposal cleared.');
  }
  const omitAnswer=/^refresh without answer for ((?:ema|sma|wma|hma|atr|rsi) [1-9]\d{0,2})$/.exec(q);
  const refreshRepair=/^(read|choose) refresh repair ([1-9]\d?)$/.exec(q);
  const restoreRefresh=q==='restore pre-refresh answers';
  const refreshBudget=!!refreshRepair||restoreRefresh||!!omitAnswer||q==='refresh duration budget'||q==='refresh ignoring tie answers';
  const repair=/^find budget repairs(?: preserving ((?:ema|sma|wma|hma|atr|rsi) [1-9]\d{0,2}))?$/.exec(q);
  let selectRepair=/^(read|choose) budget repair ([1-9]\d?)$/.exec(q);
  const learnRepair=/^remember repair ([1-9]\d?) over ([1-9]\d?)$/.exec(q);
  const contrastRepair=/^compare budget repairs ([1-9]\d?) and ([1-9]\d?)$/.exec(q);
  const adviseRepair=!!contrastRepair||['recommend budget repair','why this budget repair','choose recommended repair','cost of keeping protections'].includes(q);
  const trimSearch=/^find draft reductions(?: keeping step ([1-7]))?$/.exec(q);
  const trimPick=/^(read|preview) draft reduction ([1-9][0-9]?)$/.exec(q);
  const tieAction=/^(read|choose) budget tie ([1-9]\d?)$/.exec(q);
  const tieCompare=/^compare budget ties ([1-9]\d?) and ([1-9]\d?)$/.exec(q);
  const tieFilter=/^which budget ties add ((?:ema|sma|wma|hma|atr|rsi) [1-9]\d{0,2})$/.exec(q);
  let tieRule=/^(require|exclude) ((?:ema|sma|wma|hma|atr|rsi) [1-9]\d{0,2}) in budget ties$/.exec(q);
  const answerTie=['include that study','exclude that study','what changes either way','ask about another study'].includes(q);
  const reconsider=/^(explain|restore) excluded tie ([1-9]\d?)$/.exec(q);
  const guideTie=!!reconsider||q==='review tie answers'||q==='reverse last tie answer'||answerTie||!!tieRule||['next budget question','undo tie filter','show remaining ties','choose remaining tie'].includes(q);
  const followBudget=guideTie||!!tieAction||!!tieCompare||!!tieFilter||q==='review budget ties'||!!trimSearch||!!trimPick||!!learnRepair||adviseRepair||!!repair||!!selectRepair||refreshBudget||!!adjustBudget||['review settled answers','project combined budget','preview combined budget','compare budget priorities','check budget changes','inspect budget matches','check budget resilience','preview duration budget','explain duration budget','review duration budget'].includes(q);
  if(budgetPlan){delete voiceSetup.durationPlan;delete voiceSetup.durationRequest;}
  if(budgetPlan||followBudget||tolerance||budgetGoal||q==='compare duration budgets'||['audit duration goal','inspect duration goal','reconcile duration goal','preview duration goal'].includes(q)){
   const goal=studyGoal,live=currentChart();
   if(!goal||live?.base!==base||!live.studies)return notice('Verify the matching chart, its indicators and a saved study goal first.');
   const frame=base.split(' ')[2],visible=live.studies;
   const fit=voiceSetup.fit;
   if(fit&&fit.active.studies.slice().sort().join('|')!==visible.slice().sort().join('|'))return notice('Indicators changed. Try the request again.');
   const rows=goal.steps.map(step=>{
    const [,type,n]=step.split(' '),span=units[goal.frame]*Number(n),bars=span/units[frame];
    const target=draftStep('add '+type+' '+bars);
    return {step,type,span,bars,target};
   });
   const unit=units[frame];
   if(budgetGoal||q==='compare duration budgets'){
    const {points,blocked,minMissing}=durationFrontier(rows,visible,unit);
    if(!points.length)return notice('Cannot add or cover '+blocked.join(', ')+'. Change the interval or verify more visible studies.');
    if(!budgetGoal)return notice(points.map(x=>x.missing+(x.missing===1?' addition at ':' additions at ')+x.limit+' minutes').join('. ')+'. Exact matches reserved.');
    const cap=Number(budgetGoal[1]||0),best=points.find(x=>x.missing<=cap);
    if(!best)return notice('At least '+minMissing+' additional studies needed even with unlimited tolerance. Exact matches reserved.');
    return notice('Smallest maximum deviation, '+best.limit+' minutes with exact matches reserved. '+best.missing+(best.missing===1?' addition.':' additions.')+' Goal unchanged.');
   }
   let limitedGaps=null;
   if(budgetPlan||followBudget){
    const key=JSON.stringify([base,parts,visible.slice().sort(),voiceSetup.panels||[]]);
    const prior=voiceSetup.durationRequest;
    const draftKey=JSON.stringify([base,parts,voiceSetup.panels||[]]);
    const list=items=>items.map(x=>x.slice(4)).join(', ')||'none';
    const diff=(a,b)=>a.filter(x=>!b.includes(x));
    let chosenTie=null;
    if(guideTie||tieAction||tieCompare||tieFilter||q==='review budget ties'){
     if(!prior?.ties||prior.goal!==goal||prior.key!==key)return notice('No current tied budget. Recalculate for this chart.');
     const {sets,limit,cost}=prior.ties;
     const common=sets[0].filter(x=>sets.every(set=>set.includes(x)));
     const filters=prior.ties.filters||(prior.ties.filters=[]);
     const all=sets.map((_,i)=>i);
     if(q==='undo tie filter'){
      if(!filters.length||filters.length===1&&prior.ties.truncated)return notice('No tie filter to undo.');
      filters.pop();
     }
     let ids=filters.at(-1)?.ids||all;
     const rules=filters.at(-1)?.rules||[];
     const describe=items=>items.map(x=>(x.want?'include ':'exclude ')+x.target.slice(4)).join(', ')||'none';
     const record=(ids,rules)=>{
      filters.push({ids,rules});
      if(filters.length>17){filters.shift();prior.ties.truncated=true;}
     };
     const has=(i,target)=>sets[i].some(r=>r.target===target);
     const accepts=(i,r)=>has(i,r.target)===r.want;
     if(q==='review tie answers'){
      const inferred=sets[ids[0]].filter(x=>!common.includes(x)&&!rules.some(r=>r.target===x.target)&&ids.every(i=>sets[i].includes(x)));
      return notice('Your answers, '+describe(rules)+'. Implied additions, '+list(inferred.map(x=>x.target))+'.');
     }
     if(reconsider){
      const index=Number(reconsider[2])-1;
      if(!sets[index])return notice('Choose an existing option.');
      const conflicts=rules.filter(r=>!accepts(index,r));
      if(!conflicts.length)return notice('That option is already available.');
      const kept=rules.filter(r=>accepts(index,r));
      const restored=all.filter(i=>kept.every(r=>accepts(i,r)));
      if(reconsider[1]==='explain')return notice('Conflicting answers, '+describe(conflicts)+'. Removing only these leaves '+restored.length+' options.');
      record(restored,kept);ids=restored;
     }
     if(q==='reverse last tie answer'){
      if(!rules.length)return notice('No tie answer to reverse.');
      const last=rules.at(-1),changed=rules.slice(0,-1).concat({...last,want:!last.want});
      const next=all.filter(i=>changed.every(r=>accepts(i,r)));
      if(!next.length)return notice('Earlier answers prevent that reversal. No changes made.');
      record(next,changed);ids=next;
     }
     const question=prior.ties.question;
     if(answerTie&&!question)return notice('Ask for the next budget question first.');
     if(q==='what changes either way'){
      const consequences=want=>{
       const group=ids.filter(i=>has(i,question.target)===want);
       const fixed=sets[group[0]].filter(r=>group.every(i=>sets[i].includes(r))&&!ids.every(i=>sets[i].includes(r)));
       return list(fixed.map(r=>r.target));
      };
      return notice('Including '+question.target.slice(4)+' requires '+consequences(true)+'. Excluding it requires '+consequences(false)+'.');
     }
     if(answerTie&&q!=='ask about another study')tieRule=[q,q==='include that study'?'require':'exclude',question.target.slice(4)];
     if(tieRule||q==='undo tie filter')delete prior.ties.question;
     if(tieRule){
      const target='add '+tieRule[2],want=tieRule[1]==='require';
      if(!all.some(i=>has(i,target)))return notice('No tied option adds that period.');
      const next=ids.filter(i=>has(i,target)===want);
      if(!next.length){
       const alternatives=all.filter(i=>has(i,target)===want);
       if(!alternatives.length)return notice('Every optimal set requires '+target.slice(4)+'. Earlier choices retained.');
       const costs=alternatives.map(i=>rules.filter(r=>!accepts(i,r)).length),least=Math.min(...costs);
       const closest=alternatives.filter((_,k)=>costs[k]===least).map(i=>i+1);
       return notice('That conflicts with every remaining option. Minimum answers to revisit, '+least+'. Closest options, '+closest.join(', ')+'. Earlier choices retained.');
      }
      if(next.length===ids.length)return notice('Every remaining option already meets that condition.');
      record(next,rules.concat({target,want}));ids=next;
     }
     const remaining=ids.map(i=>i+1).join(', ');
     if((q==='next budget question'||answerTie)&&ids.length>1){
      const skipped=q==='ask about another study'?[...question.skipped,question.target]:[];
      const memo=new Map(),targets=[...new Set(sets.flat().map(r=>r.target))];
      const solve=group=>{
       if(group.length<2)return {depth:0};
       const key=group.join(',');
       if(memo.has(key))return memo.get(key);
       let best=null;
       for(const target of targets){
        if(group===ids&&skipped.includes(target))continue;
        const yes=group.filter(i=>has(i,target)),no=group.filter(i=>!has(i,target));
        if(!yes.length||!no.length)continue;
        const depth=1+Math.max(solve(yes).depth,solve(no).depth),width=Math.max(yes.length,no.length);
        if(!best||depth<best.depth||depth===best.depth&&width<best.width)best={depth,width,target,yes:yes.length,no:no.length};
       }
       memo.set(key,best);return best;
      };
      const ask=solve(ids);
      if(!ask)return notice('No other distinction remains. The previous question is still open.');
      prior.ties.question={target:ask.target,skipped};
      return notice('Include '+ask.target.slice(4)+'? With it, '+ask.yes+'. Without it, '+ask.no+'. Worst case, '+ask.depth+(ask.depth===1?' decision':' decisions')+' including this one.');
     }
     if(guideTie&&q!=='choose remaining tie'){
      const fixed=sets[ids[0]].filter(x=>ids.every(i=>sets[i].includes(x)));
      return notice('Remaining options, '+remaining+'. Required additions, '+list(fixed.map(x=>x.target))+'.');
     }
     if(q==='choose remaining tie'&&ids.length!==1)return notice('Still ambiguous. Remaining options, '+remaining+'.');
     if(tieFilter){
      const ids=(filters.at(-1)?.ids||all).filter(i=>has(i,'add '+tieFilter[1])).map(i=>i+1);
      return notice(ids.length?'Matching options, '+ids.join(', ')+'.':'No tied option adds that period on this chart.');
     }
     if(tieCompare){
      const [a,b]=tieCompare.slice(1).map(n=>sets[Number(n)-1]);
      if(!a||!b||a===b)return notice('Choose two distinct tied options.');
      return notice('Only in the first, '+list(diff(a,b).map(x=>x.target))+'. Only in the second, '+list(diff(b,a).map(x=>x.target))+'. Same total deviation, '+cost+' minutes.');
     }
     if(!tieAction&&!guideTie)return notice(sets.length+' distinct addition sets. Required in all, '+list(common.map(x=>x.target))+'. Maximum deviation '+limit+' minutes.');
     const index=tieAction?Number(tieAction[2])-1:ids[0];
     const selected=sets[index];
     if(!selected)return notice('Choose an option from 1 to '+sets.length+'.');
     if(tieAction?.[1]==='read')return notice('Add '+list(selected.map(x=>x.target))+'. Exact source requirements, '+list(selected.map(x=>x.step))+'. Total deviation '+cost+' minutes.');
     if(!ids.includes(index))return notice('That option was filtered out. Undo the filter before choosing it.');
     chosenTie=diff(selected,common).map(x=>x.step.slice(4));
    }
    if(trimSearch||trimPick||q==='project combined budget'||q==='preview combined budget'){
     if(!prior||prior.goal!==goal||prior.key!==key)return notice('Recalculate the budget before combining additions.');
     if(voiceSetup.panels?.length||voiceSetup.staged||!parts.length)return notice('Use a single unstaged chart with queued additions.');
     const duplicate=parts.filter(x=>visible.includes(x));
     const original=diff(parts,duplicate);
     const solveCombined=retained=>{
      const queued=retained.filter(x=>x.startsWith('add '));
      const projected=visible.concat(queued);
      const slots=Math.min(prior.cap-queued.length,7-retained.length);
      if(slots<0)return notice('Queued indicators alone exceed the cap by '+(-slots)+'. Nothing removed.');
      const forced=rows.filter(x=>prior.pins.includes(x.step.slice(4))&&!projected.includes(x.target));
      const free=rows.filter(x=>!forced.includes(x));
      const {points,blocked}=durationFrontier(free,projected,unit);
      if(!points.length)return notice('Cannot cover '+blocked.join(', ')+'. Check the interval.');
      const allowed=points.filter(p=>p.limit<=prior.limit);
      if(!allowed.length)return notice('Queued studies cannot meet the time limit. Minimum deviation '+points[0].limit+' minutes.');
      const feasible=allowed.filter(p=>p.missing+forced.length<=slots);
      if(!feasible.length){
       const extra=allowed.at(-1).missing+forced.length;
       return notice('Combined request needs '+(queued.length+extra)+' indicator slots and '+(retained.length+extra)+' total steps. Cap '+prior.cap+', step limit seven. No preview submitted.');
      }
      const usage=p=>Math.max((queued.length+forced.length+p.missing)*(prior.limit||1),p.limit*(prior.cap||1));
      const point=prior.objective==='fewest additions'?feasible.at(-1):prior.objective==='balanced limits'?
       feasible.reduce((a,b)=>usage(b)<usage(a)?b:a):feasible[0];
      return {retained,queued,projected,slots,forced,free,point};
     };
     if(trimSearch){
      delete prior.reductions;
      const keep=parts[Number(trimSearch[1])-1];
      if(trimSearch[1]&&!original.includes(keep))return notice('Choose a pending step that is not already visible.');
      const eligible=original.filter(x=>x.startsWith('add ')&&x!==keep&&!rows.some(r=>r.target===x&&prior.pins.includes(r.step.slice(4))));
      let size=Infinity,choices=[];
      for(let mask=0;mask<(1<<eligible.length);mask++){
       const omit=eligible.filter((_,k)=>mask&(1<<k));
       if(omit.length>size)continue;
       const result=solveCombined(diff(original,omit));
       if(!result.point)continue;
       if(!mask)return notice('All additions fit. No reduction needed.');
       if(omit.length<size){size=omit.length;choices=[];}
       choices.push({omit,limit:result.point.limit,count:result.queued.length+result.forced.length+result.point.missing});
      }
      if(!choices.length)return notice('Omitting eligible indicators cannot resolve the limits. Levels and protected steps retained.');
      choices.sort((a,b)=>a.limit-b.limit||a.count-b.count);
      prior.reductions=choices;
      return notice(choices.length+(choices.length===1?' option.':' options.')+' Minimum omissions '+size+'. Required in every option, '+list(eligible.filter(x=>choices.every(c=>c.omit.includes(x))))+'. No draft changes.');
     }
     const reduction=trimPick&&prior.reductions?.[Number(trimPick[2])-1];
     if(trimPick&&!reduction)return notice('Find draft reductions first and select a listed option.');
     const result=solveCombined(reduction?diff(original,reduction.omit):original);
     if(!result.point)return result;
     const {retained,queued,projected,slots,forced,free,point}=result;
     const match=matchDurations(free,projected,unit,point.limit);
     const tied=match.open.filter((r,i)=>match.options[i].size>1&&match.options[i].has(null));
     if(tied.length)return notice('Choose an exact requirement first, '+tied.map(r=>r.step.slice(4)).join(' or ')+'.');
     const extra=match.open.filter((r,i)=>match.options[i].has(null)).concat(forced).map(x=>x.target);
     const combined=retained.concat(extra);
     if(!combined.length)return notice(reduction?'Omit '+list(reduction.omit)+'. All requirements already covered. No preview needed.':'All queued indicators already visible. No additions needed.');
     if(extra.includes(null)||extra.length>slots)return notice('Unable to verify the combined set.');
     if(trimPick?.[1]==='read')return notice('Omit '+reduction.omit.map(x=>'step '+(parts.indexOf(x)+1)+' '+x.slice(4)).join(', ')+'. Add '+list(extra)+'. Maximum deviation '+point.limit+' minutes. '+combined.length+' total steps.');
     if(q==='project combined budget')return notice('Retain '+retained.length+(retained.length===1?' step.':' steps.')+' Skip visible '+list(duplicate)+'. Add '+list(extra)+'. '+(queued.length+extra.length)+' indicator slots. Maximum deviation '+point.limit+' minutes.');
     if(H.busy())return notice('Page busy. Draft retained.');
     return {...checkedPreview(combined),guard:()=>{
      const latest=currentChart();
      return goal===studyGoal&&latest?.base===base&&latest.studies?.slice().sort().join('|')===visible.slice().sort().join('|');
     }};
    }
    if(q==='review settled answers'){
     if(!prior||prior.goal!==goal||prior.key!==key)return notice('Refresh the budget before reviewing settled answers.');
     const settled=prior.settled||[];
     return notice(settled.length?settled.map(r=>(r.want?'Include ':'Exclude ')+r.target.slice(4)+
      (visible.includes(r.target)?' already visible':' settled by the current options')).join('. ')+'.':'No settled answers in this budget.');
    }
    if(q==='check budget changes'||refreshBudget){
     if(!prior||prior.goal!==goal||prior.draftKey!==draftKey)return notice('The draft or goal changed. Plan the budget again.');
     if(q==='check budget changes'){
      if(prior.key===key)return notice('No visible indicator changes.');
      const added=diff(visible,prior.visible),lost=diff(prior.visible,visible);
      const exact=rows.map(x=>x.target);
      return notice('Newly visible, '+list(added)+'. No longer visible, '+list(lost)+'. Exact requirements gained, '+list(added.filter(x=>exact.includes(x)))+
       '. Exact requirements lost, '+list(lost.filter(x=>exact.includes(x)))+'.');
     }
    }
    if(repair||selectRepair||learnRepair||adviseRepair){
     if(!prior||prior.goal!==goal||prior.key!==key)return notice('Recalculate the budget before checking repairs.');
     const market=base.split(' ')[1];
     const studyKey=name=>{
      const r=rows.find(x=>x.step.slice(4)===name);
      return r.type+' '+r.span+' minutes';
     };
     if(learnRepair){
      const [a,b]=learnRepair.slice(1).map(n=>prior.repairs?.[Number(n)-1]);
      if(!a||!b||a===b)return notice('Compare two different listed repairs first.');
      const keep=diff(b.release,a.release),drop=diff(a.release,b.release);
      if(keep.length!==1||drop.length!==1)return notice('Multiple protections differ. Choose options differing by one exchange.');
      const id=voiceSetup.voteId||(voiceSetup.voteId={});
      const vote={market,id,keep:studyKey(keep[0]),drop:studyKey(drop[0])};
      repairVotes=repairVotes.filter(x=>x.id!==id).slice(-7);
      repairVotes.push(vote);
      return notice('Remembered for this call on '+market+', keep '+vote.keep+' before '+vote.drop+'. No changes made.');
     }
     if(contrastRepair){
      const [a,b]=contrastRepair.slice(1).map(n=>prior.repairs?.[Number(n)-1]);
      if(!a||!b||a===b)return notice('Compare two distinct listed options.');
      const delta=(n,label)=>n===0?'same '+label:Math.abs(n)+(n>0?' more ':' fewer ')+label;
      return notice('First option keeps '+(diff(b.release,a.release).join(', ')||'none')+' instead of '+(diff(a.release,b.release).join(', ')||'none')+
       '. '+delta(a.limit-b.limit,'minutes of maximum deviation')+', '+delta(a.missing-b.missing,'additions')+'.');
     }
     if(q==='cost of keeping protections'){
      const forced=rows.filter(x=>prior.pins.includes(x.step.slice(4))&&!visible.includes(x.target));
      const fit=durationFrontier(rows.filter(x=>!forced.includes(x)),visible,unit).points.filter(p=>p.limit<=prior.limit).at(-1);
      if(!fit)return notice('Extra slots alone cannot protect all requirements at this tolerance.');
      const needed=fit.missing+forced.length;
      return notice('Keeping every protection needs '+needed+' slots, '+Math.max(0,needed-prior.cap)+' beyond the cap. Reserved additions, '+list(forced.map(x=>x.target))+'.');
     }
     const votes=repairVotes.filter(x=>x.market===market&&x.id!==voiceSetup.voteId);
     const suggestion=choices=>{
      if(!choices||choices.length<2)return null;
      const losses=choices.map(c=>c.release.map(studyKey));
      const wins=(a,b)=>votes.filter(v=>!a.includes(v.keep)&&a.includes(v.drop)&&b.includes(v.keep)&&!b.includes(v.drop)).length;
      const winner=losses.findIndex(a=>losses.every(b=>a===b||wins(a,b)-wins(b,a)>=2));
      if(winner<0)return null;
      const choice=choices[winner];
      const kept=prior.pins.filter(x=>!choice.release.includes(x)&&choices.some(c=>c.release.includes(x)));
      const lead=Math.min(...losses.filter((_,i)=>i!==winner).map(b=>wins(losses[winner],b)-wins(b,losses[winner])));
      const penalty=choice.limit-choices[0].limit;
      const message=' Earlier choices on '+market+' favor option '+(winner+1)+' to preserve '+kept.join(', ')+'. Maximum deviation '+choice.limit+' minutes.'+
       (penalty?' That costs '+penalty+' extra minutes versus option 1.':'');
      return {winner,lead,message};
     };
     if(adviseRepair){
      const rec=suggestion(prior.repairs);
      if(!rec)return notice('No clear preference. '+(!prior.repairs||prior.repairs.length<2?'Find at least two options first.':
       votes.length<2?'Need two earlier choices for this market.':'No option leads every alternative by two votes.'));
      if(q==='why this budget repair')return notice('Minimum vote lead '+rec.lead+' across '+votes.length+' earlier market choices.'+rec.message);
      if(q==='recommend budget repair')return notice(rec.message);
      selectRepair=[q,'choose',rec.winner+1];
     }
     if(repair){
      delete prior.repairs;
      const {pins,cap,limit}=prior;
      if(repair[1]&&!pins.includes(repair[1]))return notice('Choose an already protected study.');
      const eligible=pins.filter(name=>name!==repair[1]);
      let size=Infinity,choices=[];
      for(let mask=0;mask<1<<eligible.length;mask++){
       const release=eligible.filter((_,i)=>mask&(1<<i));
       if(release.length>size)continue;
       const forced=rows.filter(x=>pins.includes(x.step.slice(4))&&!release.includes(x.step.slice(4))&&!visible.includes(x.target));
       if(forced.length>cap)continue;
       const free=rows.filter(x=>!forced.includes(x));
       const best=durationFrontier(free,visible,unit).points.find(p=>p.missing+forced.length<=cap);
       if(!best||best.limit>limit)continue;
       if(!mask)return notice('Limits already feasible. No protection needs to change.');
       if(release.length<size){choices=[];size=release.length;}
       choices.push({release,limit:best.limit,missing:best.missing+forced.length});
      }
      if(!choices.length)return notice('Releasing eligible protections alone cannot meet both limits. No changes made.');
      choices.sort((a,b)=>a.limit-b.limit||a.missing-b.missing);
      prior.repairs=choices;
      const required=eligible.filter(name=>choices.every(c=>c.release.includes(name)));
      return notice(choices.length+' minimal options. Release count '+size+'. Required in every option, '+(required.join(', ')||'none')+'. Lowest maximum deviation '+choices[0].limit+' minutes.'+(suggestion(choices)?.message||''));
     }
     const selected=prior.repairs?.[Number(selectRepair[2])-1];
     if(!selected)return notice('Find repairs first and choose a listed option.');
     if(selectRepair[1]==='read'){
      const retained=prior.pins.filter(name=>!selected.release.includes(name));
      return notice('Release '+selected.release.join(', ')+'. Still protected, '+(retained.join(', ')||'none')+'. Maximum deviation '+selected.limit+' minutes. Additions '+selected.missing+'.');
     }
    }
    if(budgetPlan||adjustBudget||refreshBudget||selectRepair||chosenTie){
     if(!budgetPlan&&!refreshBudget&&(!prior||prior.key!==key||prior.goal!==goal))return notice('Recalculate the duration budget for the current chart and draft.');
     let cap=budgetPlan?Number(budgetPlan[1]):prior.cap,limit=budgetPlan?Number(budgetPlan[2]):prior.limit;
     let objective=budgetPlan?(fit?.fewest?'fewest additions':'lowest deviation'):prior.objective;
     let pins=fit?fit.pins:budgetPlan?(budgetPlan[3]?[budgetPlan[3]]:[]):prior.pins.slice();
     const history=budgetPlan?[]:prior.history.slice();
     const activeRules=prior?.ties?.filters?.at(-1)?.rules||[];
     const tieAnswers=activeRules.concat((prior?.settled||[]).filter(r=>!activeRules.some(a=>a.target===r.target)));
     let replay=q==='refresh duration budget'?tieAnswers:[];
     if(restoreRefresh){
      const backup=prior.beforeRepair;
      if(!backup)return notice('No saved pre-repair answers.');
      if(backup.key!==key)return notice('Return to the original chart indicators before restoring answers.');
      voiceSetup.durationRequest=backup.request;
      delete voiceSetup.durationPlan;
      return notice('Earlier decisions restored. Refresh before previewing. No approval restored.');
     }
     if(refreshRepair){
      const menu=prior.refreshRepair;
      if(!menu||menu.key!==key)return notice('Chart evidence changed or no recent conflict. Refresh the budget first.');
      const selected=menu.options[Number(refreshRepair[2])-1];
      if(!selected)return notice('Choose a repair from 1 to '+menu.options.length+'.');
      if(refreshRepair[1]==='read')return notice('Revisit '+selected.drop.map(r=>(r.want?'include ':'exclude ')+r.target.slice(4)).join(', ')+
       '. Retain '+(tieAnswers.length-selected.drop.length)+' answers. Possible addition sets, '+selected.count+'.');
      replay=tieAnswers.filter(r=>!selected.drop.includes(r));
     }
     if(omitAnswer){
      replay=tieAnswers.filter(r=>r.target!=='add '+omitAnswer[1]);
      if(replay.length===tieAnswers.length)return notice('No earlier answer for that period. Request unchanged.');
     }
     if(chosenTie){
      pins.push(...chosenTie);
      history.push({cap,limit,pins:prior.pins,objective:prior.objective,replay:tieAnswers});if(history.length>8)history.shift();
     }
     if(selectRepair){
      const selected=prior.repairs[Number(selectRepair[2])-1];
      pins=pins.filter(name=>!selected.release.includes(name));
      history.push({cap,limit,pins:prior.pins,objective:prior.objective,replay:tieAnswers});if(history.length>8)history.shift();
     }
     if(adjustBudget){
      if(q==='review budget constraints')return notice('Addition cap '+cap+'. Maximum '+limit+' minutes. Priority, '+objective+'. Protected, '+(pins.join(', ')||'none')+'.');
      if(q==='undo budget change'){
       if(!history.length)return notice('No earlier budget settings.');
       ({cap,limit,pins,objective,replay=[]}=history.pop());
      }else{
       if(adjustBudget[1])cap=Number(adjustBudget[1]);
       if(adjustBudget[2])limit=Number(adjustBudget[2]);
       if(adjustBudget[3]&&!pins.includes(adjustBudget[3]))pins.push(adjustBudget[3]);
       if(adjustBudget[4])pins=pins.filter(x=>x!==adjustBudget[4]);
       if(adjustBudget[5])objective=adjustBudget[5];
       if(objective===prior.objective&&cap===prior.cap&&limit===prior.limit&&pins.length===prior.pins.length)return notice('Budget constraints unchanged.');
       history.push({cap:prior.cap,limit:prior.limit,pins:prior.pins,objective:prior.objective,replay:tieAnswers});if(history.length>8)history.shift();
      }
     }
     const fixed=pins.map(name=>rows.find(x=>x.step==='add '+name));
     if(fixed.some(x=>!x?.target))return notice('Choose a saved study that converts exactly.');
     const previous=voiceSetup.durationPlan;
     delete voiceSetup.durationPlan;
     voiceSetup.durationRequest={goal,key,draftKey,visible:visible.slice(),cap,limit,pins,history,objective};
     const forced=fixed.filter(x=>!visible.includes(x.target));
     const free=rows.filter(x=>!forced.includes(x));
     const frontier=durationFrontier(free,visible,unit);
     const points=frontier.points.map(x=>({...x,missing:x.missing+forced.length}));
     if(!points.length){
      if(replay.length){voiceSetup.durationRequest=prior;if(previous)voiceSetup.durationPlan=previous;}
      return notice('Cannot cover '+frontier.blocked.join(', ')+'. Change intervals first.');
     }
     const within=points.filter(x=>x.limit<=limit).at(-1);
     if(fit?.fewest&&within){cap=within.missing;voiceSetup.durationRequest.cap=cap;}
     const feasible=points.filter(x=>x.missing<=cap&&x.limit<=limit);
     const usage=p=>Math.max(p.missing*(limit||1),p.limit*(cap||1));
     const balanced=feasible.reduce((a,b)=>!a||usage(b)<usage(a)?b:a,null);
     const best=objective==='fewest additions'&&feasible.length?feasible.at(-1):
      objective==='balanced limits'&&balanced?balanced:points.find(x=>x.missing<=cap);
     if((!best||best.limit>limit)&&replay.length){
      voiceSetup.durationRequest=prior;if(previous)voiceSetup.durationPlan=previous;
      return notice('Limits conflict after recalculation. Earlier answers retained. Check the chart or start a fresh calculation.');
     }
     if(!best||best.limit>limit)return notice('Limits conflict. '+(best?'At this addition cap allow at least '+best.limit+' minutes. ':'Minimum additions, '+points.at(-1).missing+'. ')+
      (within?'At this tolerance allow '+within.missing+' additions.':'No addition count fits this tolerance.'));
     const match=matchDurations(free,visible,unit,best.limit);
     const ties=match.open.filter((x,i)=>match.options[i].has(null)&&match.options[i].size>1);
     const sets=match.gapSets.map(set=>set.concat(forced));
     const filters=[];
     let survivors=sets.map((_,i)=>i),resolved=0;
     const applied=[],settled=[];
     for(const rule of replay){
      const next=survivors.filter(i=>sets[i].some(r=>r.target===rule.target)===rule.want);
      if(!next.length){
       if(rule.want&&visible.includes(rule.target)){settled.push(rule);resolved++;continue;}
       voiceSetup.durationRequest=prior;
       if(previous)voiceSetup.durationPlan=previous;
       const losses=sets.map(set=>replay.filter(r=>!((r.want&&visible.includes(r.target))||set.some(x=>x.target===r.target)===r.want)));
       const least=Math.min(...losses.map(x=>x.length));
       const closest=losses.filter(x=>x.length===least);
       const necessary=replay.filter(r=>closest.every(group=>group.includes(r)));
       let suffix='';
       if(q==='refresh duration budget'){
        const unique=new Map();
        for(const drop of closest){
         const id=JSON.stringify(drop);
         if(!unique.has(id))unique.set(id,{drop,count:0});
         unique.get(id).count++;
        }
        prior.refreshRepair={key,options:[...unique.values()]};
        suffix=' Refresh repair options, '+unique.size+'.';
       }
       return notice('Earlier answer conflicts with the revised options, '+(rule.want?'include ':'exclude ')+rule.target.slice(4)+
        '. Minimum answers to revisit, '+least+'. Unavoidable, '+list(necessary.map(r=>r.target))+'. Earlier request retained.'+suffix);
      }
      if(next.length===survivors.length){settled.push(rule);resolved++;continue;}
      applied.push(rule);filters.push({ids:next,rules:applied.slice()});survivors=next;
     }
     if(refreshRepair){
      const {beforeRepair,refreshRepair:oldMenu,...request}=prior;
      voiceSetup.durationRequest.beforeRepair={key:prior.key,request};
     }
     voiceSetup.durationRequest.settled=settled;
     const recovered=replay.length?'Answers restored, '+applied.length+'. Already settled, '+resolved+'. ':'';
     if(ties.length){
      voiceSetup.durationRequest.ties={sets,limit:best.limit,cost:match.cost,filters};
      if(replay.length)return notice(recovered+'Remaining options, '+survivors.map(i=>i+1).join(', ')+'. No plan staged.');
      return notice('Tied choices. '+sets.length+' addition sets. Specify which goal to keep exact, '+ties.map(x=>x.step.slice(4)).join(' or ')+'. No plan staged.');
     }
     const gaps=match.open.filter((r,i)=>match.options[i].has(null));
     gaps.push(...forced);
     if(gaps.some(r=>!r.target)||gaps.length>cap)return notice('Cannot satisfy both limits.');
     const more=points.find(x=>x.missing<=cap+1);
     const less=points.find(x=>x.missing<best.missing);
     const reason=(best!==feasible[0]?'Within the existing cap, prioritizing accuracy saves '+(best.limit-feasible[0].limit)+' minutes. ':more.limit<best.limit?'One more slot saves '+(best.limit-more.limit)+' minutes. ':'Another slot cannot improve this limit. ')+
      (less?'Fewer additions require '+less.limit+' minutes.':'No smaller addition count is feasible.');
     const report=recovered+'Maximum deviation '+best.limit+' minutes. Total '+match.cost+' minutes. Add '+(gaps.map(x=>x.target.slice(4)).join(', ')||'nothing')+'.';
     const details=rows.map(r=>{
      if(gaps.includes(r))return r.step.slice(4)+' needs new '+r.target.slice(4);
      const i=match.open.indexOf(r);
      if(i<0)return r.step.slice(4)+' exact via '+r.target.slice(4);
      return r.step.slice(4)+' can use '+[...match.options[i]].sort().map(x=>{
       const delta=Number(x.split(' ')[2])*unit-r.span;
       return x.slice(4)+' at '+Math.abs(delta)+' minutes '+(delta<0?'shorter':'longer');
      }).join(' or ');
     }).join('. ')+'.';
     const summary=(label,p)=>label+', '+p.missing+(p.missing===1?' slot at ':' slots at ')+p.limit+' minutes';
     const comparison=summary('Lowest deviation',feasible[0])+'. '+summary('Fewest additions',feasible.at(-1))+'. '+summary('Balanced',balanced)+'.';
     voiceSetup.durationPlan={goal,key,gaps,reason,report,details,comparison};
     if(refreshBudget&&previous){
      const before=previous.gaps.map(x=>x.target),after=gaps.map(x=>x.target);
      return notice('Newly proposed, '+list(diff(after,before))+'. No longer proposed, '+list(diff(before,after))+'. '+report);
     }
     return notice(report);
    }
    const saved=voiceSetup.durationPlan;
    if(!saved||saved.goal!==goal||saved.key!==key)return notice('Recalculate the duration budget for the current chart and draft.');
    if(q==='compare budget priorities')return notice(saved.comparison);
    if(q==='inspect budget matches')return notice(saved.details);
    if(q==='check budget resilience'){
     const {pins,cap,limit}=prior;
     const critical=[],extra=[];
     for(const step of visible){
      const left=visible.filter(x=>x!==step);
      const forced=rows.filter(x=>pins.includes(x.step.slice(4))&&!left.includes(x.target));
      const {points}=durationFrontier(rows.filter(x=>!forced.includes(x)),left,unit);
      const feasible=points.filter(x=>x.limit<=limit&&x.missing+forced.length<=cap);
      if(!feasible.length)critical.push(step);
      else if(feasible.at(-1).missing+forced.length>saved.gaps.length)extra.push(step);
     }
     return notice('Losing any one of these breaks the limits, '+list(critical)+'. Needs extra additions within limits, '+list(extra)+'. No chart changes.');
    }
    if(q==='explain duration budget')return notice(saved.reason);
    if(q==='review duration budget')return notice(saved.report);
    if(!saved.gaps.length)return notice('No additional indicators needed.');
    limitedGaps=saved.gaps;
   }
   if(tolerance){
    const pinned=tolerance[3]&&rows.find(r=>r.step==='add '+tolerance[3]);
    if(tolerance[3]&&!pinned)return notice('Choose a study from the original saved goal. No preview submitted.');
    if(pinned&&!pinned.target)return notice('That required period cannot convert exactly. Choose a compatible interval.');
    const force=pinned&&!visible.includes(pinned.target);
    const match=matchDurations(force?rows.filter(r=>r!==pinned):rows,visible,unit,Number(tolerance[2]));
    if(force){match.open.push(pinned);match.options.push(new Set([null]));match.missing++;}
    if(tolerance[1]==='match'){
     const details=match.open.map((r,i)=>r.step.slice(4)+' on '+goal.frame+' maps to '+
      [...match.options[i]].sort().map(x=>x?x.slice(4):'uncovered').join(' or '));
     return notice((rows.length-match.open.length)+' exact. '+match.missing+' uncovered. Total deviation '+match.cost+' minutes. '+match.assignments+' optimal '+(match.assignments===1?'assignment. ':'assignments. ')+details.join('. '));
    }
    if(match.options.some(set=>set.size>1&&set.has(null)))return notice('Tied assignments leave different goals uncovered. Narrow the tolerance or preview the exact goal.');
    limitedGaps=match.open.filter((r,i)=>match.options[i].has(null));
    if(!limitedGaps.length)return notice('All durations covered within tolerance. No preview needed.');
   }
   const blocked=(limitedGaps||rows).filter(x=>!x.target);
   if(blocked.length){
    const options=Object.keys(units).filter(tf=>rows.every(x=>x.span%units[tf]===0&&x.span/units[tf]<=999));
    return notice(blocked.map(x=>x.step.slice(4)+(x.bars>999?' exceeds 999 bars':' needs fractional bars')).join('. ')+
     '. Compatible intervals, '+options.join(', ')+'. No edits made.');
   }
   const required=rows.map(x=>x.target),gaps=limitedGaps?limitedGaps.map(x=>x.target):required.filter(x=>!visible.includes(x));
   if(q==='audit duration goal')return notice('Nominal durations from '+goal.frame+' to '+frame+'. '+rows.map(x=>
    x.step.slice(4)+' needs '+x.bars+' bars, '+(visible.includes(x.target)?'visible':parts.includes(x.target)?'queued':'missing')).join('. ')+'.');
   if(q==='inspect duration goal'){
    const differences=[];
    for(const row of rows){
     if(!gaps.includes(row.target))continue;
     const candidates=visible.filter(x=>x.startsWith('add '+row.type+' ')).map(x=>({x,delta:Number(x.split(' ')[2])*units[frame]-row.span}));
     if(!candidates.length){differences.push(row.target.slice(4)+' has no visible match in its family');continue;}
     const distance=Math.min(...candidates.map(c=>Math.abs(c.delta)));
     differences.push(row.target.slice(4)+' nearest '+candidates.filter(c=>Math.abs(c.delta)===distance)
      .map(c=>c.x.slice(4)+' is '+distance+' minutes '+(c.delta<0?'shorter':'longer')).join(' or '));
    }
    return notice(differences.join('. ')||'All target durations are visible.');
   }
   if(voiceSetup.panels?.length||voiceSetup.staged)return notice('Use a single unstaged chart for duration changes.');
   if(q==='reconcile duration goal'){
    const next=parts.filter(x=>!required.includes(x)||!visible.includes(x)).concat(gaps.filter(x=>!parts.includes(x)));
    return change(next,'Updated missing durations in the draft. Other additions retained.');
   }
   if(H.busy()||!gaps.length||parts.some(x=>!(limitedGaps?gaps:required).includes(x)))return notice('Check page readiness, missing durations and unrelated additions first. No preview submitted.');
   const signature=visible.slice().sort().join('|');
   return {...checkedPreview(gaps),guard:()=>{
    const latest=currentChart();
    return studyGoal===goal&&latest?.base===base&&latest.studies?.slice().sort().join('|')===signature;
   }};
  }
  if(q==='capture voice study goal'){
   if(studyGoal)return notice('A goal exists. Clear it before capturing another.');
   const active=currentChart();
   if(active?.base!==base||!active.studies?.length||active.studies.length>7)return notice('Use a matching chart with one to seven verified indicators.');
   studyGoal={frame:base.split(' ')[2],steps:active.studies.slice()};
   return notice('Visible periods saved as the goal for this page.');
  }
  if(['project voice study goal','reconcile voice study goal','preview voice study goal gaps','inspect voice study goal conflicts','trim voice study goal extras'].includes(q)){
   if(!studyGoal||studyGoal.frame!==base.split(' ')[2])return notice('Use a saved goal matching the draft interval first.');
   const required=studyGoal.steps;
   if(q==='trim voice study goal extras'){
    const kept=parts.filter(x=>!x.startsWith('add ')||required.includes(x));
    if(!kept.some(x=>required.includes(x)))return notice('No matching draft studies. Draft retained.');
    return change(kept,'Removed only draft studies outside the goal. Chart unchanged.');
   }
   const active=currentChart();
   if(active?.base!==base||!active.studies)return notice('Verify the full study list on the matching chart first.');
   const visible=active.studies;
   const gaps=required.filter(x=>!visible.includes(x));
   const missing=gaps.filter(x=>!parts.includes(x));
   const list=items=>items.map(x=>x.slice(4)).join(', ')||'none';
   if(q==='project voice study goal')return notice('Visible '+list(required.filter(x=>visible.includes(x)))+'. Queued '+list(gaps.filter(x=>parts.includes(x)))+'. Still missing '+list(missing)+'.');
   if(q==='inspect voice study goal conflicts'){
    const alternatives=[...new Set([...visible,...parts])].filter(x=>x.startsWith('add ')&&!required.includes(x)&&required.some(y=>y.split(' ')[1]===x.split(' ')[1]));
    return notice('Other periods in goal families, '+list(alternatives)+'.');
   }
   if(q==='reconcile voice study goal'){
    const next=parts.filter(x=>!required.includes(x)||!visible.includes(x)).concat(missing);
    return change(next,'Removed visible goal duplicates and filled missing periods. Other draft additions retained.');
   }
   if(H.busy()||!gaps.length)return notice('Page busy or no goal gaps. No preview submitted.');
   if(parts.some(x=>!required.includes(x)))return notice('Unrelated additions in the draft. Review them before a goal-only preview.');
   const expectedGoal=studyGoal;
   return {...checkedPreview(gaps),guard:()=>{
    if(studyGoal!==expectedGoal)return false;
    const latest=currentChart();
    return latest?.base===base&&latest.studies&&required.every(x=>visible.includes(x)===latest.studies.includes(x));
   }};
  }
  if(q==='save voice study goal'||q==='replace voice study goal'){
   const steps=parts.filter(x=>x.startsWith('add '));
   if(!steps.length)return notice('Add at least one indicator first.');
   if(studyGoal&&q.startsWith('save'))return notice('A goal exists. Use replace instead of save to overwrite it.');
   studyGoal={frame:base.split(' ')[2],steps};
   return notice('Saved indicator periods and interval for this page only. Marks and markets excluded.');
  }
  if(['check voice study goal','fill voice study goal','scale voice study goal','audit voice study goal','preview voice setup if goal met'].includes(q)){
   if(!studyGoal)return notice('Save a voice study goal first.');
   const interval=base.split(' ')[2],scale=q==='scale voice study goal';
   if(!scale&&interval!==studyGoal.frame)return notice('Study goal uses '+studyGoal.frame+'. Match that interval first.');
   const expected=studyGoal.steps.map(x=>{
    const [,type,n]=x.split(' ');
    return draftStep('add '+type+' '+(Number(n)*units[studyGoal.frame]/units[interval]));
   });
   if(expected.includes(null))return notice('Cannot match every goal period exactly. Draft unchanged.');
   const audit=q==='audit voice study goal',active=audit?currentChart():null;
   if(audit&&(active?.base!==base||!active.studies))return notice('Verify the full study list on the matching chart first.');
   const existing=audit?active.studies:parts;
   const missing=expected.filter(x=>!existing.includes(x));
   if(scale||q==='fill voice study goal')return change(parts.concat(missing),'Missing goal studies added to the draft. Saved goal unchanged.');
   const scope=audit?'Visible chart':'Draft';
   if(missing.length)return notice(scope+' missing '+missing.map(x=>x.slice(4)).join(', ')+'.');
   if(q==='preview voice setup if goal met'){
    const expectedGoal=studyGoal;
    return H.busy()?notice('Page busy. Draft retained.'):{...checkedPreview(),guard:()=>studyGoal===expectedGoal};
   }
   return notice(scope+' meets the study goal.');
  }
  if(['pin visible voice studies','review visible voice studies','scale visible voice studies','check voice overlaps','preview voice setup if studies unchanged','preview voice setup skipping visible studies','check voice target','compare voice studies','copy visible voice studies','skip visible voice studies','preview voice setup if active'].includes(q)){
   const active=currentChart();
   if(!active)return notice('The active chart is not verified. Draft unchanged.');
   const matches=active.base===base;
   if(q==='check voice target')return notice(matches?'Draft matches the active chart.':'Active chart '+active.base.slice(5)+'. Draft target '+base.slice(5)+'.');
   if(q==='preview voice setup if active'){
    if(!matches||!parts.length||H.busy())return notice('A ready matching chart and at least one addition are required. No preview submitted.');
    return {...checkedPreview(),guard:()=>currentChart()?.base===base};
   }
   if(!active.studies)return notice('I cannot verify the full list of indicator periods. Draft unchanged.');
   if(q==='scale visible voice studies'){
    const from=units[active.base.split(' ')[2]],to=units[base.split(' ')[2]];
    const scaled=active.studies.map(x=>{
     const [,type,n]=x.split(' ');
     return draftStep('add '+type+' '+(Number(n)*from/to));
    });
    if(scaled.includes(null))return notice('Cannot preserve every duration exactly. Draft unchanged.');
    return change(parts.concat(scaled.filter(x=>!parts.includes(x))),'Copied studies with matching nominal durations.');
   }
   if(q==='copy visible voice studies'){
    const extra=active.studies.filter(x=>!parts.includes(x));
    return change(parts.concat(extra),'Copied '+extra.length+' studies with the same bar counts.');
   }
   if(!matches)return notice('Match the active chart before checking for duplicates.');
   const shared=parts.filter(x=>active.studies.includes(x));
   const signature=list=>list.slice().sort().join('|');
   if(q==='pin visible voice studies'){
    voiceSetup.visible={base,studies:active.studies.slice()};
    return notice('Pinned visible study periods for this draft.');
   }
   const saved=voiceSetup.visible;
   if(q==='review visible voice studies'){
    if(saved?.base!==base)return notice('Pin the visible studies on this target first.');
    const describe=list=>list.map(x=>x.slice(4)).join(', ')||'none';
    return notice('Appeared, '+describe(active.studies.filter(x=>!saved.studies.includes(x)))+
     '. Disappeared, '+describe(saved.studies.filter(x=>!active.studies.includes(x)))+'.');
   }
   if(q==='check voice overlaps'){
    const overlaps=parts.filter(x=>x.startsWith('add ')&&!shared.includes(x)).map(x=>{
     const [,type,n]=x.split(' ');
     const others=active.studies.filter(y=>y.startsWith('add '+type+' ')).map(y=>y.split(' ')[2]);
     return others.length?type+' '+n+', visible periods '+others.join(', '):null;
    }).filter(Boolean);
    return notice(overlaps.length?overlaps.join('. ')+'.':'No new periods overlap visible study families.');
   }
   if(q==='preview voice setup if studies unchanged'||q==='preview voice setup skipping visible studies'){
    const skip=q.endsWith('skipping visible studies');
    if(!skip&&(saved?.base!==base||signature(saved.studies)!==signature(active.studies)))return notice('Missing or changed pinned studies. Draft retained.');
    const next=skip?parts.filter(x=>!shared.includes(x)):parts;
    if(!next.length||H.busy())return notice('No remaining additions or page busy. Draft retained.');
    return {...checkedPreview(next),guard:()=>{
     const latest=currentChart();
     return latest?.base===base&&latest.studies&&signature(latest.studies)===signature(active.studies);
    }};
   }
   if(q==='compare voice studies'){
    const fresh=parts.filter(x=>x.startsWith('add ')&&!shared.includes(x));
    const labels=list=>list.map(x=>x.slice(4)).join(', ')||'none';
    return notice('Already visible, '+labels(shared)+'. New studies, '+labels(fresh)+'.');
   }
   return change(parts.filter(x=>!shared.includes(x)),'Skipped '+shared.length+' visible studies.');
  }
  if(q==='save voice draft baseline'||q==='replace voice draft baseline'){
   if(!parts.length)return notice('Add a chart step first.');
   if(voiceSetup.baseline&&q.startsWith('save'))return notice('A baseline already exists. Use replace to overwrite it.');
   voiceSetup.baseline=snapshot();return notice('Baseline saved until this draft ends.');
  }
  if(q==='clear voice draft baseline'){
   delete voiceSetup.baseline;return notice('Baseline cleared. Current steps retained.');
  }
  if(['compare voice draft','restore voice draft baseline','merge voice draft studies','merge voice draft levels','keep new voice additions','preview voice setup if target unchanged'].includes(q)){
   const ref=voiceSetup.baseline;
   if(!ref)return notice('Save a baseline first.');
   const added=parts.filter(x=>!ref.parts.includes(x)),removed=ref.parts.filter(x=>!parts.includes(x));
   if(q==='compare voice draft'){
    const lines=[];
    if(base!==ref.base)lines.push('Target changed from '+ref.base.slice(5)+' to '+base.slice(5));
    const describe=steps=>steps.map(x=>x.replace(/^add /,'').replace(/^mark /,'')).join(', ');
    if(added.length)lines.push('Added '+describe(added));
    if(removed.length)lines.push('Removed '+describe(removed));
    const common=parts.filter(x=>ref.parts.includes(x));
    if(common.join('|')!==ref.parts.filter(x=>parts.includes(x)).join('|'))lines.push('Shared additions reordered');
    return notice(lines.length?lines.join('. ')+'.':'Draft matches the baseline.');
   }
   if(q==='restore voice draft baseline')return change(ref.parts.slice(),'Baseline restored.',ref.base);
   if(q==='preview voice setup if target unchanged'){
    if(base!==ref.base)return notice('The market or interval changed. No preview submitted.');
    if(!parts.length||H.busy())return notice('Add a step and wait for the page to be ready.');
    return checkedPreview();
   }
   if(q==='keep new voice additions'){
    if(base!==ref.base||!added.length)return notice('Use the same target with at least one new addition.');
    return change(added,'Only new additions retained.');
   }
   const studies=q.endsWith('studies');
   if(studies?base.split(' ')[2]!==ref.base.split(' ')[2]:base.split(' ')[1]!==ref.base.split(' ')[1])
    return notice(studies?'Match the baseline interval before merging studies.':'Match the baseline market before merging prices.');
   const missing=removed.filter(x=>x.startsWith(studies?'add ':'mark level '));
   return change(parts.concat(missing),'Missing baseline additions restored.');
  }
  if(q==='review voice edits'){
   if(!past.length&&!future.length)return notice('No draft edit history.');
   const describe=entry=>entry.base.slice(5)+', '+(entry.parts.join(', ')||'no additions');
   return notice('Undo available '+past.length+'. Redo available '+future.length+'.'+
    (past.length?' Undo would restore '+describe(past[past.length-1])+'.':'')+
    (future.length?' Redo would restore '+describe(future[future.length-1])+'.':''));
  }
  const travel=/^(undo|redo) voice edits ([2-9]|1[0-6])$/.exec(q);
  if(travel){
   const count=Number(travel[2]),[from,to]=travel[1]==='undo'?[past,future]:[future,past];
   if(from.length<count)return notice('Only '+from.length+' edits available. Draft unchanged.');
   for(let i=0;i<count;i++){
    to.push({base:voiceSetup.base,parts:voiceSetup.parts.slice()});
    Object.assign(voiceSetup,from.pop());
   }
   return notice('Moved '+count+' edits. Draft target '+voiceSetup.base.slice(5)+'.');
  }
  if(q==='undo voice edit'||q==='redo voice edit'){
   const undo=q.startsWith('undo'),[from,to]=undo?[past,future]:[future,past];
   if(!from.length)return notice('No edit available.');
   to.push(snapshot());Object.assign(voiceSetup,from.pop());return notice(undo?'Previous draft restored.':'Edit reapplied.');
  }
  const verify=/^(?:read voice price digits at step ([1-7])|verify voice price at step ([1-7]) is (.+))$/.exec(q);
  if(verify){
   const step=parts[Number(verify[1]||verify[2])-1];
   if(!step?.startsWith('mark level '))return notice('Choose a fixed price step.');
   if(verify[1])return notice('Price digits, '+step.slice(11).split('').map(c=>c==='.'?'point':numerals[Number(c)]).join(' ')+'.');
   const expected=draftStep('mark level '+verify[3]);
   if(!expected)return notice('Repeat the exact price. No match confirmed.');
   return notice(expected===step?'Price matches exactly.':'Price mismatch. Draft unchanged.');
  }
  const batch=/^(?:append voice steps (.+)|insert voice steps before ([1-7]) (.+))$/.exec(q);
  if(batch){
   const group=additions(batch[1]||batch[3]),at=batch[2]?Number(batch[2])-1:parts.length;
   if(!group||(batch[2]&&!parts[at]))return notice('Check the additions and position. Draft unchanged.');
   return change([...parts.slice(0,at),...group,...parts.slice(at)],'Queued '+group.length+' additions in order.');
  }
  const block=/^(read|move|replace|remove) voice steps ([1-7]) through ([1-7])(?: (?:with (.+)|to position ([1-7])))?$/.exec(q);
  if(block){
   const [,op,start,end,body,destination]=block,first=Number(start)-1,limit=Number(end);
   const invalid=()=>notice('Check the range and destination. Draft unchanged.');
   if(first>=limit||limit>parts.length)return invalid();
   const next=parts.slice(),group=next.splice(first,limit-first);
   if(op==='read'&&!body&&!destination)return notice(group.map((x,i)=>'Step '+(first+i+1)+', '+x).join('. ')+'.');
   if(op==='remove'&&!body&&!destination)return change(next,'Selected additions removed.');
   if(op==='replace'&&body){
    const replacement=additions(body);
    if(!replacement)return invalid();
    next.splice(first,0,...replacement);return change(next,'Selected additions replaced.');
   }
   if(op==='move'&&destination&&Number(destination)<=next.length+1){
    next.splice(Number(destination)-1,0,...group);return change(next,'Selected additions moved together.');
   }
   return invalid();
  }
  const indexed=/^(read|remove|replace|move) voice step ([1-7]|one|two|three|four|five|six|seven)(?: (?:with (.+)|to (?:position )?([1-7]|one|two|three|four|five|six|seven)))?$/.exec(q);
  if(indexed){
   const index=value=>Number(value)-1>=0?Number(value)-1:'one two three four five six seven'.split(' ').indexOf(value);
   const [,verb,id,body,dest]=indexed,i=index(id),j=index(dest);
   if(!parts[i])return notice('That addition is not in the draft.');
   const next=parts.slice();
   if(verb==='read'&&!body&&!dest)return notice('Addition '+(i+1)+'. '+parts[i]+'.');
   if(verb==='remove'&&!body&&!dest){next.splice(i,1);return change(next,'Addition removed.');}
   if(verb==='replace'&&body&&draftStep(body)){next[i]=draftStep(body);return change(next,'Addition replaced.');}
   if(verb==='move'&&parts[j]){next.splice(j,0,next.splice(i,1)[0]);return change(next,'Addition moved.');}
   return notice('Check the requested change and position.');
  }
  const adjust=/^(?:shift voice levels (up|down) by ([\d.]+)|mirror voice levels around ([\d.]+)|trim voice levels to ([\d.]+) through ([\d.]+)|center voice levels on ([\d.]+)|(inspect|bisect) voice levels)$/.exec(q);
  if(adjust){
   const invalid=()=>notice('Check exact positive prices, spacing and draft capacity. Levels unchanged.');
   const exact=x=>{
    const [whole,frac='']=x.split('.');
    return BigInt(whole+frac.padEnd(8,'0'));
   };
   const decimal=n=>{
    const digits=n.toString().padStart(9,'0');
    return (digits.slice(0,-8)+'.'+digits.slice(-8)).replace(/0+$/,'').replace(/\.$/,'');
   };
   const level=x=>x.startsWith('mark level ');
   const sorted=parts.filter(level).map(x=>exact(x.slice(11))).sort((a,b)=>a<b?-1:a>b?1:0);
   if(!sorted.length)return notice('Add fixed prices first.');
   if(adjust.slice(2,7).some(x=>x&&!draftStep('mark level '+x)))return invalid();
   const low=sorted[0],high=sorted[sorted.length-1];
   if(adjust[4]){
    const a=exact(adjust[4]),b=exact(adjust[5]);
    if(a>b||!sorted.some(n=>n>=a&&n<=b))return invalid();
    return change(parts.filter(x=>!level(x)||(exact(x.slice(11))>=a&&exact(x.slice(11))<=b)),'Kept prices inside the range, including endpoints.');
   }
   if(adjust[7]){
    if(sorted.length<2)return notice('Add at least two prices first.');
    const gaps=sorted.slice(1).map((x,i)=>x-sorted[i]);
    if(adjust[7]==='inspect'){
     const largest=gaps.reduce((a,b)=>a>b?a:b),i=gaps.indexOf(largest);
     return notice('Span '+decimal(high-low)+'. '+(gaps.every(g=>g===largest)?'Equal spacing '+decimal(largest):'Largest gap '+decimal(largest)+' between '+decimal(sorted[i])+' and '+decimal(sorted[i+1]))+'.');
    }
    if(gaps.some(g=>g%2n))return invalid();
    const extra=gaps.map((g,i)=>draftStep('mark level '+decimal(sorted[i]+g/2n)));
    if(extra.includes(null))return invalid();
    return change(parts.concat(extra),'Added exact midpoints between adjacent prices.');
   }
   if(adjust[6]&&(low+high)%2n)return invalid();
   const offset=adjust[6]?exact(adjust[6])-(low+high)/2n:adjust[2]?exact(adjust[2])*(adjust[1]==='down'?-1n:1n):0n;
   const next=parts.map(x=>{
    if(!level(x))return x;
    const n=exact(x.slice(11)),m=adjust[3]?2n*exact(adjust[3])-n:n+offset;
    return m>0n?draftStep('mark level '+decimal(m)):null;
   });
   if(next.includes(null))return invalid();
   return change(next,'Fixed prices updated. Review the draft before applying.');
  }
  const clear=/^clear voice draft (levels|studies|reference marks)$/.exec(q);
  if(clear){
   const prefix={'levels':'mark level ','studies':'add ','reference marks':'mark previous '}[clear[1]];
   return change(parts.filter(x=>!x.startsWith(prefix)),'Selected additions cleared.');
  }
  const [,market,frame]=base.split(' ');
  const panelTarget=label=>label==='active chart'?currentChart()?.base:label==='baseline'?voiceSetup.baseline?.base:
   /^(gold|silver|oil|eurusd|gbpusd) (1m|5m|15m|30m|1h|4h)$/.test(label)?'show '+label:null;
  const panels=voiceSetup.panels||[];
  const savePanels=copy=>{
   if(copy.length>3||new Set([base,...copy]).size!==copy.length+1)return coachingNote('panels','Use up to four distinct targets. Panel list unchanged.');
   if(copy.join('|')===panels.join('|'))return notice('Panel list unchanged.');
   const history=voiceSetup.panelPast||(voiceSetup.panelPast=[]);
   history.push(panels);if(history.length>16)history.shift();
   voiceSetup.panelFuture=[];voiceSetup.panels=copy;
   return notice('Comparison updated. '+(copy.length+1)+' panels including the draft.');
  };
  const stageLayout=(next,useGoal,focus)=>{
   savePanels(next.slice(1));
   voiceSetup.staged={targets:next.slice(),parts:parts.slice(),goal:useGoal?JSON.stringify(studyGoal):null,focus};
   return notice('Comparison updated. Matching spans enabled for this solution. Preview separately.');
  };
  const staged=voiceSetup.staged;
  const staleReason=()=>{
   if(!staged)return 'No staged solution.';
   if(staged.targets.join('|')!==[base,...panels].join('|'))return 'Chart targets changed.';
   if(staged.parts.join('|')!==parts.join('|'))return 'Study additions changed.';
   if(staged.goal&&staged.goal!==JSON.stringify(studyGoal))return 'Saved goal changed.';
   if(staged.focus&&currentChart()?.base!==staged.focus)return 'Locked chart lost focus.';
   return '';
  };
  if(q==='release staged solution'){
   delete voiceSetup.staged;
   return notice('Solution constraints released. Draft panels and additions retained.');
  }
  if(q==='check staged solution'){
   const reason=staleReason();
   return notice(reason||'Ready to preview matching spans on '+staged.targets.length+' panels.'+(staged.goal?' Goal verified.':'')+(staged.focus?' Focus verified.':''));
  }
  const goalPeriods=()=>{
   if(!studyGoal)return {steps:[],issues:[]};
   const steps=[],issues=[];
   for(const step of studyGoal.steps){
    const [,type,value]=step.split(' '),bars=Number(value)*units[studyGoal.frame]/units[frame];
    if(bars>999||!Number.isInteger(bars))issues.push(type+' '+value+(bars>999?' exceeds 999 bars':' needs fractional bars'));
    else steps.push('add '+type+' '+bars);
   }
   return {steps,issues};
  };
  if(q==='explain voice goal conversion'){
   if(!studyGoal)return notice('Save a study goal first.');
   const goal=goalPeriods();
   const valid=goal.steps.map(x=>x.slice(4)+(parts.includes(x)?' present':' missing'));
   const suitable=Object.keys(units).filter(tf=>studyGoal.steps.every(x=>{
    const k=Number(x.split(' ')[2])*units[studyGoal.frame]/units[tf];
    return Number.isInteger(k)&&k<=999;
   }));
   return notice('From '+studyGoal.frame+' to '+frame+'. '+[...valid,...goal.issues].join('. ')+'. Exact intervals, '+suitable.join(', ')+'.');
  }
  const retry=/^retry comparison constraints (at minimum|without focus lock|without goal protection|without both locks)$/.exec(q);
  const restoreConstraints=q==='restore comparison constraints';
  const recovery=voiceSetup.diagnosis;
  if(retry||restoreConstraints||q==='review comparison constraints'){
   if(!recovery)return notice('No failed comparison to revisit.');
   const current=JSON.stringify([[base,...panels],parts,studyGoal,recovery.lock?currentChart()?.base:null]);
   if(current!==recovery.key||staged)return notice('Context changed. Recalculate before retrying.');
   if(restoreConstraints){
    delete voiceSetup.tradeoffs;
    return notice('Original limits restored. Temporary options cleared. '+recovery.message);
   }
   if(!retry)return notice('Original limit, '+recovery.limit+' bars.'+(recovery.lock?' Focus locked.':'')+
    (recovery.protect?' Goal protected.':'')+' '+recovery.message);
   const allowed={'at minimum':recovery.minimum,'without focus lock':recovery.unlock,'without goal protection':recovery.unprotect,'without both locks':recovery.both};
   if(!allowed[retry[1]])return notice('That change was not verified to resolve the conflict. Original limits retained.');
   const nextLimit=retry[1]==='at minimum'?recovery.minimum:recovery.limit;
   const nextProtect=recovery.protect&&!['without goal protection','without both locks'].includes(retry[1]);
   const nextFocus=recovery.lock&&!['without focus lock','without both locks'].includes(retry[1]);
   const response=compose('balance voice tradeoffs within '+nextLimit+' bars'+(nextProtect?' protecting goal':'')+(nextFocus?' keeping active chart':''));
   if(!voiceSetup)return response;
   voiceSetup.diagnosis=recovery;
   if(!voiceSetup.tradeoffs)return response;
   const changeNote='Temporary search, '+nextLimit+' bars.'+(recovery.lock&&!nextFocus?' Focus released.':'')+(recovery.protect&&!nextProtect?' Goal changes allowed.':'');
   voiceSetup.tradeoffs.changeNote=changeNote;
   return notice(changeNote+' '+response.message);
  }
  const balance=/^balance voice tradeoffs within ([1-9]\d{0,2}) bars?( protecting goal)?( keeping active chart)?$/.exec(q);
  const pick=/^(read|preview) voice tradeoff ([1-9]\d{0,2})$/.exec(q);
  const refine=/^(?:compare voice tradeoffs|limit voice tradeoffs to ([0-3]) panel changes? and ([0-9]{1,4}) total bars?|restore voice tradeoffs|explain voice tradeoffs? ([1-9]\d{0,2}) versus ([1-9]\d{0,2}))$/.exec(q);
  const learn=/^learn voice tradeoff ([1-9]\d{0,2}) over ([1-9]\d{0,2})$/.exec(q);
  const follow=/^(read recommended comparison|preview recommended comparison|why that comparison)$/.exec(q);
  const priority=/^prefer (fewer chart changes|smaller period changes|shorter periods|longer periods)$/.exec(q);
  const advise=q==='recommend voice tradeoff'||priority;
  if(balance||pick||refine||learn||advise||follow){
   if(balance){delete voiceSetup.tradeoffs;delete voiceSetup.diagnosis;}
   const saved=voiceSetup.tradeoffs,targets=[base,...panels];
   if(staged||!panels.length||new Set(targets).size!==targets.length||!parts.length||parts.some(x=>!x.startsWith('add ')))
    return notice('Use an unstaged comparison with distinct panels and only studies.');
   const protect=balance?!!balance[2]:saved?.protect,lock=balance?!!balance[3]:saved?.lock;
   const focus=lock?currentChart()?.base:null;
   if(lock&&(!focus||!targets.includes(focus)))return notice('Restore the active comparison chart first.');
   const key=JSON.stringify([targets,parts,studyGoal,focus]);
   if(!balance&&saved?.key!==key)return notice('Recalculate the tradeoffs for the current context.');
   const converted=goalPeriods();
   if((protect||advise)&&converted.issues.length)return notice('Goal cannot convert exactly. '+converted.issues.join('. ')+'. Check the main interval.');
   if(protect&&(!studyGoal||converted.steps.some(x=>!parts.includes(x))))
    return notice(studyGoal&&studyGoal.frame!==frame?'Scale the saved goal into this draft before protecting it.':'Fill the matching study goal before protecting it.');
   const n=x=>Number(x.split(' ')[2]);
   if(balance){
    const limit=Number(balance[1]),options=[],cache=new Map(),periods=parts.map(n);
    let zeroAt=Infinity;
    for(const plan of solveIntervals(targets,[],units,focus,true)){
     if(plan.changed>zeroAt)break;
     const frames=[...new Set(plan.next.map(x=>x.split(' ')[2]))].sort();
     const signature=frames.join('|');
     if(!cache.has(signature)){
      const allowed=[];
      for(let k=1;k<=999;k++){
       if(!periods.some(value=>Math.abs(value-k)<=limit))continue;
       if(frames.every(tf=>k*units[frame]%units[tf]===0&&k*units[frame]<=999*units[tf]))allowed.push(k);
      }
      const locks=protect?converted.steps:[];
      const a=fitPeriods(parts,allowed,limit,locks,false),b=a&&fitPeriods(parts,allowed,limit,locks,true);
      cache.set(signature,!a?[]:a.join('|')===b.join('|')?[a]:[a,b]);
     }
     for(const proposed of cache.get(signature)){
      const cost=proposed.reduce((v,x,i)=>v+Math.abs(n(x)-n(parts[i])),0);
      if(!cost)zeroAt=plan.changed;
      options.push({...plan,proposed,cost});
     }
    }
    if(!options.length){
     const diagnosis=diagnoseFit(targets,parts,units,focus,protect?converted.steps:[],limit);
     voiceSetup.diagnosis={...diagnosis,key,limit,protect,lock};
     return notice('No combination fits this limit and the selected constraints. '+diagnosis.message+' No edits made.');
    }
    options.sort((a,b)=>a.changed-b.changed||a.cost-b.cost||a.distance-b.distance);
    const frontier=[];
    for(const option of options){
     const prior=frontier[frontier.length-1];
     if(!prior||option.cost<prior.cost)frontier.push({...option,choices:[option]});
     else if(option.changed===prior.changed&&option.cost===prior.cost&&Math.abs(option.distance-prior.distance)<1e-9)prior.choices.push(option);
    }
    const best=frontier[0],choices=best.choices;
    voiceSetup.tradeoffs={key,choices,protect,lock,frontier};
    const hint=preference().lean==='periods'&&frontier.length>1?' Another layout preserves periods better. Compare the options.':'';
    return notice('Options found, '+choices.length+'. Panel intervals changed, '+best.changed+'. Total period adjustment, '+best.cost+' bars. Review a numbered tradeoff.'+hint);
   }
   if(learn||refine||pick||advise)delete saved.recommended;
   const voteKey=()=>preferences.map(x=>x.value).join('|');
   const currentFocus=()=>currentChart()?.base||null;
   const rec=saved.recommended;
   if(follow){
    if(!rec||rec.active!==currentFocus()||rec.votes!==voteKey()||saved.choices[rec.id-1]!==rec.x){
     delete saved.recommended;
     return notice('Request a fresh recommendation for the current context.');
    }
    if(q==='why that comparison')return notice(rec.explanation);
   }
   if(learn){
    const a=saved.choices[Number(learn[1])-1],b=saved.choices[Number(learn[2])-1];
    if(!a||!b||a===b||a.cost===b.cost||a.changed===b.changed)return notice('Choose two listed options with different costs and panel counts. No preference inferred.');
    const id=voiceSetup.preferenceId||(voiceSetup.preferenceId={});
    preferences=preferences.filter(x=>x.id!==id).slice(-5);
    const value=a.changed<b.changed?'charts':'periods';
    preferences.push({id,value});
    return notice('Recorded one choice for this draft on this page. Priority, '+value+'. No chart changes.');
   }
   if(advise){
    const active=currentFocus();
    const required=converted.steps;
    if(required.some(x=>!parts.includes(x)))return notice('The draft lacks required goal studies. Fill them and recalculate first.');
    const valid=saved.choices.map((x,i)=>({x,id:i+1})).filter(({x})=>required.every(y=>x.proposed.includes(y))&&
     (!active||!targets.includes(active)||x.next[targets.indexOf(active)]===active));
    if(!valid.length){
     const goalCount=saved.choices.filter(x=>required.every(y=>x.proposed.includes(y))).length;
     const focusCount=saved.choices.filter(x=>!active||!targets.includes(active)||x.next[targets.indexOf(active)]===active).length;
     return notice('No listed option satisfies both. Goal-compatible options, '+goalCount+'. Focus-compatible options, '+focusCount+'. '+
      (goalCount&&focusCount?'Different options satisfy each constraint.':'Recalculate with explicit constraints.'));
    }
    const context=JSON.stringify([active,voteKey()]);
    const previous=saved.question;
    delete saved.question;
    if(priority&&(!previous||previous.context!==context||previous.choices!==saved.choices))
     return notice('Ask for a recommendation before choosing a temporary priority.');
    const tie=priority&&['shorter periods','longer periods'].includes(priority[1]);
    if(tie&&!previous.matches)return notice('Choose between panel changes and period changes first.');
    const lean=priority?(tie?previous.lean:priority[1]==='fewer chart changes'?'charts':'periods'):preference().lean;
    const score=x=>lean==='charts'?x.changed:x.cost;
    if(!lean&&new Set(valid.map(v=>v.x.changed)).size>1){
     saved.question={context,choices:saved.choices};
     return notice('Should I minimize moved panels or adjustments to indicators? No clear preference yet.');
    }
    const best=Math.min(...valid.map(v=>score(v.x)));
    let matches=valid.filter(v=>score(v.x)===best);
    if(tie){
     const totals=matches.map(v=>v.x.proposed.reduce((sum,y)=>sum+n(y),0));
     const desired=(priority[1]==='shorter periods'?Math.min:Math.max)(...totals);
     matches=matches.filter((v,i)=>totals[i]===desired);
    }
    if(matches.length>1){
     saved.question={context,choices:saved.choices,lean,matches:true};
     return notice('Equally suitable options, '+matches.map(v=>v.id).join(', ')+'. Compare their differences before choosing.');
    }
    const {id,x}=matches[0];
    const reason=valid.length===1?'Only listed fit for the current context.':priority?'Used your temporary priority.':lean==='charts'?'Your recent choices favor fewer chart changes.':'Your recent choices favor smaller period changes.';
    const explanation='Option '+id+'. '+reason+' Eligible choices, '+valid.length+' of '+saved.choices.length+
     '. Panel changes, '+x.changed+'. Total adjustment, '+x.cost+' bars.'+
     (required.length?' Saved goal periods retained.':'')+(active&&targets.includes(active)?' Active chart retained.':'');
    saved.recommended={id,x,active,votes:voteKey(),explanation};
    return notice('Review option '+id+'. Panel changes, '+x.changed+'. Total adjustment, '+x.cost+' bars. '+reason+' No preview submitted.');
   }
   if(refine){
    if(refine[3]){
     const a=saved.choices[Number(refine[3])-1],b=saved.choices[Number(refine[4])-1];
     if(!a||!b||a===b)return notice('Choose two distinct listed option numbers.');
     const differences=a.next.flatMap((x,i)=>x===b.next[i]?[]:['Panel '+(i+1)+', '+x.slice(5)+' versus '+b.next[i].slice(5)]);
     a.proposed.forEach((x,i)=>{if(x!==b.proposed[i])differences.push(x.slice(4)+' versus '+b.proposed[i].slice(4));});
     return notice(differences.join('. ')+'. Total adjustment, '+a.cost+' versus '+b.cost+' bars.');
    }
    if(q==='restore voice tradeoffs'){
     saved.choices=saved.frontier[0].choices;
     return notice('Original ranking restored. Options, '+saved.choices.length+'.');
    }
    const within=saved.frontier.filter(x=>!refine[1]||(x.changed<=Number(refine[1])&&x.cost<=Number(refine[2])));
    if(!within.length){
     const possible=saved.frontier.filter(x=>x.changed<=Number(refine[1])).pop();
     return notice((possible?'Minimum total adjustment at that panel limit, '+possible.cost+' bars.':'At least '+saved.frontier[0].changed+' panel changes required.')+' Previous choices retained.');
    }
    saved.choices=within.flatMap(x=>x.choices);
    let first=1;
    return notice(within.map(x=>{
     const start=first;first+=x.choices.length;
     return (x.choices.length===1?'Option '+start:'Options '+start+' through '+(first-1))+', panel changes '+x.changed+', total bars '+x.cost;
    }).join('. ')+'.');
   }
   const choice=follow?rec.x:saved.choices[Number(pick[2])-1];
   if(!choice)return notice('Choose a listed tradeoff number.');
   const groups=choice.next.map(x=>choice.proposed.map(y=>({t:y.split(' ')[1],n:n(y)*units[frame]/units[x.split(' ')[2]]})));
   if(follow?q==='read recommended comparison':pick[1]==='read'){
    const losses=converted.steps.filter(x=>parts.includes(x)&&!choice.proposed.includes(x));
    return notice((saved.changeNote?saved.changeNote+' ':'')+choice.next.map((x,i)=>(x===targets[i]?'':'Changed from '+targets[i].split(' ')[2]+' to ')+x.slice(5)+', '+groups[i].map(y=>y.t+' '+y.n).join(', ')).join('. ')+'.'+
     (losses.length?' Lost goal studies, '+losses.map(x=>x.slice(4)).join(', ')+'.':'')+(converted.issues.length?' Unmatched goal, '+converted.issues.join(', ')+'.':''));
   }
   if(H.busy())return notice('Wait for the page before previewing.');
   const preview='preview comparison studies for '+choice.next.map(x=>x.slice(5)).join(' versus ')+' using '+choice.proposed.map(x=>x.slice(4)+' matching panel one span').join(' plus ');
   const plan=root.AureumPetTasks.plan(preview),steps=plan?.[0]?.steps;
   if(plan?.length!==1||plan[0].do!=='setupPreview'||plan[0].action!=='preview'||steps?.length!==groups.length||
    choice.next.some((x,i)=>{
     const chart=draftTarget(x),step=steps[i];
     return !chart||step?.do!=='ind'||step.market!==chart.market||step.frame!==chart.frame||step.list?.length!==groups[i].length||
      groups[i].some((y,j)=>y.t!==step.list[j]?.t||y.n!==step.list[j]?.n);
    }))return notice('Unable to verify the full combination. Draft retained.');
   const goal=studyGoal;
   return {preview,guard:()=>studyGoal===goal&&(!lock||currentChart()?.base===focus)&&(!follow||(rec.active===currentFocus()&&rec.votes===voteKey()))};
  }
  const optimize=/^solve voice periods within ([1-9]\d{0,2}) bars?( protecting goal)?( preserving ratios)?$/.exec(q);
  const selectFit=/^stage voice periods(?: (shorter|longer))?$/.exec(q);
  const inspectFit=/^inspect voice periods(?: (shorter|longer))?(?: on panel ([1-4]))?$/.exec(q);
  const compareFit=q==='compare voice periods';
  if(optimize||selectFit||inspectFit||compareFit){
   if(optimize)delete voiceSetup.fit;
   if(staged)return notice('Release the existing layout constraints first.');
   const targets=[base,...panels];
   if(!panels.length||new Set(targets).size!==targets.length||!parts.length||parts.some(x=>!x.startsWith('add ')))
    return notice('Use distinct panels and a studies-only draft.');
   const key=JSON.stringify([targets,parts,studyGoal]);
   if(selectFit||inspectFit||compareFit){
    const fit=voiceSetup.fit;
    if(!fit||fit.key!==key)return notice('Solve again for the current studies, panels and goal.');
    const bars=x=>Number(x.split(' ')[2]);
    if(compareFit){
     const impact=option=>{
      const delta=option.map((x,i)=>Math.abs(bars(x)-bars(parts[i])));
      const changed=delta.filter(Boolean).length;
      return changed+(changed===1?' change, maximum ':' changes, maximum ')+Math.max(...delta)+' bars, total '+delta.reduce((a,b)=>a+b,0)+' bars';
     };
     const layout=solveIntervals(targets,parts,units,null);
     return notice((fit.tied?'Shorter, ':'Fixed charts, ')+impact(fit.short)+(fit.tied?'. Longer, '+impact(fit.long):'')+
      (layout.best?'. To keep the original periods, change '+layout.best.changed+(layout.best.changed===1?' panel interval.':' panel intervals.'):'. No full layout preserves the original periods.'));
    }
    const selection=(selectFit||inspectFit)[1];
    if(fit.tied&&!selection)return notice('Choose shorter or longer for equal-cost periods.');
    const chosen=selection==='longer'?fit.long:fit.short;
    if(inspectFit){
     if(inspectFit[2]){
      const target=targets[Number(inspectFit[2])-1];
      if(!target)return notice('That panel is outside the comparison.');
      const tf=target.split(' ')[2];
      return notice(target.slice(5)+'. '+chosen.map(x=>x.split(' ')[1]+' '+bars(x)*units[frame]/units[tf]).join(', ')+'.');
     }
     const changes=chosen.flatMap((x,i)=>x===parts[i]?[]:[parts[i].slice(4)+' to '+bars(x)+', '+Math.abs(bars(x)-bars(parts[i]))*units[frame]+' minutes '+(bars(x)>bars(parts[i])?'longer':'shorter')]);
     const affected=studyGoal?.frame===frame?studyGoal.steps.filter(x=>parts.includes(x)&&!chosen.includes(x)):[];
     return notice(changes.join('. ')+'.'+(affected.length?' Would lose goal studies, '+affected.map(x=>x.slice(4)).join(', ')+'.':''));
    }
    const response=change(chosen,'Periods updated. Matching spans enabled. Preview separately.');
    voiceSetup.staged={targets,parts:chosen.slice(),goal:fit.protected?JSON.stringify(studyGoal):null,focus:null};
    delete voiceSetup.fit;return response;
   }
   const budget=Number(optimize[1]),protect=!!optimize[2];
   if(protect&&(!studyGoal||studyGoal.frame!==frame||studyGoal.steps.some(x=>!parts.includes(x))))
    return notice('Fill the matching study goal before protecting its periods.');
   const allowed=Array.from({length:999},(_,i)=>i+1).filter(n=>targets.every(t=>{
    const bars=n*units[frame]/units[t.split(' ')[2]];
    return Number.isInteger(bars)&&bars<=999;
   }));
   const locks=protect?studyGoal.steps:[];
   const assign=optimize[3]?proportionalFit:fitPeriods;
   const short=assign(parts,allowed,budget,locks,false);
   if(!short){
    if(!assign(parts,allowed,999,locks,false))return notice(optimize[3]?'No exact proportional fit exists under these constraints.':'No ordered fit exists with these panels and protected periods.');
    let lo=budget+1,hi=999;
    while(lo<hi){
     const mid=Math.floor((lo+hi)/2);
     if(assign(parts,allowed,mid,locks,false))hi=mid;else lo=mid+1;
    }
    return notice('Smallest feasible limit is '+lo+' bars per study. No changes made.');
   }
   if(short.join('|')===parts.join('|'))return notice('Every period already fits the fixed panels.');
   const long=assign(parts,allowed,budget,locks,true),tied=short.join('|')!==long.join('|');
   voiceSetup.fit={key,short,long,tied,protected:protect};
   const describe=list=>list.flatMap((x,i)=>x===parts[i]?[]:[parts[i].slice(4)+' to '+x.split(' ')[2]]).join(', ');
   return notice('Nominal durations would change. '+(tied?'Shorter option, '+describe(short)+'. Longer option, '+describe(long):describe(short))+'. Panels fixed. No edits made.');
  }
  const solve=/^solve voice comparison( using goal)?( keeping active chart)?$/.exec(q);
  const solution=/^(stage|read) voice solution(?: ([1-9]\d?))?$/.exec(q);
  const alternative=/^(read|stage) voice alternative ([1-9]\d?)$/.exec(q);
  if(alternative){
   const saved=voiceSetup.alternatives;
   if(!saved)return notice('No panel alternatives saved. Solve the comparison first.');
   const focus=saved.lock?currentChart()?.base:null;
   const key=JSON.stringify([[base,...panels],parts,saved.useGoal?studyGoal:null,focus]);
   if(key!==saved.key)return notice('Comparison context changed. Solve again before reviewing alternatives.');
   const choice=saved.options[Number(alternative[2])-1];
   if(!choice)return notice('Choose an alternative from 1 through '+saved.options.length+'.');
   if(alternative[1]==='read')return notice('Omit '+choice.omit.map(x=>x.slice(5)).join(', ')+'. Proposed charts, '+choice.next.map(x=>x.slice(5)).join(', ')+'. All markets retained.');
   if(saved.useGoal&&studyGoal.steps.some(x=>!parts.includes(x)))return notice('Fill the study goal and solve again first.');
   delete voiceSetup.alternatives;
   return stageLayout(choice.next,saved.useGoal,focus);
  }
  if(solve||solution){
   const previous=voiceSetup.solution;
   if(solve){delete voiceSetup.solution;delete voiceSetup.alternatives;}
   if(!solve&&!previous)return notice('Solve the comparison first.');
   const useGoal=solve?!!solve[1]:previous.useGoal,lock=solve?!!solve[2]:previous.lock;
   const targets=[base,...panels],pinned=lock?currentChart()?.base:null;
   if(!panels.length||new Set(targets).size!==targets.length)return notice('Choose distinct comparison targets first.');
   if(lock&&(!pinned||!targets.includes(pinned)))return notice('The active chart must be a verified comparison target.');
   if(parts.some(x=>!x.startsWith('add ')))return notice('Review marks separately before solving a study comparison.');
   if(useGoal&&studyGoal?.frame!==frame)return notice('Use a saved goal on the main interval.');
   const studies=useGoal?[...new Set([...parts,...studyGoal.steps])]:parts;
   if(!studies.length||studies.length>7)return notice('Use one to seven studies.');
   const key=JSON.stringify([targets,parts,useGoal?studyGoal:null,pinned]);
   if(solution&&key!==previous.key)return notice('Comparison context changed. Solve again before staging.');
   const result=solve?solveIntervals(targets,studies,units,pinned):previous.result;
   if(!result.best){
    const intro='No exact layout fits '+(lock?'the locked chart and ':'')+'all requested markets. ';
    const eligible=result.allowed;
    const reason=targets.flatMap((target,i)=>{
     if(target!==pinned||eligible.includes(target.split(' ')[2]))return [];
     const tf=target.split(' ')[2];
     return studies.flatMap(x=>{
      const bars=Number(x.split(' ')[2])*units[frame]/units[tf];
      return Number.isInteger(bars)&&bars<=999?[]:['Locked panel '+(i+1)+', '+x.slice(4)+(bars>999?' exceeds 999 bars':' requires fractional bars')];
     });
    });
    if(reason.length){
     const unlocked=solveIntervals(targets,studies,units,null);
     return notice(intro+reason.join('. ')+'. '+(unlocked.best?'Releasing focus would allow all panels.':'Releasing focus alone cannot fit all panels.')+' No changes made.');
    }
    const names=targets.map(x=>x.split(' ')[1]),markets=[...new Set(names)];
    const deficits=markets.filter(m=>names.filter(n=>n===m).length>eligible.length)
     .map(m=>m+' needs '+names.filter(n=>n===m).length+' distinct intervals but only '+eligible.length+' fit');
    const options=[];
    for(let mask=1;mask<(1<<panels.length);mask++){
     const keep=[base,...panels.filter((_,i)=>!(mask&(1<<i)))];
     if(keep.length<2||(pinned&&!keep.includes(pinned))||markets.some(m=>!keep.some(x=>x.split(' ')[1]===m)))continue;
     const omit=panels.filter(x=>!keep.includes(x));
     for(const plan of solveIntervals(keep,studies,units,pinned).ties){
      const item={...plan,omit},old=options.find(x=>x.next.join('|')===plan.next.join('|'));
      if(!old)options.push(item);
      else if(item.changed<old.changed||(item.changed===old.changed&&item.distance<old.distance))Object.assign(old,item);
     }
    }
    options.sort((a,b)=>a.omit.length-b.omit.length||a.changed-b.changed||a.distance-b.distance);
    const minimal=options.filter(x=>x.omit.length===options[0].omit.length);
    if(minimal.length)voiceSetup.alternatives={key,lock,useGoal,options:minimal};
    return notice(intro+deficits.join('. ')+'. Compatible intervals, '+eligible.join(', ')+'. '+
     (minimal.length?'Omit '+minimal[0].omit.length+' secondary panels. '+minimal.length+' alternatives available for review.':'No smaller comparison preserves all markets.')+' No changes made.');
   }
   if(solve)voiceSetup.solution={key,result,useGoal,lock};
   const choice=Number(solution?.[2]||1),plan=result.ties[choice-1];
   if(!plan)return notice('Choose one of '+result.ties.length+' available layouts.');
   if(solution?.[1]==='stage'){
    if(result.ties.length>1&&!solution[2])return notice('Choose a numbered solution first.');
    if(studies.length!==parts.length)return notice('Fill the study goal first, then solve again. No edits made.');
    const response=stageLayout(plan.next,useGoal,pinned);
    delete voiceSetup.solution;return response;
   }
   const changes=plan.next.flatMap((x,i)=>x===targets[i]?[]:['Panel '+(i+1)+' from '+targets[i].split(' ')[2]+' to '+x.split(' ')[2]]);
   const missing=studies.filter(x=>!parts.includes(x));
   const detail=solution?plan.next.map(x=>x.slice(5)+', '+studies.map(y=>{
    const [,type,n]=y.split(' ');return type+' '+Number(n)*units[frame]/units[x.split(' ')[2]];
   }).join(', ')).join('. '):changes.join('. ')||'No interval changes needed';
   return notice('Solution '+choice+' of '+result.ties.length+'. '+detail+'. Preserve nominal durations.'+
    (missing.length?' Missing goal studies, '+missing.map(x=>x.slice(4)).join(', ')+'.':'')+' No changes made.');
  }
  if(q==='undo voice panel edit'||q==='redo voice panel edit'){
   const undo=q.startsWith('undo');
   const from=undo?voiceSetup.panelPast:voiceSetup.panelFuture,to=undo?voiceSetup.panelFuture:voiceSetup.panelPast;
   if(!from?.length)return notice('No panel edit available.');
   if(from[from.length-1].includes(base))return notice('Restore the original draft target before recovering these panels.');
   to.push(panels);voiceSetup.panels=from.pop();
   return notice('Panel list restored. '+(1+voiceSetup.panels.length)+' panels.');
  }
  if(q==='clear voice panels')return savePanels([]);
  const sortPanels=/^sort voice panels (shortest|longest) first$/.exec(q);
  if(sortPanels){
   const minutes=x=>units[x.split(' ')[2]];
   return savePanels(panels.slice().sort((a,b)=>(minutes(a)-minutes(b))*(sortPanels[1]==='shortest'?1:-1)));
  }
  const fill=/^add voice panels for (gold|silver|oil|eurusd|gbpusd|1m|5m|15m|30m|1h|4h)$/.exec(q);
  if(fill){
   const missing=[...new Set([base,...panels].map(x=>{
    const [,m,t]=x.split(' ');
    return units[fill[1]]?'show '+m+' '+fill[1]:'show '+fill[1]+' '+t;
   }))].filter(x=>x!==base&&!panels.includes(x));
   if(missing.some(x=>!draftTarget(x)))return notice('Unsupported chart. Panel list unchanged.');
   return savePanels(panels.concat(missing));
  }
  const keep=/^keep voice panels (shorter|longer) than draft$/.exec(q);
  if(keep){
   const filtered=panels.filter(x=>(units[x.split(' ')[2]]-units[frame])*(keep[1]==='shorter'?-1:1)>0);
   if(!filtered.length)return notice('No matching secondary panels. Panel list unchanged.');
   return savePanels(filtered);
  }
  const fit=/^change voice study (ema|sma|wma|hma|atr|rsi) ([1-9]\d{0,2}) to ([1-9]\d{0,2}) if compatible$/.exec(q);
  if(fit||['keep compatible voice panels','keep compatible voice studies','list compatible voice intervals','suggest compatible voice periods','list compatible voice periods'].includes(q)){
   const studies=parts.filter(x=>x.startsWith('add '));
   if(!studies.length)return notice('Add a study first.');
   const period=x=>Number(x.split(' ')[2]);
   const works=(n,tf)=>{
    const bars=n*units[frame]/units[tf];
    return Number.isInteger(bars)&&bars>=1&&bars<=999;
   };
   if(q==='list compatible voice intervals'){
    const options=Object.keys(units).filter(tf=>studies.every(x=>works(period(x),tf)));
    return notice('Intervals preserving every nominal duration, '+options.join(', ')+'.');
   }
   if(!panels.length||panels.includes(base))return notice('Choose distinct secondary panels first.');
   const compatible=n=>panels.every(x=>works(n,x.split(' ')[2]));
   if(q==='keep compatible voice panels'){
    const next=panels.filter(x=>studies.every(y=>works(period(y),x.split(' ')[2])));
    return next.length?savePanels(next):notice('No compatible secondary panels. Draft unchanged.');
   }
   if(q==='keep compatible voice studies'){
    const next=parts.filter(x=>!x.startsWith('add ')||compatible(period(x)));
    if(!next.some(x=>x.startsWith('add ')))return notice('No compatible studies. Draft unchanged.');
    return change(next,'Kept only studies that convert exactly. Marks retained.');
   }
   if(fit){
    const before='add '+fit[1]+' '+fit[2],after='add '+fit[1]+' '+fit[3];
    if(!parts.includes(before)||!compatible(Number(fit[3])))return notice('Check the original study and compatible periods. Draft unchanged.');
    return change(parts.map(x=>x===before?after:x),'Period changed. Review the new nominal duration before previewing.');
   }
   const choices=Array.from({length:999},(_,i)=>i+1).filter(compatible);
   if(!choices.length)return notice('No common period fits these panels.');
   if(q==='list compatible voice periods')return notice('Draft bar counts from '+choices[0]+' through '+choices[choices.length-1]+', in steps of '+choices[0]+'.');
   const messages=[];
   for(const study of studies){
    const n=period(study);
    if(compatible(n))continue;
    const options=choices.filter(v=>!parts.includes(study.split(' ').slice(0,2).join(' ')+' '+v));
    const lower=options.filter(v=>v<n).pop(),upper=options.find(v=>v>n);
    messages.push(study.slice(4)+', '+([lower,upper].filter(Boolean).join(' or ')||'no unused compatible period'));
   }
   return notice(messages.length?'Changes would alter the original duration. '+messages.join('. ')+'.':'All periods already fit.');
  }
  if(q==='check voice panel spans'){
   const studies=parts.filter(x=>x.startsWith('add '));
   if(!studies.length||!panels.length)return notice('Add a study and a secondary panel first.');
   const failures=[];
   panels.forEach((x,i)=>{
    const duration=units[x.split(' ')[2]];
    for(const study of studies){
     const n=Number(study.split(' ')[2])*units[frame]/duration;
     if(!Number.isInteger(n)||n>999)failures.push('Panel '+(i+2)+', '+study.slice(4)+(n>999?' exceeds 999 bars':' needs fractional bars'));
    }
   });
   return notice(failures.length?failures.join('. ')+'.':'Every study duration converts to whole periods within limits.');
  }
  if(q==='list voice panels')return notice([base,...panels].map((x,i)=>'Panel '+(i+1)+', '+x.slice(5)+(i&&x===base?', duplicate target':'')).join('. ')+'.');
  const edit=/^(?:add voice panel (.+)|replace voice panel ([2-4]) with (.+)|remove voice panel ([2-4])|move voice panel ([2-4]) to ([2-4]))$/.exec(q);
  if(edit){
   const [,add,replace,label,remove,move,destination]=edit;
   const copy=panels.slice(),index=Number(replace||remove||move)-2;
   if(!add&&(!copy[index]||(move&&!copy[Number(destination)-2])))return notice('Choose an existing secondary panel.');
   if(remove)copy.splice(index,1);
   else if(move)copy.splice(Number(destination)-2,0,copy.splice(index,1)[0]);
   else{
    const target=panelTarget(add||label);
    if(!target||!draftTarget(target))return notice('Choose a verified market and interval.');
    if(add)copy.push(target);else copy[index]=target;
   }
   return savePanels(copy);
  }
  const compare=/^(read|preview) voice comparison(?: with (.{1,100}?))?( matching spans)?( and return)?(?: (by panel|by market|by ascending interval|round robin|sharing first study|against baseline studies))?$/.exec(q);
  if(compare){
   if(staged){
    const reason=staleReason();
    if(reason)return notice(reason+' Restore the setup or solve again.');
    if(compare[2]||compare[5])return notice('Existing constraints prevent switching targets or distribution.');
    compare[3]=' matching spans';
   }
   if(!parts.length||parts.some(x=>!x.startsWith('add ')))return notice('Use a studies-only draft. No marks will be silently dropped.');
   const targets=[base];
   let focus;
   const labels=compare[2]?compare[2].split(' versus '):panels.map(x=>x.slice(5));
   if(!labels.length)return notice('Add a second voice panel first.');
   for(const label of labels){
    const target=panelTarget(label);
    if(label==='active chart')focus=target;
    if(!target||!draftTarget(target)||targets.includes(target)||targets.length>=4)return notice('Choose up to four distinct supported charts including the draft.');
    targets.push(target);
   }
   const mode=compare[5];
   if(mode&&compare[3])return notice('Choose one distribution or matching spans. Draft retained.');
   let groups=targets.map(()=>parts);
   if(mode){
    const count=targets.length;
    if(mode==='against baseline studies'){
     const saved=voiceSetup.baseline;
     if(!saved||saved.base!==base||!saved.parts.length||saved.parts.some(x=>!x.startsWith('add ')))
      return notice('Save a studies-only baseline on this draft target first.');
     groups=targets.map((_,i)=>i?parts:saved.parts);
    }else if(mode==='round robin'){
     if(parts.length<count)return notice('Add at least one study per panel.');
     groups=targets.map((_,i)=>parts.filter((x,j)=>j%count===i));
    }else if(mode==='sharing first study'){
     if(parts.length!==count+1)return notice('Use one shared study followed by one per panel.');
     groups=targets.map((_,i)=>[parts[0],parts[i+1]]);
    }else{
     const keys=targets.map(x=>mode==='by market'?x.split(' ')[1]:mode==='by ascending interval'?x.split(' ')[2]:x);
     const order=[...new Set(keys)];
     if(mode==='by ascending interval')order.sort((a,b)=>units[a]-units[b]);
     if(order.length!==parts.length)return notice('This distribution requires exactly '+order.length+' study additions.');
     groups=keys.map(x=>[parts[order.indexOf(x)]]);
    }
   }
   const rules=mode?groups.flatMap((group,i)=>group.map(x=>x.slice(4)+' for panel '+(i+1))).join(' plus '):
    parts.map(x=>x.slice(4)+(compare[3]?' matching panel one span':'')).join(' plus ');
   const preview='preview comparison studies for '+targets.map(x=>x.slice(5)).join(' versus ')+' using '+rules+(compare[4]||'');
   const plan=root.AureumPetTasks.plan(preview);
   const steps=plan?.[0]?.steps;
   const grid=steps?.[targets.length];
   if(plan?.length!==1||plan[0].do!=='setupPreview'||plan[0].action!=='preview'||steps?.length!==targets.length+Number(!!compare[4])||
      targets.some((target,i)=>{
       const chart=draftTarget(target),step=steps[i];
       return step.do!=='ind'||step.market!==chart.market||step.frame!==chart.frame||step.list.length!==groups[i].length||
        step.list.some((item,j)=>{
         const [,type,n]=groups[i][j].split(' ');
         return item.t!==type||item.n!==(compare[3]?Number(n)*units[frame]/units[chart.frame]:Number(n));
        });
      })||(compare[4]&&(grid?.do!=='charts'||grid.list?.length!==targets.length||
        targets.some((x,i)=>{const chart=draftTarget(x);return grid.list[i]?.k!==chart.market||grid.list[i]?.tf!==chart.frame;}))))return notice('Cannot match all periods exactly within comparison limits. Draft retained.');
   if(compare[1]==='read')return notice(targets.map((target,i)=>target.slice(5)+', '+steps[i].list.map(x=>x.t+' '+x.n).join(', ')).join('. ')+(compare[4]?'. Return to comparison.':'.'));
   if(H.busy())return notice('Wait for the page before previewing. Draft retained.');
   return {preview,guard:staged?()=>!staleReason():focus?()=>currentChart()?.base===focus:null};
  }
  const family=/^(replace|pair|remove|scale|sort|inspect|trim) voice studies (ema|sma|wma|hma|atr|rsi)(.*)$/.exec(q);
  if(family){
   const [,op,type,tail]=family,prefix='add '+type+' ';
   const selected=x=>x.startsWith(prefix),period=x=>Number(x.slice(prefix.length));
   const group=parts.filter(selected);
   if(!group.length)return notice('No '+type+' periods in this draft.');
   const other=/^ with (ema|sma|wma|hma|atr|rsi)$/.exec(tail);
   if(other&&(op==='replace'||op==='pair')){
    const paired=x=>'add '+other[1]+' '+period(x);
    if(op==='replace')return change(parts.map(x=>selected(x)?paired(x):x),'Study family replaced with matching bar counts.');
    const extra=group.map(paired).filter(x=>!parts.includes(x));
    return change(parts.concat(extra),'Added missing matching periods.');
   }
   if(op==='remove'&&!tail)return change(parts.filter(x=>!selected(x)),'Removed '+type+' studies only.');
   if(op==='inspect'&&!tail)return notice('Nominal bar duration on '+frame+'. '+group.map(x=>type+' '+period(x)+', '+period(x)*units[frame]+' minutes').join('. ')+'.');
   if(op==='sort'&&[' shortest first',' longest first'].includes(tail)){
    group.sort((a,b)=>(period(a)-period(b))*(tail===' shortest first'?1:-1));
    return change(parts.map(x=>selected(x)?group.shift():x),'Periods sorted within their existing slots.');
   }
   const range=/^ to ([1-9]\d{0,2}) through ([1-9]\d{0,2})$/.exec(tail);
   if(op==='trim'&&range){
    const inside=x=>period(x)>=Number(range[1])&&period(x)<=Number(range[2]);
    if(!group.some(inside))return notice('No matching periods. Draft unchanged.');
    return change(parts.filter(x=>!selected(x)||inside(x)),'Kept periods in the requested range.');
   }
   const factor=/^ by ([1-9]\d{0,2})(?: over ([1-9]\d{0,2}))?$/.exec(tail);
   if(op==='scale'&&factor){
    const next=parts.map(x=>selected(x)?draftStep(prefix+(period(x)*Number(factor[1])/Number(factor[2]||1))):x);
    if(next.includes(null))return notice('Each period must be an exact whole number from 1 to 999. Draft unchanged.');
    return change(next,'Selected periods scaled. Chart interval unchanged.');
   }
   return notice('Check the study family and requested edit. Draft unchanged.');
  }
  if(q==='check voice draft'){
   const studies=parts.filter(x=>x.startsWith('add ')).length;
   const levels=parts.filter(x=>x.startsWith('mark level ')).length;
   const remaining=Math.max(0,Math.ceil((voiceSetup.at+120000-Date.now())/1000));
   return notice(market+' '+frame+'. Studies '+studies+', prices '+levels+', reference ranges '+(parts.length-studies-levels)+'. Free slots '+(7-parts.length)+'. '+remaining+' seconds left.');
  }
  const transfer=/^transfer voice draft to (gold|silver|bitcoin|oil|eurusd|gbpusd)( dropping prices)?$/.exec(q);
  if(transfer){
   if(!draftTarget('show '+transfer[1]+' '+frame))return notice('Unsupported market. Draft unchanged.');
   if(market===transfer[1])return notice('Already on that market.');
   const portable=parts.filter(x=>!x.startsWith('mark level '));
   if(portable.length!==parts.length&&!transfer[2])return coachingNote('transfer','The draft contains market-specific prices. Repeat the transfer with dropping prices.');
   return change(portable,'Draft retargeted to '+transfer[1]+'. No fixed prices carried over.','show '+transfer[1]+' '+frame);
  }
  const scale=/^scale voice draft to (1m|5m|15m|30m|1h|4h)$/.exec(q);
  if(scale){
   if(!parts.some(x=>x.startsWith('add ')))return notice('Add a study before scaling its period.');
   const next=parts.map(step=>{
    if(!step.startsWith('add '))return step;
    const [,type,n]=step.split(' ');
    const period=Number(n)*units[frame]/units[scale[1]];
    return Number.isInteger(period)&&period>=1&&period<=999?'add '+type+' '+period:null;
   });
   if(next.includes(null))return coachingNote('periods','Each period must convert exactly to one through 999 bars. Draft unchanged.');
   return change(next,'Interval and nominal study periods adjusted.','show '+market+' '+scale[1]);
  }
  if(/^add (?:[eswh]\.? ?m\.? ?a|a\.? ?t\.? ?r|r\.? ?s\.? ?i)\.?\b/.test(q)&&q.length<=150&&!draftStep(q)){
   const plan=root.AureumPetTasks?.plan?.(q);
   const action=plan?.[0];
   const invalid=()=>notice('Specify exact periods for studies on the draft chart only.');
   if(plan?.length!==1||action.do!=='ind'||action.market||action.frame||action.fromAlert||action.continuation||!action.list?.length)return invalid();
   const additions=action.list.map(v=>draftStep('add '+v.t+' '+v.n));
   if(additions.some(x=>!x))return invalid();
   return change(parts.concat(additions),'Queued '+additions.length+' study additions.');
  }
  const interval=/^change voice draft interval to (1m|5m|15m|30m|1h|4h)$/.exec(q);
  if(interval)return change(parts.slice(),'Interval changed. Study periods stay the same.',base.replace(/[^ ]+$/,interval[1]));
  if(q==='read voice setup')return notice([base,...parts].join(', then ')+'. No changes applied.');
  if(q==='undo voice step')return parts.length?change(parts.slice(0,-1),'Last addition removed.'):notice('No additions to undo.');
  if(q==='preview voice setup'){
   if(!parts.length)return notice('Add a study or a mark before previewing. Your draft is still open.');
   if(H.busy())return notice('The page is busy. Your voice setup is still here.');
   return checkedPreview();
  }
  if(q.startsWith('mark levels ')&&q.length<=150){
   const body=q.slice(12).replace(/ percent\b/g,'%');
   const invalid=()=>notice('Check the prices, spacing and remaining room. No levels added.');
   let additions;
   if(/^[\d.]+(?:(?:, (?:and )?| and )[\d.]+)+$/.test(body)){
    additions=body.split(/, (?:and )?| and /).map(x=>draftStep('mark level '+x));
   }else{
    if(!/^(?:from [\d.]+ to [\d.]+ (?:every [\d.]+|in \d+ equal intervals)|[\d.]+%?(?:(?:, (?:and )?| and )[\d.]+%?)* (?:around|above|below|of) [\d.]+(?: to [\d.]+)?)$/.test(body))return invalid();
    const plan=root.AureumPetTasks?.plan?.('mark levels '+body);
    const action=plan?.[0];
    if(plan?.length!==1||action?.do!=='levels'||action.market||action.frame)return invalid();
    additions=action.prices.map(n=>draftStep('mark level '+n.toFixed(8)));
   }
   if(additions.length<2||additions.some(x=>!x)||new Set(additions).size!==additions.length)return invalid();
   return change(parts.concat(additions),'Queued '+additions.length+' levels.');
  }
  if(q==='sort voice levels low to high'||q==='sort voice levels high to low'){
   const levels=parts.filter(p=>p.startsWith('mark level '));
   const direction=q.endsWith('to high')?1:-1;
   levels.sort((a,b)=>direction*(Number(a.slice(11))-Number(b.slice(11))));
   return change(parts.map(p=>p.startsWith('mark level ')?levels.shift():p),'Price levels sorted.');
  }
  const step=draftStep(q);
  if(!step)return notice('Unsupported draft step. Review, preview or discard the draft.');
  if(parts.includes(step))return coachingNote('duplicate','Already in this setup.');
  if(parts.length>=7)return coachingNote('capacity','Seven additions reached. Undo a step or preview this setup.');
  return change([...parts,step],'Queued addition '+(parts.length+1)+'.');
 }
 // In-memory preferences belong only to this mounted companion.
 let savedTalk=null,skipHello=false,longPause=false;
 let missedAudio=[],callId=0,localOnly=false,brief=false,answerLines=[];
 let state='off',ctx=null,stream=null,node=null,lock=null,muted=false,dozing=false,ear=null,frames=[],before=[],length=0,held='',turn=0,said='',left=[],last=[],queue=[],playing=false,hum=0,idle=0,fill=0,level=0,own=0,part=0,pending=0,more=0,halves=null,paused=null,saying='',asked='',thought=false,deaf=false,oneWay=false,cutIn=false,loading=0,best=null,bestOff=false,body=null,helloAt=0;
 const talk=el('button','ac-talk');talk.type='button';talk.hidden=true;talk.innerHTML=WAVE;talk.append(el('span','','Talk'));talk.title='Talk with '+H.name;talk.setAttribute('aria-label','Start a live talk with '+H.name);
 const first=el('button','ac-talk-first');first.type='button';first.hidden=true;first.innerHTML=WAVE;first.append(el('span','','Talk with '+H.name));
 // the call: a face, one line that says what is happening, what was heard and said, and three plain controls. It stands in the chat, and beside the pet while the chat is closed
 const box=el('section','ac-live');box.hidden=true;box.setAttribute('aria-label','Live talk with '+H.name);
 const face=el('button','ac-live-face');face.type='button';face.setAttribute('aria-label','Interrupt '+H.name);face.innerHTML=H.face();
 const lines=el('div','ac-live-lines'),line=el('b','ac-live-state'),cap=el('p','ac-live-cap');line.setAttribute('role','status');lines.append(line,cap);
 const mute=el('button','ac-live-mute'),end=el('button','ac-live-end'),again=el('button','ac-live-start','Carry on talking'),chatOpen=el('button','ac-live-open'),keys=el('div','ac-live-keys');for(const b of [mute,end,again,chatOpen])b.type='button';chatOpen.innerHTML=svg('<path d="M5 5h14v10H10l-5 4z"/>');chatOpen.append(el('span','','Chat'));chatOpen.title='Open the chat';again.hidden=true;end.innerHTML=END;end.append(el('span','','End'));keys.append(again,mute,chatOpen,end);
 const note=el('small','ac-live-note',NOTE);const nat=el('button','ac-live-voice');nat.type='button';nat.hidden=true;const sess=el('button','ac-live-session');sess.type='button';const mine=()=>{const s=H.session;sess.hidden=!s;if(s)sess.textContent=s.on()?'Session: '+s.line()+' · End it':'Start a trading session';};sess.onclick=()=>{const s=H.session;if(!s||H.busy())return;hush();paused=null;H.ask(s.on()?'End my session':'Start my session');};const control=(id,label,run)=>{
  const b=el('button','ac-live-voice',label);b.type='button';b.dataset.action=id;b.hidden=true;
  b.onclick=()=>{if(!b.hidden&&on()&&H.alive())run();};return b;
 };
 let suspended=[];
 const speechAction=mode=>{
  if(state!=='speaking'||!playing||!saying||H.busy())return;
  if(mode==='device'&&!localEnglish(root))return;
  const remaining=[saying,...queue];
  if(mode==='skip'&&remaining.length<2)return;
  hush();
  if(mode==='pause'){
   suspended=remaining;rest();caption('Paused. Resume from the current sentence.');return;
  }
  if(mode==='device'){localOnly=true;natural();}
  if(mode==='skip')remaining.shift();
  said=remaining.join(' ').slice(-900);say(remaining);
 };
 const pauseAudio=control('pause','Pause reply',()=>speechAction('pause'));
 const skipAudio=control('skip','Next sentence',()=>speechAction('skip'));
 const restartAudio=control('restart','Restart sentence',()=>speechAction('restart'));
 const switchAudio=control('device','Continue locally',()=>speechAction('device'));
 const continueAudio=control('continue','Resume reply',()=>{
  if(!['listening','muted'].includes(state)||pending||held||!suspended.length||H.busy())return;
  const lines=suspended;suspended=[];clearTimeout(idle);said=lines.join(' ').slice(-900);say(lines);
 });
 function showPlayback(){
  const hide=state!=='speaking'||!playing||!saying||H.busy();
  pauseAudio.hidden=restartAudio.hidden=hide;
  skipAudio.hidden=hide||!queue.length;
  switchAudio.hidden=hide||localOnly||!localEnglish(root);
  continueAudio.hidden=!['listening','muted'].includes(state)||!!held||!!pending||!suspended.length;
 }
 const sendNow=control('send','Finish phrase',()=>{
  if(state!=='hearing'||muted||discarding||!ear.speaking()||ear.voiced()<200)return;
  before=[];finishPhrase();
 });
 const abandon=control('cancel','Cancel transcription',()=>{
  if(state!=='writing'||!pending)return;
  cancelHearing();before=[];frames=[];length=0;ear.rest();asked='';thought=false;paused=null;
  rest();caption('Transcription cancelled.');
 });
 const discardPhrase=control('discard','Discard recording',()=>{
  if(state!=='hearing'||discarding||!ear.speaking())return;
  cancelHearing();discarding='user';before=[];frames=[];length=0;paused=null;asked='';thought=false;
  set('hearing','Discarding until you pause');caption('');
 });
 const dropPartial=control('drop','Discard unfinished phrase',()=>{
  if(state!=='listening'||!held)return;
  cancelHearing();before=[];asked='';paused=null;thought=false;rest();caption('Unfinished phrase discarded.');
 });
 const extend=control('extend','Wait 5 seconds',()=>{
  if(state==='listening'&&held&&!pending){waitForMore(cutIn,5000);line.textContent='Waiting for the rest…';}
 });
 const erase=control('erase','Clear replay history',()=>{
  if(!['listening','muted'].includes(state)||held||pending)return;
  suspended=[];missedAudio=[];answerLines=[];last=[];left=[];said='';paused=null;rest();caption('Audio replay history cleared.');
 });
 const speed=control('quick','Speed up Talk',()=>{
  if(state!=='listening'||H.busy()||held||pending)return;
  clearTimeout(idle);
  if(quickBackup){
   ({brief,longPause}=quickBackup);ear=hearer(longPause);quickBackup=null;rest();
   caption('Previous pauses and reply length restored. Playback unchanged.');return;
  }
  quickBackup={brief,longPause};answer('Speed up Talk',turn);
 });
 const replayMissed=local=>{
  if(!['listening','muted'].includes(state)||H.busy()||!missedAudio.length)return;
  if(local){
   if(!localEnglish(root)){caption('No local English voice available.');return;}
   localOnly=true;natural();
  }
  clearTimeout(idle);const retry=missedAudio;missedAudio=[];said=retry.join(' ').slice(-900);say(retry);
 };
 const retrySound=control('retry','Retry missed audio',()=>replayMissed(false));
 const localSound=control('rescue','Play missed audio locally',()=>replayMissed(true));
 box.append(face,lines,keys,pauseAudio,skipAudio,restartAudio,switchAudio,continueAudio,sendNow,discardPhrase,abandon,dropPartial,extend,speed,erase,retrySound,localSound,sess,nat,note);H.form.append(talk);H.hello.append(first);H.root.append(box);
 const place=()=>{if(state==='off')return;const open=!H.panel.hidden;box.dataset.small=String(!open);if(open){if(box.parentNode!==H.chat)H.chat.prepend(box);}else if(box.parentNode!==H.root)H.root.append(box);};
 new MutationObserver(place).observe(H.panel,{attributes:true,attributeFilter:['hidden']});
 const NAME={starting:'Opening the microphone…',listening:'Listening',hearing:'I’m hearing you',writing:'Got it…',thinking:'Thinking…',speaking:'Speaking',muted:'Microphone off',waiting:'Talk paused'};
 function set(s,text){
  state=s;H.root.dataset.live=s==='off'?'':s;if(s==='off')delete H.root.dataset.live;H.panel.toggleAttribute('data-live',s!=='off');box.hidden=s==='off';talk.setAttribute('aria-pressed',String(s!=='off'));
  line.textContent=text||NAME[s]||'';again.hidden=s!=='waiting';mute.hidden=s==='waiting'||s==='starting';mute.innerHTML=muted?OFF:MIC;mute.append(el('span','',muted?'Unmute':'Mute'));mute.setAttribute('aria-pressed',String(muted));face.disabled=!['speaking','thinking'].includes(s);
  sendNow.hidden=s!=='hearing'||muted||discarding;
  discardPhrase.hidden=sendNow.hidden;
  dropPartial.hidden=extend.hidden=s!=='listening'||!held||!!pending;
  erase.hidden=!['listening','muted'].includes(s)||!!held||!!pending||!(answerLines.length||missedAudio.length||suspended.length);
  abandon.hidden=s!=='writing'||!pending;
  const recovery=['listening','muted'].includes(s)&&missedAudio.length>0;
  retrySound.hidden=!recovery;localSound.hidden=!recovery||localOnly||!localEnglish(root);
  speed.hidden=s!=='listening'||recovery||!!held||!!pending;
  speed.textContent=quickBackup?'Restore pauses and reply length':'Speed up Talk';
  showPlayback();mine();body?.look?.();place();
 }
 const on=()=>!['off','waiting'].includes(state),caption=t=>{cap.textContent=t||'';};
 const rest=()=>{if(!on())return;ear?.rest();frames=[];length=0;set(muted?'muted':'listening');clearTimeout(idle);idle=setTimeout(()=>{if(H.session?.on())doze();else finish('I stopped listening after three quiet minutes.');},IDLE);}
 // in a trading session a quiet hour is normal: the microphone goes off, he stays, and it opens again when he speaks up or on a tap
 const hears=v=>{muted=!v;if(muted){before=[];frames=[];length=0;ear?.rest();cancelHearing();}stream?.getAudioTracks().forEach(t=>{t.enabled=v;});box.style.setProperty('--lv','0');};
 function doze(){if(dozing||muted||state!=='listening')return;dozing=true;hears(false);clearTimeout(idle);set('muted','With you, microphone off');caption('I speak up when something happens. Tap Unmute to talk.');};
 // ---- speaking ----
 const fallback=deviceOutput(root,()=>on()&&H.alive());
 const probe=deviceOutput(root,()=>on()&&H.alive());
 function hush(){probe.reset();fallback.quiet();turn++;queue=[];playing=false;clearTimeout(fill);clearTimeout(hum);saying='';best?.quiet();H.voice()?.quiet();}
 // one sentence, by the studio voice while it is there, else by the device's own
 const rate=()=>H.voice()?.rate?.()||1,fine=()=>!localOnly&&best&&!bestOff&&store(OWN)!=='1';
 function out(t,done){
  const device=()=>fallback.say(localOnly?null:H.voice(),t,rate(),done);
  if(!fine()||navigator.onLine===false||retryAt>Date.now()||t.length>400)return device();
  best.speak(t,rate(),ok=>{if(ok!==null){done(ok);return;}bestOff=true;natural();if(!device())done(false);},()=>{if(on()&&H.alive()&&fine())best.ahead(queue[0],rate());});return true;
 }
 function next(){
  if(!on()||!H.alive()){hush();return;}const t=queue.shift();
  if(!t){playing=false;saying='';showPlayback();if(H.busy())set('thinking');else if(state==='speaking'){const mine=turn;hum=setTimeout(()=>{if(mine===turn&&state==='speaking')rest();},260);}return;}
  if(state!=='speaking'){ear?.rest();ear?.newVoice();frames=[];set('speaking');}
  const mine=turn;playing=true;saying=t;caption(t);showPlayback();
  const silent=why=>{
   if(mine!==turn||!on()||!H.alive())return;
   missedAudio=[t,...queue];queue=[];playing=false;saying='';said='';
   rest();line.textContent=why;caption(missedAudio.join(' '));
  };
  if(!out(t,ok=>{if(mine!==turn)return;if(ok===false)silent('No sound from this browser. Read along');else next();}))silent('No voice on this device. Read along');
 }
 function say(list){clearTimeout(hum);queue.push(...list);if(!playing)next();else showPlayback();}
 // every answer the chat writes comes through here while the talk is on
 function chunk(lines){
  return brief?{now:lines.slice(0,1),rest:lines.slice(1)}:breath(lines);
 }
 function reply(text){
  if(!on()||deaf||!H.alive())return;if(dozing){dozing=false;hears(true);}clearTimeout(fill);const all=spoken(text);if(!all.length)return;suspended=[];missedAudio=[];answerLines=all;const b=H.session?.whole(text)?{now:all,rest:[]}:chunk(all);last=b.now;left=b.rest;said=(said+' '+b.now.join(' ')).slice(-900);
  const list=left.length&&!brief?b.now.concat('The rest is on the screen. Say “go on” to hear it.'):b.now;
  if(state==='hearing'||state==='writing'){paused=(paused||[]).concat(list);return;}   // never over the person: said afterwards, or dropped if they moved on
  say(list);
 }
 // ---- hearing: a pause for breath cuts a sentence in two; the halves are put together before anything is answered ----
 let hearing=0,missed=false,discarding=false,quickBackup=null,waitGeneration=0;
 const uploads=new Set();
 function cancelHearing(){
  waitGeneration++;discarding=false;hearing++;part++;pending=0;held='';halves=null;missed=false;clearTimeout(more);
  for(const request of uploads)request.abort();
  uploads.clear();
 }
 let retryAt=0;
 async function write(sound){
  if(navigator.onLine===false)return {reason:'You are offline. Reconnect and speak again.'};
  if(retryAt>Date.now())return {reason:'Please wait '+Math.ceil((retryAt-Date.now())/1000)+' seconds before speaking again.'};
  const limit=sound.length<=172000?8000:20000;
  const request=typeof AbortController==='function'?new AbortController():{signal:AbortSignal.timeout(limit),abort(){}};
  const {signal}=request;
  let timer;
  const expired=new Promise(resolve=>{
   const timeout=()=>resolve({reason:'Transcription timed out. Please try a shorter phrase.'});
   signal.addEventListener('abort',timeout,{once:true});
   timer=setTimeout(()=>{timeout();request.abort();},limit);
  });
  uploads.add(request);
  async function send(){
   const r=await fetch('/api/ai-tools',{method:'POST',credentials:'same-origin',headers:{'Content-Type':'application/json'},body:JSON.stringify({do:'hear',live:true,audio:sound}),signal});
   if(signal.aborted)return {};
   if(r.status===401||r.status===403)return {end:true};
   if(r.status===429){
    const seconds=Number(r.headers?.get?.('Retry-After'));
    const wait=Number.isSafeInteger(seconds)&&seconds>0?Math.min(300,seconds):10;
    retryAt=Date.now()+wait*1000;
    return {reason:'Voice requests are limited. Please wait '+wait+' seconds.'};
   }
   if(r.status===413)return {reason:'That recording was too large. Please split the request into shorter phrases.'};
   if(!r.ok)return {};
   const j=await r.json().catch(()=>null);
   return {text:typeof j?.text==='string'?j.text.trim():''};
  }
  try{return await Promise.race([send(),expired]);}
  catch{return {reason:'The connection dropped. Please say that again.'};}
  finally{clearTimeout(timer);uploads.delete(request);}
 }
 async function heard(sound,over){
  const call=hearing,mine=++part,priorTranscript=halves,now=write(sound);pending++;set('writing');clearTimeout(idle);
  halves=(async()=>{
   const r=await now;
   if(call===hearing&&on()&&r.end){finish('Sign in again to continue talking.');return;}
   if(call!==hearing||!on()||!H.alive())return;
   const urgent=r.text&&command(r.text);
   if(urgent==='end'){finish('',['Talk soon.']);return;}
   if(urgent==='hush'||words(r.text).join(' ')==='discard that request'){
    cancelHearing();hush();paused=null;asked='';thought=false;before=[];
    clarification=null;if(urgent==='hush'){pausedPlan=null;interruptWork();}
    rest();if(!urgent)caption('Pending voice input discarded.');return;
   }
   await priorTranscript;
   if(call!==hearing||!on()||!H.alive())return;
   pending--;
   if(!r.text)missed=r.reason||missed||true;
   else held=(held+' '+r.text).trim();
  })();
  await halves;
  if(call!==hearing||!on()||!H.alive()||mine!==part||ear?.speaking())return;
  if(missed){retryHearing();return;}
  decide(over);
 }
 function retryHearing(){
  const partial=!!held,reason=typeof missed==='string'?missed:'';
  missed=false;held='';clearTimeout(more);
  if(paused||H.busy()){carry();return;}
  hearingNotice(partial?'I missed part of that. Please repeat the whole request.':reason||'I missed that. Please say it again.');
 }
 function hearingNotice(text){
  rest();said=text;say(spoken(text));
 }
 // all that was said is written down: answer it, wait for its end, or go on as if nothing had been said
 function waitForMore(over,ms){
  clearTimeout(more);const generation=++waitGeneration;
  more=setTimeout(()=>{if(generation===waitGeneration&&on()&&H.alive()&&held&&!pending&&!ear?.speaking())decide(over,true);},ms);
 }
 function decide(over,sure){
  const text=held;clearTimeout(more);
  if(!text){carry();return;}
  if((over||!H.session?.waiting())&&echo(text,said)){held='';if(over&&++own>1)oneWay=true;carry();return;}   // it heard itself: after the second time it no longer listens while it speaks (a tap still stops it)
  if(paused?.length&&nod(text)&&!(paused.length===1&&/\?$/.test(paused[0]))){held='';carry();return;}   // "yeah", "right": they are listening, not taking the word
  if(!sure&&!command(text)&&open(text)){set('listening','Go on…');caption('“'+text+'”');waitForMore(over,1300);return;}
  if(sure&&open(text)&&/^(?:please )?(?:show|open|add|remove|delete|clear|apply|compare|move|set|switch|mark|draw|change|save|load|preview|edit|drop|replace|undo|redo)\b/i.test(text)){
   held='';asked='';thought=false;hearingNotice('That command sounds unfinished. Please repeat the complete request.');return;
  }
  held='';note.hidden=true;const added=asked&&(H.busy()||paused)&&thought&&!voiceSetup&&!/^start voice setup/i.test(text)&&!command(text)?asked+' '+text:text;paused=null;hush();answer(added,turn);
 }
 // back to what was going on before the sound: the rest of an answer, the thinking, or listening
 function carry(){const p=paused;paused=null;if(!on())return;if(p?.length){set(H.busy()?'thinking':'listening');say(p);}else if(H.busy())set('thinking');else rest();}
 // the chat answers one question at a time: the one under way is stopped, and what it says about being stopped is not spoken
 let freeing=0;
 async function free(mine){
  const id=++freeing;
  deaf=false;
  if(!H.busy())return true;
  deaf=true;
  try{
   H.stop();
   for(let i=0;i<20&&H.busy();i++){
    await new Promise(ok=>setTimeout(ok,50));
    if(id!==freeing||mine!==turn||!on()||!H.alive())return false;
   }
   return !H.busy();
  }catch{return false;}
  finally{if(id===freeing)deaf=false;}
 }
 function interruptWork(){
  freeing++;deaf=true;
  try{if(H.busy())H.stop();}catch{}
  finally{deaf=false;}
 }

 async function answer(text,mine){
  let submitting=null,guard=null,navigation=null;
  const c=command(text);caption('“'+text+'”');asked='';
  if(c==='end'){finish('',['Talk soon.']);return;}
  if(c==='hush'){pausedPlan=null;clarification=null;interruptWork();rest();return;}
  if(!c||c==='more'&&!left.length){
   const draft=compose(text);
   if(draft?.message){said=draft.message;say(spoken(said));return;}
   if(draft?.navigate){text=draft.navigate;navigation=draft.valid;}
   if(draft?.preview){text=draft.preview;submitting=voiceSetup;guard=draft.guard;}
  }
  if(c&&(c!=='more'||left.length)){freeing++;deaf=false;}
  if(c==='more'&&!left.length&&/^(?:go on|the rest|and the rest)$/.test(words(text).join(' '))){
   freeing++;deaf=false;say(['There is no more of this answer to read.']);return;
  }
  if(c==='usualPlayback'){
   localOnly=false;fallback.reset();natural();say(['Usual playback enabled.']);return;
  }
  if(c==='quickPause'||c==='fastTalk'){
   longPause='quick';ear=hearer(longPause);
   if(c==='quickPause'){say(['Shorter pauses enabled.']);return;}
   brief=true;
   const available=localVoices(root).length>0;
   if(available){localOnly=true;natural();}
   say([available?'Quick pauses, short replies and local voice.':'Quick pauses and short replies. No local voice available.']);return;
  }
  if(c==='longPause'||c==='normalPause'){
   longPause=c==='longPause';ear=hearer(longPause);
   say([longPause?'I will wait a second between phrases.':'Normal pauses restored.']);return;
  }
  if(c==='skipHello'){
   skipHello=true;say(['Next call, I will listen right away.']);return;
  }
  if(c==='saveTalk'){
   savedTalk={brief,longPause,localOnly,voice:localOnly?fallback.choice():null};
   say(['Talk settings saved for this page.']);return;
  }
  if(c==='forgetTalk'){
   savedTalk=null;skipHello=false;say(['Saved Talk settings cleared. This call stays as it is.']);return;
  }
  if(c==='inspectTalk'||c==='restoreTalk'){
   if(!savedTalk){say(['No Talk settings saved on this page.']);return;}
   if(c==='inspectTalk'){
    say([(savedTalk.localOnly?'Local voice':'Usual playback')+', '+(savedTalk.brief?'short replies':'normal replies')+', '+(savedTalk.longPause==='quick'?'quick pauses.':savedTalk.longPause?'long pauses.':'normal pauses.')]);return;
   }
   brief=savedTalk.brief;longPause=savedTalk.longPause;ear=hearer(longPause);
   if(savedTalk.localOnly){localOnly=true;fallback.select(savedTalk.voice);natural();}
   say([localOnly&&!savedTalk.localOnly?'Reply length and pauses restored. Use the voice button to leave local playback.':'Talk settings restored.']);return;
  }
  if(['local','cycle','testLocal','repeatLocal','voiceStatus'].includes(c)){
   const count=localVoices(root).length;
   if(c==='voiceStatus'){
    const route=localOnly?'Fast local playback':fine()?'Studio playback':'Device playback';
    const detail=route+'. '+count+' local English '+(count===1?'voice':'voices')+' listed.';
    caption(detail);said=detail;set('speaking');
    if(!count||!probe.say(null,detail,rate(),()=>{if(on()&&mine===turn)rest();}))rest();
    return;
   }
   if(!count){if(c==='local'||c==='repeatLocal'){localOnly=true;natural();}rest();caption('No local English voice found. Install one or check your browser voice settings.');return;}
   if(c==='testLocal'){
    const sample='Local audio check. One, two, three.';
    caption(sample);set('speaking');said=sample;
    if(!probe.say(null,sample,rate(),ok=>{if(on()&&mine===turn){rest();if(!ok)caption('Local audio did not play.');}}))rest();
    return;
   }
   if(c==='cycle'&&!fallback.cycle()){rest();caption('Two distinct local English voices are needed to switch.');return;}
   localOnly=true;natural();
   const response=c==='repeatLocal'&&last.length?last:[c==='repeatLocal'?'No previous reply to repeat.':c==='cycle'?'Trying another local voice.':'Fast local voice for this call.'];
   said=response.join(' ');say(response);return;
  }
  if(c==='brief'||c==='normal'){
   brief=c==='brief';say([brief?'One sentence at a time. Say go on for more.':'Standard reply length restored.']);return;
  }
  if(c==='countAnswer'||c==='numberAnswer'||c?.startsWith('seek:')){
   const count=answerLines.length;
   if(!count){say(['There is no spoken answer to review yet.']);return;}
   if(c==='countAnswer'){say([count+(count===1?' sentence in this answer.':' sentences in this answer.')]);return;}
   let list;
   if(c==='numberAnswer')list=answerLines.map((text,i)=>'Sentence '+(i+1)+'. '+text);
   else{
    const query=c.slice(5).replace(/\b(one|two|three|four|five|six|seven|eight|nine|ten)\b/g,x=>String('zero one two three four five six seven eight nine ten'.split(' ').indexOf(x)));
    const range=/^read sentences ([1-9]\d{0,2}) through ([1-9]\d{0,2})$/.exec(query);
    const seek=/^read from sentence ([1-9]\d{0,2})$/.exec(query);
    const pair=/^compare sentences ([1-9]\d{0,2}) and ([1-9]\d{0,2})$/.exec(query);
    const tail=/^read last sentences ([1-9]\d{0,2})$/.exec(query);
    if(range&&+range[1]<=+range[2]&&+range[2]<=count)list=answerLines.slice(+range[1]-1,+range[2]);
    if(seek&&+seek[1]<=count)list=answerLines.slice(+seek[1]-1);
    if(pair&&pair[1]!==pair[2]&&+pair[1]<=count&&+pair[2]<=count)
     list=pair.slice(1).map(n=>'Sentence '+n+'. '+answerLines[n-1]);
    if(tail&&+tail[1]<=count)list=answerLines.slice(-Number(tail[1]));
    if(!list){say(['Check the sentence numbers. This answer has '+count+'.']);return;}
   }
   const b=chunk(list);last=b.now;left=b.rest;said=b.now.join(' ').slice(-900);say(b.now);return;
  }
  if(c==='remaining'){
   say([left.length?left.length+(left.length===1?' sentence left.':' sentences left.'):'No more sentences queued.']);return;
  }
  if(c==='restart'||c==='lastSentence'||c?.startsWith('sentence:')){
   if(!answerLines.length){say(['There is no spoken answer to review yet.']);return;}
   if(c==='restart'){
    const b=chunk(answerLines);last=b.now;left=b.rest;said=b.now.join(' ');say(b.now);return;
   }
   const i=c==='lastSentence'?answerLines.length-1:Number(c.slice(9))-1;
   if(!answerLines[i]){say(['That sentence is outside this answer.']);return;}
   said=answerLines[i];say([said]);return;
  }
  if(c==='resumeMissed'){
   if(!missedAudio.length){caption('No missed audio in this answer.');rest();return;}
   const retry=missedAudio;missedAudio=[];said=retry.join(' ').slice(-900);say(retry);return;
  }
  if(c==='again'){if(last.length)say(last);else rest();return;}
  if(c==='slow'||c==='fast'){say([H.voice()?.pace?.(c==='fast'?1:-1)?(c==='fast'?'Okay, a little faster.':'Okay, a little slower.'):'That is as '+(c==='fast'?'fast':'slow')+' as I go.']);return;}
  if(c==='more'&&left.length){const b=chunk(left);last=b.now;left=b.rest;said=b.now.join(' ');say(b.now);return;}
  said='';asked=text;set('thinking');
  fill=setTimeout(()=>{if(mine===turn&&state==='thinking'){line.textContent=WAIT[turn%WAIT.length];}},2600);
  const released=await free(mine);
  if(!on()||mine!==turn||!H.alive())return;
  if(!released||H.busy()){
   clearTimeout(fill);asked='';thought=false;
   const warning='I could not start that request. Check the current task first.';
   if(ear?.speaking()||state==='writing'){paused=[warning];return;}
   said=warning;say([warning]);return;
  }
  if(navigation&&!navigation()){clearTimeout(fill);asked='';say(['Route changed. No navigation requested.']);return;}
  if(submitting){
   if(submitting!==voiceSetup||!H.onChart?.()||Date.now()-submitting.at>=120000||(guard&&!guard())){
    clearTimeout(fill);asked='';say(['Draft unavailable. No preview submitted.']);return;
   }
   voiceSetup=null;
  }
  const call=callId;
  const goalBefore=studyGoal;
  const check=guard?phase=>call===callId&&on()&&H.alive()&&H.onChart?.()&&
   (phase==='running'?studyGoal===goalBefore:!!guard()):undefined;
  try{await H.ask(text,check);}catch{
   if(submitting&&mine===turn&&on()&&H.alive()&&H.onChart?.()&&!voiceSetup&&Date.now()-submitting.at<120000){
    voiceSetup=submitting;clearTimeout(fill);asked='';
    say(['Preview unconfirmed. Draft restored. Check the page before retrying.']);return;
   }
   if(mine===turn&&on()&&H.alive()&&state==='thinking'&&!playing&&!paused)reply('I could not confirm the result. Check the page before trying again.');
  }
  if(mine!==turn)return;clearTimeout(fill);if(!paused)asked='';if(on()&&state==='thinking'&&!H.busy()&&!playing&&!queue.length)rest();
 }
 // a soft tick: "I have it", for when the eyes are on the chart
 function tick(){try{const o=ctx.createOscillator(),g=ctx.createGain(),t=ctx.currentTime;o.frequency.setValueAtTime(620,t);o.frequency.exponentialRampToValueAtTime(880,t+.07);g.gain.setValueAtTime(.0001,t);g.gain.exponentialRampToValueAtTime(.035,t+.015);g.gain.exponentialRampToValueAtTime(.0001,t+.09);o.connect(g).connect(ctx.destination);o.start(t);o.stop(t+.1);}catch{}}
 function frame({data}){
  if(!on()||muted)return;level+=(Math.min(1,data.rms*9)-level)*.35;if(state!=='speaking')box.style.setProperty('--lv',level.toFixed(2));
  const over=state==='speaking';if(state==='starting'||(over&&oneWay)){before=[];return;}
  before.push(data.pcm);if(before.length>18)before.shift();
  const e=ear.push(data.rms,over);
  if(discarding){
   before=[];
   if(e==='end'){const dropped=discarding==='user';discarding=false;ear.rest();if(dropped){rest();caption('Recording discarded.');return;}hearingNotice('That was too long. Please give me a shorter request.');}
   return;
  }
  if(e==='start'){
   waitGeneration++;clearTimeout(more);clearTimeout(idle);
   if(over){const keep=[saying,...queue].filter(Boolean);hush();paused=keep;thought=H.busy();}   // cut in: the pet stops at once, and keeps the rest in case it was only a cough
   else if(state==='thinking')thought=true;   // they add to the question while it is looked up
   frames=before.slice();length=frames.length*FRAME;cutIn=over;set('hearing');return;
  }
  if(!ear.speaking()&&e!=='end')return;
  frames.push(data.pcm);length+=FRAME;
  if(length>=LONGEST&&e!=='end'){
   cancelHearing();discarding=true;frames=[];length=0;before=[];asked='';thought=false;paused=null;
   caption('Too long. Pause before trying again.');return;
  }
  if(e==='end')finishPhrase();
 }
 function finishPhrase(){
   const f=speechFrames(frames,ear.tail()),ms=ear.voiced();frames=[];length=0;ear.rest();
   if(ms<200){if(pending)set('writing');else if(missed)retryHearing();else if(held)decide(cutIn);else carry();return;}   // a click or a cough
   if(pending>=4){
    cancelHearing();asked='';thought=false;paused=null;before=[];
    hearingNotice('Too many phrases are waiting. Please repeat the request.');return;
   }
   tick();heard(wav(f),cutIn);
 }
 // ---- a more natural voice: the free pack, fetched once when asked for and used by itself from then on ----
 async function natural(asks){
  clearInterval(loading);
  // whose voice it is, in plain sight, and the way back to the device's own
  if(localOnly){
   if(!asks){nat.hidden=false;nat.textContent='Fast local voice · restore previous playback';note.textContent=NOTE;return;}
   hush();localOnly=false;fallback.reset();await natural();if(on())rest();return;
  }
  if(best&&!bestOff){
   if(asks){hush();try{localStorage.setItem(OWN,fine()?'1':'0');}catch{}if(fine())best.wake();}
   nat.hidden=false;nat.textContent=fine()?'Voice by ElevenLabs · use this device’s instead':'Use the ElevenLabs voice';note.textContent=NOTE+(fine()?' His spoken answers are turned into sound by ElevenLabs, which keeps them in its history.':'');if(asks&&on())say(['How is this?']);return;
  }
  note.textContent=NOTE;const v=H.voice()?.natural;if(!v){nat.hidden=true;return;}
  const look=()=>{const s=v.state();nat.hidden=s.ready;nat.textContent=s.busy?s.text+' · Cancel':'Use a more natural voice · free, 120 MB once';return s;};
  if(asks){v.load();if(!look().busy)return;}else if(!look().ready&&!v.state().busy&&store(VOICE)==='1'&&await v.saved()&&on())v.load();
  if(look().busy)loading=setInterval(()=>{const s=look();if(s.busy)return;clearInterval(loading);if(s.ready){try{localStorage.setItem(VOICE,'1');}catch{}if(asks&&on()&&state==='listening')say(['This is my new voice. Better?']);}},400);
 }
 const store=k=>{try{return localStorage.getItem(k);}catch{return null;}};nat.onclick=()=>natural(true);
 // ---- the call ----
 async function start(quietly){
  if(on()||!H.alive())return;localOnly=!!savedTalk?.localOnly;brief=!!savedTalk?.brief;longPause=savedTalk?.longPause||false;fallback.select(savedTalk?.voice);answerLines=[];muted=dozing=false;oneWay=false;own=0;part++;halves=null;pending=0;paused=null;asked='';thought=deaf=false;held='';said='';left=[];last=[];queue=[];ear=hearer(longPause);note.hidden=false;caption('');set('starting');wear();
  // the voice has to be woken inside the tap itself, or a phone keeps it silent
  bestOff=false;if(!quietly)H.voice()?.wake?.();if(fine())best.wake();
  const call=++callId;
  const starting=()=>call===callId&&state==='starting'&&H.alive();
  try{
   const audio=ctx=new (window.AudioContext||window.webkitAudioContext)();
   const ready=Promise.race([audio.resume(),new Promise(ok=>setTimeout(ok,600))]);
   const loaded=audio.audioWorklet.addModule('/assets/companion-ear.js');
   const opening=navigator.mediaDevices.getUserMedia({audio:{echoCancellation:true,noiseSuppression:true,autoGainControl:true,channelCount:1}}).then(input=>{
    if(!starting()){input.getTracks().forEach(t=>t.stop());return;}
    stream=input;
   });
   await Promise.all([ready,loaded,opening]);
   if(call!==callId)return;
   if(!starting()){finish();return;}
   if(audio.state!=='running')throw Error('asleep');
   const track=stream.getAudioTracks()[0];
   if(!track||track.readyState==='ended')throw Error('disconnected');
   node=new AudioWorkletNode(audio,'pet-ear',{numberOfOutputs:1});node.port.onmessage=e=>{if(call===callId&&H.alive())frame(e);};const none=audio.createGain();none.gain.value=0;audio.createMediaStreamSource(stream).connect(node);node.connect(none).connect(audio.destination);
   track.addEventListener('ended',()=>{if(call===callId&&on())finish('The microphone was disconnected.');});
  }catch(e){
   if(call!==callId)return;
   close();if(quietly){set('waiting');caption('Tap to carry on where we were.');return;}
   set('off');H.status(e?.name==='NotAllowedError'?'The microphone is blocked. Allow it for this site in your browser, then press Talk again.':e?.name==='NotFoundError'?'I found no microphone on this device.':'The microphone could not be opened. Close other apps that use it and try again.');return;
  }
  navigator.wakeLock?.request?.('screen').then(l=>{if(call===callId&&on())lock=l;else l.release();}).catch(()=>{});
  H.session?.lead();natural();if(quietly||skipHello){if(!quietly)skipHello=false;rest();return;}
  const h=HELLO[helloAt%HELLO.length],first=helloAt++?'':H.greet?.()||'',list=first?spoken(first).concat('What’s on your mind?'):[h];said=list.join(' ');last=list;say(list);
 }
 function close(){intervalTrip=null;refreshRoute=null;samples.clear();repairVotes=[];pausedPlan=null;clarification=null;suspended=[];quickBackup=null;missedAudio=[];voiceSetup=null;freeing++;deaf=false;probe.reset();callId++;before=[];frames=[];length=0;fallback.reset();cancelHearing();stream?.getTracks().forEach(t=>t.stop());stream=null;if(node){node.port.onmessage=null;node.disconnect();node=null;}ctx?.close().catch(()=>{});ctx=null;lock?.release?.().catch(()=>{});lock=null;}
 function finish(why,words){
  if(state==='off')return;hush();answerLines=[];last=[];left=[];part++;clearTimeout(more);clearInterval(loading);paused=null;close();clearTimeout(idle);muted=false;held='';frames=[];set('off');body?.stop();body=null;caption('');try{sessionStorage.removeItem(KEY);}catch{}
  if(words)out(words[0],()=>{});H.status(why||'Ready');if(!H.panel.hidden)(talk.hidden?H.form:talk).focus?.({preventScroll:true});
 }
 function wear(){   // the same body as the pet's, larger; its drawn body stays where this one cannot be drawn
  if(body||H.root.dataset.petSkin===undefined||!window.AureumMolecule)return;
  try{body=window.AureumMolecule(face,{ink:H.root.dataset.petSkin==='ink',size:132,zoom:1.24,tint:H.tint?.(),read:()=>({mood:state==='thinking'||state==='writing'?'thinking':state==='hearing'?'curious':state==='muted'||state==='waiting'?'sleeping':'idle',quiet:H.root.dataset.petMotion==='quiet'}),lost:()=>{body=null;face.dataset.drawn='';}});if(body)face.dataset.drawn='yes';}catch{body=null;}
 }
 talk.onclick=first.onclick=()=>{if(on())finish();else start();};again.onclick=()=>start();end.onclick=()=>finish();
 mute.onclick=()=>{dozing=false;hears(muted);if(muted&&deaf){freeing++;deaf=false;hush();asked='';thought=false;rest();return;}if(['listening','hearing','writing','muted'].includes(state)){if(paused)carry();else rest();}else set(state);};
 face.onclick=async()=>{if(!['speaking','thinking'].includes(state))return;hush();asked='';paused=null;interruptWork();if(on())rest();};
 // Esc stops him, as a tap on his face does; the page's own Esc is left alone the rest of the time
 const esc=e=>{if(e.key==='Escape'&&['speaking','thinking'].includes(state)){e.preventDefault();e.stopImmediatePropagation();face.onclick();}};addEventListener('keydown',esc,true);
 chatOpen.onclick=()=>H.toggle(true);
 // a command may open another page: the talk goes on there when the browser lets it, else one tap brings it back
 const away=()=>{if(on())try{sessionStorage.setItem(KEY,String(Date.now()));}catch{}hush();close();};addEventListener('pagehide',away);
 async function resume(){
  let at=0;try{at=+sessionStorage.getItem(KEY)||0;sessionStorage.removeItem(KEY);}catch{}
  if(!at||Date.now()-at>30000||!H.alive())return;
  let ok=false;try{ok=(await navigator.permissions.query({name:'microphone'})).state==='granted';}catch{}
  if(state!=='off')return;if(ok)start(true);else{set('waiting');caption('Tap to carry on where we were.');}
 }
 return {
  // shown only where it can work: speech is switched on for this account and the browser has a microphone
  offer(can){const ok=!!(can&&can.hear&&navigator.mediaDevices?.getUserMedia&&window.AudioWorkletNode);talk.hidden=first.hidden=!ok;H.form.toggleAttribute('data-talk',ok);H.panel.toggleAttribute('data-talk',ok);if(ok&&can.say&&!best)best=studio(H.root.dataset.companion||'pet',WAIT.concat('Talk soon.','How is this?'),()=>H.alive());},
  on,reply,resume,mine,tell(t){if(on()&&['listening','speaking'].includes(state))reply(t);},end:()=>finish(),dispose(){preferences=[];parked=null;studyGoal=null;coaching=null;savedTalk=null;skipHello=false;removeEventListener('pagehide',away);removeEventListener('keydown',esc,true);finish();best?.close();box.remove();}
 };
}
root.AureumCompanionLive={mount,...pure};
})(typeof window!=='undefined'?window:globalThis);

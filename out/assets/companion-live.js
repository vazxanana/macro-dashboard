/* Live talk with the pet (25 Dec 2026, owner: "i want to have live conversation with him"). One tap opens the microphone and it stays open like a call:
   the page itself hears when a sentence starts and ends, the site's own host writes it down (api/ai-tools.js `hear`), the pet's usual ask() answers, and
   the device's own voice (or the neural pack, assets/companion-neural.js) says it aloud. Speak over it and it stops and listens.
   Sound leaves the device only as finished sentences, to the site's host, which keeps none; silence and noise are never sent. Nothing is recorded.
   The pure parts (hearer, spoken, echo, command, wav) are tested in tests/companion-live.test.mjs; scripts/audit/companion-live.cjs talks to it with a made-up microphone. */
(function(root){
'use strict';
const FRAME=20;   // ms in one frame of assets/companion-ear.js

// ---- when somebody speaks. push(loudness) -> 'start', 'end' or null; the room's own noise is learnt while nobody does ----
function hearer(){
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
   if(quiet*FRAME>=600){on=false;run=0;return 'end';}
   return null;
  },
  voiced:()=>voiced*FRAME,speaking:()=>on,floor:()=>floor,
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
  .replace(/\bXAU\/?USD\b/gi,'gold').replace(/\bXAG\/?USD\b/gi,'silver').replace(/\b([A-Z]{3})\/([A-Z]{3})\b/g,(m,a,b)=>PAIR[a]&&PAIR[b]?PAIR[a]+' '+PAIR[b]:m)
  .replace(/\bDXY\b/g,'the dollar index').replace(/\bNAS100\b|\bNQ\b/g,'Nasdaq').replace(/\bSPX500\b/g,'S and P 500').replace(/\bVWAP\b/g,'vee wap').replace(/\bATR\b/g,'average range')
  .replace(/(\d{1,2}):00 UTC/g,'$1 hundred UTC').replace(/\bUTC\b/g,'U T C')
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
function studio(who,kept){
 let ctx,src=null,gen=0,timer=0;const got=new Map(),BOX='aureum-pet-voice-v1';
 async function load(text,rate){
  const url='/pet-voice/'+who+'/'+rate+'/'+encodeURIComponent(text);let box=null;
  if(kept.includes(text))try{box=await caches.open(BOX);const hit=await box.match(url);if(hit)return await hit.arrayBuffer();}catch{box=null;}
  const r=await fetch('/api/ai-tools',{method:'POST',credentials:'same-origin',headers:{'Content-Type':'application/json'},body:JSON.stringify({do:'say',text,pace:rate}),signal:AbortSignal.timeout(9000)});if(!r.ok)throw Error('refused');
  const raw=atob((await r.json()).audio),b=new Uint8Array(raw.length);for(let i=0;i<raw.length;i++)b[i]=raw.charCodeAt(i);
  if(box)box.put(url,new Response(b.slice())).catch(()=>{});return b.buffer;
 }
 function get(text,rate){const k=rate+'|'+text;let p=got.get(k);if(!p){p=load(text,rate);got.set(k,p);p.catch(()=>got.delete(k));if(got.size>14)got.delete(got.keys().next().value);}return p;}
 return {
  wake(){try{ctx=ctx||new (window.AudioContext||window.webkitAudioContext)();ctx.resume().catch(()=>{});}catch{}},
  ahead(text,rate){if(text&&text.length<=400)get(text,rate).catch(()=>{});},
  speak(text,rate,done){
   const mine=++gen,end=ok=>{if(mine!==gen)return;gen++;src=null;clearTimeout(timer);done(ok);};this.wake();
   get(text,rate).then(b=>ctx.decodeAudioData(b.slice(0))).then(sound=>{
    if(mine!==gen)return;if(ctx.state!=='running')throw Error('asleep');src=ctx.createBufferSource();src.buffer=sound;src.connect(ctx.destination);src.onended=()=>end(true);src.start();timer=setTimeout(()=>end(true),sound.duration*1000+2500);
   }).catch(()=>end(null));
  },
  quiet(){gen++;clearTimeout(timer);if(src){src.onended=null;try{src.stop();}catch{}src=null;}},close(){this.quiet();ctx?.close().catch(()=>{});ctx=null;got.clear();}
 };
}
const pure={hearer,wav,spoken,breath,echo,command,nod,open};
if(typeof module==='object'&&module.exports){module.exports=pure;return;}

const el=(tag,cls,text)=>{const e=document.createElement(tag);if(cls)e.className=cls;if(text!=null)e.textContent=text;return e;};
const svg=d=>'<svg viewBox="0 0 24 24" aria-hidden="true">'+d+'</svg>';
const WAVE=svg('<path d="M4 10v4M8 7v10M12 4v16M16 7v10M20 10v4"/>'),MIC=svg('<rect x="9" y="3" width="6" height="11" rx="3"/><path d="M5 11a7 7 0 0 0 14 0M12 18v3"/>'),OFF=svg('<rect x="9" y="3" width="6" height="11" rx="3"/><path d="M5 11a7 7 0 0 0 14 0M12 18v3M4 4l16 16"/>'),END=svg('<path d="M6 6l12 12M18 6L6 18"/>');
const HELLO=['I’m here. What’s on your mind?','Hey. I’m listening.','Go ahead, I’m all ears.'],WAIT=['One moment.','Let me look.','Give me a second.'],KEY='aureum.pet.live.v1',VOICE='aureum.pet.voice.natural.v1',OWN='aureum.pet.voice.own.v1',NOTE='Your finished sentences go to the site’s own host to be written down. No recording is kept.',IDLE=180000,LONGEST=28000;

// H: {root,panel,chat,form,hello,name,face(),voice(),ask(q),stop(),busy(),alive(),toggle(on)}
function mount(H){
 let state='off',ctx=null,stream=null,node=null,lock=null,muted=false,dozing=false,ear=null,frames=[],before=[],length=0,held='',turn=0,said='',left=[],last=[],queue=[],playing=false,hum=0,idle=0,wait=0,fill=0,level=0,own=0,part=0,pending=0,more=0,halves=null,paused=null,saying='',asked='',thought=false,deaf=false,oneWay=false,cutIn=false,loading=0,best=null,bestOff=false,body=null,helloAt=0;
 const talk=el('button','ac-talk');talk.type='button';talk.hidden=true;talk.innerHTML=WAVE;talk.append(el('span','','Talk'));talk.title='Talk with '+H.name;talk.setAttribute('aria-label','Start a live talk with '+H.name);
 const first=el('button','ac-talk-first');first.type='button';first.hidden=true;first.innerHTML=WAVE;first.append(el('span','','Talk with '+H.name));
 // the call: a face, one line that says what is happening, what was heard and said, and three plain controls. It stands in the chat, and beside the pet while the chat is closed
 const box=el('section','ac-live');box.hidden=true;box.setAttribute('aria-label','Live talk with '+H.name);
 const face=el('button','ac-live-face');face.type='button';face.setAttribute('aria-label','Interrupt '+H.name);face.innerHTML=H.face();
 const lines=el('div','ac-live-lines'),line=el('b','ac-live-state'),cap=el('p','ac-live-cap');line.setAttribute('role','status');lines.append(line,cap);
 const mute=el('button','ac-live-mute'),end=el('button','ac-live-end'),again=el('button','ac-live-start','Carry on talking'),chatOpen=el('button','ac-live-open'),keys=el('div','ac-live-keys');for(const b of [mute,end,again,chatOpen])b.type='button';chatOpen.innerHTML=svg('<path d="M5 5h14v10H10l-5 4z"/>');chatOpen.append(el('span','','Chat'));chatOpen.title='Open the chat';again.hidden=true;end.innerHTML=END;end.append(el('span','','End'));keys.append(again,mute,chatOpen,end);
 const note=el('small','ac-live-note',NOTE);const nat=el('button','ac-live-voice');nat.type='button';nat.hidden=true;const sess=el('button','ac-live-session');sess.type='button';const mine=()=>{const s=H.session;sess.hidden=!s;if(s)sess.textContent=s.on()?'Session: '+s.line()+' · End it':'Start a trading session';};sess.onclick=()=>{const s=H.session;if(!s||H.busy())return;hush();paused=null;H.ask(s.on()?'End my session':'Start my session');};box.append(face,lines,keys,sess,nat,note);H.form.append(talk);H.hello.append(first);H.root.append(box);
 const place=()=>{if(state==='off')return;const open=!H.panel.hidden;box.dataset.small=String(!open);if(open){if(box.parentNode!==H.chat)H.chat.prepend(box);}else if(box.parentNode!==H.root)H.root.append(box);};
 new MutationObserver(place).observe(H.panel,{attributes:true,attributeFilter:['hidden']});
 const NAME={starting:'Opening the microphone…',listening:'Listening',hearing:'I’m hearing you',writing:'Got it…',thinking:'Thinking…',speaking:'Speaking',muted:'Microphone off',waiting:'Talk paused'};
 function set(s,text){
  state=s;H.root.dataset.live=s==='off'?'':s;if(s==='off')delete H.root.dataset.live;H.panel.toggleAttribute('data-live',s!=='off');box.hidden=s==='off';talk.setAttribute('aria-pressed',String(s!=='off'));
  line.textContent=text||NAME[s]||'';again.hidden=s!=='waiting';mute.hidden=s==='waiting'||s==='starting';mute.innerHTML=muted?OFF:MIC;mute.append(el('span','',muted?'Unmute':'Mute'));mute.setAttribute('aria-pressed',String(muted));face.disabled=!['speaking','thinking'].includes(s);
  mine();body?.look?.();place();
 }
 const on=()=>!['off','waiting'].includes(state),caption=t=>{cap.textContent=t||'';};
 const rest=()=>{if(!on())return;ear?.rest();frames=[];length=0;set(muted?'muted':'listening');clearTimeout(idle);idle=setTimeout(()=>{if(H.session?.on())doze();else finish('I stopped listening after three quiet minutes.');},IDLE);}
 // in a trading session a quiet hour is normal: the microphone goes off, he stays, and it opens again when he speaks up or on a tap
 const hears=v=>{muted=!v;stream?.getAudioTracks().forEach(t=>{t.enabled=v;});box.style.setProperty('--lv','0');};
 function doze(){if(dozing||muted||state!=='listening')return;dozing=true;hears(false);clearTimeout(idle);set('muted','With you, microphone off');caption('I speak up when something happens. Tap Unmute to talk.');};
 // ---- speaking ----
 function hush(){turn++;queue=[];playing=false;clearTimeout(wait);clearTimeout(fill);clearTimeout(hum);saying='';best?.quiet();H.voice()?.quiet();}
 // one sentence, by the studio voice while it is there, else by the device's own
 const rate=()=>H.voice()?.rate?.()||1,fine=()=>best&&!bestOff&&store(OWN)!=='1';
 function out(t,done){
  if(!fine())return H.voice()?.aloud(t,done);
  best.ahead(queue[0],rate());best.speak(t,rate(),ok=>{if(ok!==null){done(ok);return;}bestOff=true;natural();if(!H.voice()?.aloud(t,done))done(false);});return true;
 }
 function next(){
  if(!on())return;const t=queue.shift();
  if(!t){playing=false;saying='';if(H.busy())set('thinking');else if(state==='speaking'){const mine=turn;hum=setTimeout(()=>{if(mine===turn&&state==='speaking')rest();},260);}return;}
  if(state!=='speaking'){ear?.rest();ear?.newVoice();frames=[];set('speaking');}
  const mine=turn;playing=true;saying=t;caption(t);
  const silent=why=>{line.textContent=why;wait=setTimeout(()=>{if(mine===turn)next();},1200+t.length*35);};
  if(!out(t,ok=>{if(mine!==turn)return;if(ok===false)silent('No sound from this browser. Read along');else next();}))silent('No voice on this device. Read along');
 }
 function say(list){clearTimeout(hum);queue.push(...list);if(!playing)next();}
 // every answer the chat writes comes through here while the talk is on
 function reply(text){
  if(!on()||deaf)return;if(dozing){dozing=false;hears(true);}clearTimeout(fill);const all=spoken(text);if(!all.length)return;const b=H.session?.whole(text)?{now:all,rest:[]}:breath(all);last=b.now;left=b.rest;said=(said+' '+b.now.join(' ')).slice(-900);
  const list=left.length?b.now.concat('The rest is on the screen. Say “go on” to hear it.'):b.now;
  if(state==='hearing'||state==='writing'){paused=(paused||[]).concat(list);return;}   // never over the person: said afterwards, or dropped if they moved on
  say(list);
 }
 // ---- hearing: a pause for breath cuts a sentence in two; the halves are put together before anything is answered ----
 async function write(sound){
  try{
   const r=await fetch('/api/ai-tools',{method:'POST',credentials:'same-origin',headers:{'Content-Type':'application/json'},body:JSON.stringify({do:'hear',live:true,audio:sound}),signal:AbortSignal.timeout(20000)}),j=await r.json().catch(()=>null);
   if(r.ok)return {text:String(j?.text||'').trim()};
   return {note:j&&typeof j.error==='string'?j.error:'I couldn’t hear that. Try again.',end:r.status===401||r.status===403};
  }catch{return {note:'The connection dropped for a moment. Say it again.'};}
 }
 async function heard(sound,over){
  const mine=++part,before=halves,now=write(sound);pending++;set('writing');clearTimeout(idle);
  halves=(async()=>{await before;const r=await now;pending--;if(r.text)held=(held+' '+r.text).trim();return r;})();const r=await halves;
  if(!on()||mine!==part||ear?.speaking())return;   // a later half, or one being spoken now, carries it on
  if(r.end){finish(r.note);return;}if(r.note&&!held){if(paused||H.busy())carry();else rest();caption(r.note);return;}
  decide(over);
 }
 // all that was said is written down: answer it, wait for its end, or go on as if nothing had been said
 function decide(over,sure){
  const text=held;clearTimeout(more);
  if(!text){carry();return;}
  if((over||!H.session?.waiting())&&echo(text,said)){held='';if(over&&++own>1)oneWay=true;carry();return;}   // it heard itself: after the second time it no longer listens while it speaks (a tap still stops it)
  if(paused?.length&&nod(text)&&!(paused.length===1&&/\?$/.test(paused[0]))){held='';carry();return;}   // "yeah", "right": they are listening, not taking the word
  if(!sure&&open(text)){set('listening','Go on…');caption('“'+text+'”');more=setTimeout(()=>{if(on()&&held&&!pending&&!ear?.speaking())decide(over,true);},1300);return;}
  held='';note.hidden=true;const added=asked&&(H.busy()||paused)&&thought&&!command(text)?asked+' '+text:text;paused=null;hush();answer(added,turn);
 }
 // back to what was going on before the sound: the rest of an answer, the thinking, or listening
 function carry(){const p=paused;paused=null;if(!on())return;if(p?.length){set(H.busy()?'thinking':'listening');say(p);}else if(H.busy())set('thinking');else rest();}
 // the chat answers one question at a time: the one under way is stopped, and what it says about being stopped is not spoken
 async function free(){if(!H.busy())return;deaf=true;H.stop();for(let i=0;i<160&&H.busy();i++)await new Promise(ok=>setTimeout(ok,50));deaf=false;}
 async function answer(text,mine){
  const c=command(text);caption('“'+text+'”');asked='';
  if(c==='end'){finish('',['Talk soon.']);return;}
  if(c){await free();if(!on()||mine!==turn)return;}
  if(c==='hush'){rest();return;}
  if(c==='again'){if(last.length)say(last);else rest();return;}
  if(c==='slow'||c==='fast'){say([H.voice()?.pace?.(c==='fast'?1:-1)?(c==='fast'?'Okay, a little faster.':'Okay, a little slower.'):'That is as '+(c==='fast'?'fast':'slow')+' as I go.']);return;}
  if(c==='more'&&left.length){const b=breath(left);last=b.now;left=b.rest;said=b.now.join(' ');say(b.now);return;}
  said='';asked=text;set('thinking');
  fill=setTimeout(()=>{if(mine===turn&&state==='thinking'){const w=WAIT[turn%WAIT.length];said+=' '+w;say([w]);}},2600);
  await free();if(!on()||mine!==turn)return;
  try{await H.ask(text);}catch{}
  if(mine===turn){clearTimeout(fill);if(!paused)asked='';}if(on()&&state==='thinking'&&!H.busy()&&!playing&&!queue.length)rest();
 }
 // a soft tick: "I have it", for when the eyes are on the chart
 function tick(){try{const o=ctx.createOscillator(),g=ctx.createGain(),t=ctx.currentTime;o.frequency.setValueAtTime(620,t);o.frequency.exponentialRampToValueAtTime(880,t+.07);g.gain.setValueAtTime(.0001,t);g.gain.exponentialRampToValueAtTime(.035,t+.015);g.gain.exponentialRampToValueAtTime(.0001,t+.09);o.connect(g).connect(ctx.destination);o.start(t);o.stop(t+.1);}catch{}}
 function frame({data}){
  if(!on()||muted)return;level+=(Math.min(1,data.rms*9)-level)*.35;if(state!=='speaking')box.style.setProperty('--lv',level.toFixed(2));
  const over=state==='speaking';if(state==='starting'||(over&&oneWay)){before=[];return;}
  before.push(data.pcm);if(before.length>18)before.shift();
  const e=ear.push(data.rms,over);
  if(e==='start'){
   clearTimeout(more);clearTimeout(idle);
   if(over){const keep=[saying,...queue].filter(Boolean);hush();paused=keep;thought=H.busy();}   // cut in: the pet stops at once, and keeps the rest in case it was only a cough
   else if(state==='thinking')thought=true;   // they add to the question while it is looked up
   frames=before.slice();length=frames.length*FRAME;cutIn=over;set('hearing');return;
  }
  if(!ear.speaking()&&e!=='end')return;
  frames.push(data.pcm);length+=FRAME;
  if(e==='end'||length>=LONGEST){
   const f=frames,ms=ear.voiced();frames=[];length=0;ear.rest();
   if(ms<200){if(pending)set('writing');else if(held)decide(cutIn);else carry();return;}   // a click or a cough
   if(e==='end')tick();heard(wav(f),cutIn);
  }
 }
 // ---- a more natural voice: the free pack, fetched once when asked for and used by itself from then on ----
 async function natural(asks){
  clearInterval(loading);
  // whose voice it is, in plain sight, and the way back to the device's own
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
  if(on()||!H.alive())return;muted=dozing=false;oneWay=false;own=0;part++;halves=null;pending=0;paused=null;asked='';thought=deaf=false;held='';said='';left=[];last=[];queue=[];ear=hearer();note.hidden=false;caption('');set('starting');wear();
  // the voice has to be woken inside the tap itself, or a phone keeps it silent
  bestOff=false;if(!quietly)H.voice()?.wake?.();if(fine()){best.wake();WAIT.concat('Talk soon.').forEach(t=>best.ahead(t,rate()));}
  try{ctx=new (window.AudioContext||window.webkitAudioContext)();const awake=ctx.resume();
   stream=await navigator.mediaDevices.getUserMedia({audio:{echoCancellation:true,noiseSuppression:true,autoGainControl:true,channelCount:1}});await Promise.race([awake,new Promise(ok=>setTimeout(ok,600))]);
   if(state!=='starting'){close();return;}
   if(ctx.state!=='running')throw Error('asleep');
   await ctx.audioWorklet.addModule('/assets/companion-ear.js');if(state!=='starting'){close();return;}
   node=new AudioWorkletNode(ctx,'pet-ear',{numberOfOutputs:1});node.port.onmessage=frame;const none=ctx.createGain();none.gain.value=0;ctx.createMediaStreamSource(stream).connect(node);node.connect(none).connect(ctx.destination);
   stream.getAudioTracks()[0].addEventListener('ended',()=>{if(on())finish('The microphone was disconnected.');});
  }catch(e){
   close();if(quietly){set('waiting');caption('Tap to carry on where we were.');return;}
   set('off');H.status(e?.name==='NotAllowedError'?'The microphone is blocked. Allow it for this site in your browser, then press Talk again.':e?.name==='NotFoundError'?'I found no microphone on this device.':'The microphone could not be opened. Close other apps that use it and try again.');return;
  }
  navigator.wakeLock?.request?.('screen').then(l=>{if(on())lock=l;else l.release();}).catch(()=>{});
  H.session?.lead();natural();if(quietly){rest();return;}
  const h=HELLO[helloAt%HELLO.length],first=helloAt++?'':H.greet?.()||'',list=first?spoken(first).concat('What’s on your mind?'):[h];said=list.join(' ');last=list;say(list);
 }
 function close(){stream?.getTracks().forEach(t=>t.stop());stream=null;if(node){node.port.onmessage=null;node.disconnect();node=null;}ctx?.close().catch(()=>{});ctx=null;lock?.release?.().catch(()=>{});lock=null;}
 function finish(why,words){
  if(state==='off')return;hush();part++;clearTimeout(more);clearInterval(loading);paused=null;close();clearTimeout(idle);muted=false;held='';frames=[];set('off');body?.stop();body=null;caption('');try{sessionStorage.removeItem(KEY);}catch{}
  if(words)out(words[0],()=>{});H.status(why||'Ready');if(!H.panel.hidden)(talk.hidden?H.form:talk).focus?.({preventScroll:true});
 }
 function wear(){   // the same body as the pet's, larger; its drawn body stays where this one cannot be drawn
  if(body||H.root.dataset.petSkin===undefined||!window.AureumMolecule)return;
  try{body=window.AureumMolecule(face,{ink:H.root.dataset.petSkin==='ink',size:132,zoom:1.24,tint:H.tint?.(),read:()=>({mood:state==='thinking'||state==='writing'?'thinking':state==='hearing'?'curious':state==='muted'||state==='waiting'?'sleeping':'idle',quiet:H.root.dataset.petMotion==='quiet'}),lost:()=>{body=null;face.dataset.drawn='';}});if(body)face.dataset.drawn='yes';}catch{body=null;}
 }
 talk.onclick=first.onclick=()=>{if(on())finish();else start();};again.onclick=()=>start();end.onclick=()=>finish();
 mute.onclick=()=>{dozing=false;hears(muted);if(['listening','hearing','muted'].includes(state))rest();else set(state);};
 face.onclick=async()=>{if(!['speaking','thinking'].includes(state))return;hush();asked='';paused=null;if(H.busy())await free();if(on())rest();};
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
  offer(can){const ok=!!(can&&can.hear&&navigator.mediaDevices?.getUserMedia&&window.AudioWorkletNode);talk.hidden=first.hidden=!ok;H.form.toggleAttribute('data-talk',ok);H.panel.toggleAttribute('data-talk',ok);if(ok&&can.say&&!best)best=studio(H.root.dataset.companion||'pet',WAIT.concat('Talk soon.','How is this?'));},
  on,reply,resume,mine,tell(t){if(on()&&['listening','speaking'].includes(state))reply(t);},end:()=>finish(),dispose(){removeEventListener('pagehide',away);removeEventListener('keydown',esc,true);finish();best?.close();box.remove();}
 };
}
root.AureumCompanionLive={mount,...pure};
})(typeof window!=='undefined'?window:globalThis);

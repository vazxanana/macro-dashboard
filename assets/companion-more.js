/* The companion's further tools (25 Dec 2026, owner: "do all"): speak instead of typing, a chart picture, search by meaning, why a market moved, and
   an answer from this computer's own AI when the desk's cannot be reached. Mounted by assets/global-companion.js for the accounts that have the
   companion; the server (api/ai-tools.js) checks the account again and counts every use. Nothing here places, changes or closes a trade. */
(function(root){
'use strict';
const FIND=/^(?:please )?(?:search the desk(?: for)?|(?:find|search(?: for)?|look for|look up|procur[ae]r?|encontr[ae]r?)(?: me)? (?:(?:the|a|an|any|my|o|a|um|uma|os|as) )?(?:stud(?:y|ies)|documents?|docs?|notes?|pages?|research|estudos?|documentos?|notas?|p[áa]ginas?)(?: (?:about|on|for|with|sobre|de))?|search(?: for)?|look up) (.{2,200})$/i;
const NOTFIND=/^(?:find|search|look)\b.*\b(?:markets?|setups?|levels?|trades?|entr(?:y|ies))\b.*\b(?:where|with|above|below|now)\b/i;
const LOOK=/^(?:please )?(?:look at|read|describe|what do you see (?:on|in)|v[êe]|olha para|descreve) (?:this |my |the |o |este |meu )*(?:chart|picture|gr[áa]fico|imagem)[?!. ]*$/i;
const WHY=/^(?:why (?:did|is|has|was)|what (?:moved|made)|porque(?: é que)?|por que) (?:the |o |a )?(.+?) (?:just )?(?:move|moved|moving|rise|rising|risen|rose|fall|falling|fallen|fell|drop|dropped|dropping|jump|jumped|spike|spiked|up|down|subiu|desceu|caiu|mexeu|a subir|a descer|a cair)\b.*$/i;
const MOVED=/^what (?:just )?(?:moved|pushed|drove) (?:the )?(.+?)(?: (?:up|down|higher|lower|today|just now))*[?!. ]*$/i;
const plain=(t)=>String(t||'').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g,'');
function match(q){
 const t=String(q||'').trim();if(LOOK.test(t))return {do:'see'};
 const w=WHY.exec(t)||MOVED.exec(t);if(w)return {do:'why',about:w[1].replace(/ (?:price|prices)$/i,'')};
 const f=!NOTFIND.test(t)&&FIND.exec(t);return f?{do:'find',q:f[1].replace(/[?!. ]+$/,'')}:null;
}
// the reader's own journal is searched here, on the device: its words are never sent
function inJournal(entries,q){
 const W=plain(q).match(/[a-z0-9]{3,}/g)||[];if(!W.length)return [];
 return (entries||[]).map(e=>{const t=plain([e.symbol,e.setup,e.note,e.notes,e.lesson,...(e.tags||[])].filter(x=>typeof x==='string').join(' '));return {e,n:W.filter(w=>t.includes(w)).length};}).filter(x=>x.n===W.length)
  .sort((a,b)=>String(b.e.closedAt||'').localeCompare(String(a.e.closedAt||''))).slice(0,3).map(x=>x.e);
}
// the candle that moved most, of the ones given
const biggest=(bars)=>bars.reduce((a,b)=>Math.abs(b.close/b.open-1)>Math.abs(a.close/a.open-1)?b:a);
const pure={match,inJournal,biggest};
if(typeof module==='object'&&module.exports){module.exports=pure;return;}

async function call(body,ms=60000){
 const r=await fetch('/api/ai-tools',{method:'POST',credentials:'same-origin',headers:{'Content-Type':'application/json'},body:JSON.stringify(body),signal:AbortSignal.timeout(ms)}).catch(()=>null);
 if(!r)throw Error('That took too long. Try again.');const j=await r.json().catch(()=>null);if(!r.ok||!j)throw Error(j&&typeof j.error==='string'?j.error.slice(0,200):'It could not be reached. Try again.');return j;
}
const b64=(blob)=>new Promise((ok,no)=>{const f=new FileReader();f.onload=()=>ok(String(f.result));f.onerror=no;f.readAsDataURL(blob);});
const el=(tag,cls,text)=>{const e=document.createElement(tag);if(cls)e.className=cls;if(text!=null)e.textContent=text;return e;};
async function shrink(source){   // at most 1400 px wide, on the device; the picture's own data (place, camera) is not carried over
 const img=source instanceof HTMLCanvasElement?source:await createImageBitmap(source),w=img.width,h=img.height,k=Math.min(1,1400/w,1400/h),c=document.createElement('canvas');
 c.width=Math.max(1,Math.round(w*k));c.height=Math.max(1,Math.round(h*k));const g=c.getContext('2d');g.fillStyle='#fff';g.fillRect(0,0,c.width,c.height);g.drawImage(img,0,0,c.width,c.height);return c.toDataURL('image/jpeg',.82);
}

function mount(H){
 let can={},rec=null,stopTimer=0,local=null;const say=(t)=>{H.status.textContent=t;};
 // ---- speak ----
 const mic=el('button','ac-mic');mic.type='button';mic.hidden=true;mic.title='Speak';mic.setAttribute('aria-label','Speak your question');mic.setAttribute('aria-pressed','false');
 const pic=el('button','ac-pic');pic.type='button';pic.hidden=true;pic.title='Show me a chart picture';pic.setAttribute('aria-label','Show a chart picture');
 const file=el('input');file.type='file';file.accept='image/png,image/jpeg,image/webp';file.hidden=true;
 H.input.after(pic,mic);H.form.append(file);
 function micOff(){clearTimeout(stopTimer);mic.setAttribute('aria-pressed','false');mic.setAttribute('aria-label','Speak your question');}
 async function record(){
  if(rec){rec.stop();return;}if(H.busy())return;
  let stream;try{stream=await navigator.mediaDevices.getUserMedia({audio:true});}catch{say('The microphone is blocked. Allow it for this site in your browser, then try again.');return;}
  const type=['audio/webm;codecs=opus','audio/mp4','audio/ogg;codecs=opus'].find(t=>MediaRecorder.isTypeSupported(t)),parts=[];
  try{rec=new MediaRecorder(stream,{...(type?{mimeType:type}:{}),audioBitsPerSecond:48000});}catch{stream.getTracks().forEach(t=>t.stop());say('This browser cannot record sound.');return;}
  rec.ondataavailable=e=>{if(e.data.size)parts.push(e.data);};
  rec.onstop=async()=>{
   stream.getTracks().forEach(t=>t.stop());const kept=!rec.dropped;rec=null;micOff();if(!kept||!H.alive())return;
   mic.disabled=true;say('Writing down what you said…');
   try{const j=await call({do:'hear',audio:(await b64(new Blob(parts))).split(',')[1]||''},40000);if(!H.alive())return;
    if(j.text){const had=H.input.value.trim();H.input.value=(had?had+' ':'')+j.text;H.input.dispatchEvent(new Event('input',{bubbles:true}));say('Check the words, then send.');H.input.focus({preventScroll:true});}else say(j.note||'I didn’t hear any words.');
   }catch(e){if(H.alive())say(e.message);}finally{mic.disabled=false;}
  };
  rec.start();mic.setAttribute('aria-pressed','true');mic.setAttribute('aria-label','Stop and write it down');say('Listening. Press again when you are done (up to a minute).');stopTimer=setTimeout(()=>{if(rec)rec.stop();},58000);
 }
 mic.onclick=record;const drop=()=>{if(rec){rec.dropped=true;rec.stop();}};addEventListener('pagehide',drop);
 // ---- a chart picture ----
 async function see(source,question,chart){
  // words typed with a picture are checked on this computer first (assets/saturn-talk.js)
  const talk=window.AureumSaturnTalk;if(H.alive()&&question&&talk?.distress(question)){H.said(question);H.reply(talk.create().support(question));return;}
  if(H.busy()||!H.alive())return;H.said(question||'What do you see on this chart?');H.working(true);say('Looking at the chart…');
  try{const j=await call({do:'see',image:await shrink(source),question:question||'',...(chart?{chart}:{})});if(!H.alive())return;
   if(j.care){H.reply(j.care);return;}
   const head=[j.market,j.timeframe].filter(Boolean).join(', ');
   H.reply((head?head+(j.direction!=='unclear'?': '+(j.direction==='sideways'?'going sideways':'leaning '+j.direction)+' on this picture':'')+'.\n':'')+j.seen.map(x=>'• '+x).join('\n')+(j.unsure?'\nNot sure about: '+j.unsure:'')+'\n'+(j.measured?'A description, not advice. Prices were checked against the chart’s own range.':'A description, not advice. Prices are read from the picture and can be misread: check them on the chart.'));
  }catch(e){if(H.alive())H.reply(e.message);}finally{if(H.alive()){say('Ready');H.working(false);H.latest();}}
 }
 const own=()=>window.AureumPageCompanion?.picture?.()||null;
 function choose(){file.value='';file.click();}
 pic.onclick=()=>{const shot=own();if(!shot){choose();return;}const q=H.input.value.trim();H.input.value='';see(shot.canvas,q,shot.chart);};
 file.onchange=()=>{const f=file.files[0],q=H.input.value.trim();if(!f)return;if(f.size>15e6){say('That picture is too large. Up to 15 MB works.');return;}H.input.value='';see(f,q);};
 H.input.addEventListener('paste',e=>{const f=can.see&&[...(e.clipboardData?.files||[])].find(x=>/^image\/(?:png|jpeg|webp)$/.test(x.type));if(!f)return;e.preventDefault();const q=H.input.value.trim();H.input.value='';see(f,q);});
 // ---- search ----
 const KIND={study:'Study',macro:'Macro document',page:'Page'};
 async function find(q){
  const [r,mine]=await Promise.allSettled([call({do:'find',q}),fetch('/api/trade-journal',{credentials:'same-origin',signal:AbortSignal.timeout(10000)}).then(x=>x.ok?x.json():null)]);
  if(r.status==='rejected')return {text:r.reason.message};
  const hits=r.value.hits||[],notes=inJournal(mine.status==='fulfilled'&&mine.value?mine.value.entries:[],q);if(!hits.length&&!notes.length)return {text:'I found nothing about “'+q+'” in the studies, the macro library or your journal.'};
  return {text:'Closest to “'+q+'”:',links:[...hits.map(h=>({label:h.title,note:(KIND[h.kind]||'')+(h.note?' · '+h.note:''),url:h.url})),...notes.map(n=>({label:(n.symbol||'Trade')+(n.setup?', '+n.setup:''),note:'Your journal'+(n.closedAt?' · '+new Date(n.closedAt).toLocaleDateString('en-GB',{day:'numeric',month:'short',year:'numeric'}):''),url:'/#journal'}))]};
 }
 // ---- why it moved: the hour of the last day that moved most, and what came out around it ----
 async function why(about){
  const k=window.AureumPetDesk?.marketIn?.(about.toLowerCase())||null;if(!k)return null;
  const bars=(await H.candles(k,'1h',24)||[]).filter(b=>b&&b.open>0&&Number.isFinite(b.close));if(bars.length<3)return {text:'I couldn’t read that market’s candles just now. Try again in a moment.'};
  const b=biggest(bars),pct=100*(b.close/b.open-1),name=window.AureumPetDesk?.called?.(k)||k.toUpperCase(),at=new Date(b.time*1000),hour=at.toLocaleString('en-GB',{weekday:'short',hour:'2-digit',minute:'2-digit'});
  const j=await call({do:'why',k,label:name,from:b.time,to:b.time+3600,pct});const items=j.items||[];
  return {text:name+'’s biggest hour of the last 24 candles began '+hour+' (your time): '+(pct>=0?'up ':'down ')+Math.abs(pct).toFixed(2)+'%.\n'+(j.text?j.text:items.length?'What came out around it:':'I have no release or headline on file around that hour, so I can’t say.')+(items.length?'\nThe timing fits; that does not prove a cause.':''),
   links:items.slice(0,5).map((x,i)=>({label:x.text,note:(x.kind==='release'?'Release':x.src||'Headline')+' · '+new Date(x.t*1000).toLocaleTimeString('en-GB',{hour:'2-digit',minute:'2-digit'})+((j.picks||[]).includes(i+1)?' · may relate':''),url:x.url}))};
 }
 async function ask(q){
  const m=match(q);if(!m)return false;await open();if(!can.find)return false;
  if(m.do==='see'){if(!can.see)return false;const shot=own();if(shot)see(shot.canvas,'',shot.chart);else{H.said(q);H.reply('Show me the picture: press the picture button beside the box, or paste one into it.');}return true;}
  if(m.do==='why'&&!window.AureumPetDesk?.marketIn?.(m.about.toLowerCase()))return false;
  H.said(q);H.working(true);say(m.do==='find'?'Searching…':'Looking at what came out…');let r;
  try{r=m.do==='find'?await find(m.q):await why(m.about);}catch(e){r={text:e.message};}
  if(!H.alive())return true;const row=H.reply(r.text);
  if(r.links?.length&&row){const box=el('div','ac-links');for(const x of r.links){const a=el(x.url?'a':'div');if(x.url){a.href=x.url;if(/^https:/.test(x.url)){a.target='_blank';a.rel='noopener noreferrer';}}a.append(el('b','',x.label),el('small','',x.note));box.append(a);}row.append(box);H.latest();}
  say('Ready');H.working(false);H.latest();return true;
 }
 // ---- this computer's own AI (Chrome's built-in one): plain talk only, when the desk's AI cannot answer. Nothing leaves the computer ----
 const LM=()=>(typeof LanguageModel!=='undefined'?LanguageModel:null),OPT={expectedInputs:[{type:'text',languages:['en']}],expectedOutputs:[{type:'text',languages:['en']}]};
 const SYS='You are a friendly companion on a trading desk website. Answer in two or three short plain sentences. You have no market data: never state a price, a date, a figure or news, and say so when asked for one. Never advise buying or selling. If the message suggests any risk of suicide or self-harm, however indirect, reply only with warm support and crisis help: Samaritans 116 123 (UK and Ireland), otherwise the local emergency number or a crisis line, and nothing about trading.';
 async function ready(){try{return LM()?await LM().availability(OPT):'unavailable';}catch{return 'unavailable';}}
 async function fallback(q,signal){
  if(await ready()!=='available'||signal?.aborted)return '';
  let s;
  try{s=await LM().create({...OPT,signal,initialPrompts:[{role:'system',content:SYS}]});if(signal?.aborted)return '';const t=String(await s.prompt(String(q).slice(0,1000),{signal:signal||AbortSignal.timeout(3500)})).replace(/\s+/g,' ').trim();
   if(/116 ?123/.test(t))return t.slice(0,700);return !t||/\d/.test(t)||/\b(?:buy|sell) (?:now|here|it)\b/i.test(t)?'':t.slice(0,700)+'\nAnswered by this computer’s own AI, without the desk’s data.';}catch{return '';}finally{try{s?.destroy();}catch{}}
 }
 async function localRow(){
  const a=await ready();if(!H.alive()||a==='unavailable')return;local=el('div','ac-local-ai');const b=el('button','',a==='available'?'This computer’s AI is ready as a backup':'Set up this computer’s own AI as a backup'),n=el('small','',a==='available'?'It answers small talk when the desk’s AI is resting. Nothing leaves this computer.':'Your browser downloads it once, several gigabytes. Nothing you type to it leaves this computer.');
  b.type='button';b.disabled=a==='available';b.onclick=async()=>{b.disabled=true;n.textContent='Downloading. You can keep working; leave this page open.';try{const s=await LM().create({...OPT,monitor(m){m.addEventListener('downloadprogress',e=>{n.textContent='Downloading: '+Math.round(e.loaded*100)+'%';});}});s.destroy();b.textContent='This computer’s AI is ready as a backup';n.textContent='It answers small talk when the desk’s AI is resting.';}catch{b.disabled=false;n.textContent='It could not be set up. The computer may not have enough free space or memory.';}};
  local.append(b,n);H.tools.append(local);
 }
 // asked when the companion is first opened, not on every page load; a failed read is tried again at the next opening
 let asked=null;
 function open(){return asked||(asked=fetch('/api/ai-tools',{credentials:'same-origin',cache:'no-store',signal:AbortSignal.timeout(8000)}).then(r=>r.ok?r.json():{}).then(j=>{if(!H.alive())return;can=j||{};mic.hidden=!(can.hear&&navigator.mediaDevices?.getUserMedia&&window.MediaRecorder);pic.hidden=!can.see;H.can?.(can);}).catch(()=>{asked=null;}));}
 localRow();
 return {ask,open,fallback,stop(){drop();removeEventListener('pagehide',drop);}};
}
root.AureumCompanionMore={mount,...pure};
})(typeof window!=='undefined'?window:globalThis);

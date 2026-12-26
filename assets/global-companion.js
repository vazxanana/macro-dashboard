/* Global private companion. Page adapters expose only reviewed display actions. */
(function(){
'use strict';
if(window.AureumGlobalCompanion)return;window.AureumGlobalCompanion=true;
const route=location.pathname.replace(/\/+$/,'')||'/';
if(/\/(?:tester(?:\.html)?|offline\.html|404\.html)$/.test(route)||!/^https?:$/.test(location.protocol)||/github\.io$/.test(location.hostname))return;
const pages={'/':'Equinox','/index.html':'Equinox','/equinox':'Equinox','/market-structure.html':'Equinox','/pro':'X Charts','/charts':'X Charts','/charts-pro.html':'X Charts','/macro':'Macro Desk','/macro-desk':'Macro Desk','/macro-desk.html':'Macro Desk','/markets':'Markets','/markets.html':'Markets','/live':'Live','/live.html':'Live','/toolbox':'Toolbox','/toolbox.html':'Toolbox','/edge-lab.html':'Edge Lab','/backtest':'Chronos','/backtest.html':'Chronos'};
const destinations=new Set(['/','/tester','/pro','/equinox','/macro-desk','/markets','/live','/edge-lab.html','/backtest','/toolbox']);
const navigation=Object.freeze({
 astraea:'/tester',tester:'/tester','x charts':'/pro','charts pro':'/pro',charts:'/pro','macro desk':'/macro-desk',macro:'/macro-desk',
 markets:'/markets',chronostrade:'/backtest',chronos:'/backtest',home:'/',dashboard:'/',equinox:'/equinox','edge lab':'/edge-lab.html',live:'/live',toolbox:'/toolbox',calculators:'/toolbox',calculator:'/toolbox'
});
function linkAllows(target){
 return Array.from(document.querySelectorAll('header.top nav.hdr-sw a[href],.mx-context-nav a[href]')).some(a=>{
  if(a.origin!==location.origin||a.pathname!==target||a.closest('[hidden]'))return false;
  const nav=a.closest('nav.mx-sections'),toggle=nav?.previousElementSibling;
  if(a.getClientRects().length&&getComputedStyle(a).visibility==='visible')return true;
  return !!(toggle?.matches('button.mx-sections-toggle[aria-expanded="false"]')&&
   toggle.getAttribute('aria-controls')===nav.id&&toggle.getClientRects().length&&getComputedStyle(toggle).visibility==='visible');
 });
}
function displayContext(raw){
 const out={};
 for(const k of ['page','market','frame','section','quote'])if(typeof raw[k]==='string'&&raw[k].trim())out[k]=raw[k].trim().slice(0,k==='quote'?300:100);
 for(const k of ['layout','activeChart'])if(Number.isInteger(raw[k])&&raw[k]>=1&&raw[k]<=4)out[k]=raw[k];
 if(typeof raw.ready==='boolean')out.ready=raw.ready;
 if(Array.isArray(raw.indicators))out.indicators=raw.indicators.filter(x=>typeof x==='string').slice(0,12).map(x=>x.slice(0,25));
 if(Array.isArray(raw.capabilities))out.capabilities=raw.capabilities.filter(x=>typeof x==='string').slice(0,12).map(x=>x.slice(0,100));
 return out;
}
function element(tag,cls,text){const e=document.createElement(tag);if(cls)e.className=cls;if(text!=null)e.textContent=text;return e;}
// a price as a card: the number, the day's change and where it stands in the day's range. The sentence itself stays for a screen reader
function priceCard(q){
 const n=v=>+v.replace(/,/g,''),card=element('p','ac-price'),face=element('span','ac-price-face'),top=element('span','ac-price-top');
 card.append(element('span','ac-spoken',q[0].slice(0,q[0].length-q[7].length).trim()+' '),face);face.setAttribute('aria-hidden','true');
 top.append(element('i','',q[1]),element('b','',q[2]),element('em',q[3]==='up'?'ac-up':'ac-down',(q[3]==='up'?'+':'−')+q[4]+'%'));face.append(top);
 const lo=q[5]&&n(q[5]),hi=q[6]&&n(q[6]),at=n(q[2]);
 if(hi>lo){const bar=element('span','ac-price-bar'),ends=element('span','ac-price-ends');bar.style.setProperty('--at',(Math.min(1,Math.max(0,(at-lo)/(hi-lo)))*100).toFixed(1)+'%');ends.append(element('i','',q[5]),element('i','','today’s range'),element('i','',q[6]));face.append(bar,ends);}
 return card;
}
// one line drawing a quick command (24 × 24)
const ICONS={'Brief me':'M5 5h14M5 10h14M5 15h9M5 20h6','Get ready':'M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18ZM12 16a4 4 0 1 0 0-8 4 4 0 0 0 0 8Z','Gold ready':'M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18ZM12 16a4 4 0 1 0 0-8 4 4 0 0 0 0 8Z','Chart layout':'M4 5h16v14H4zM12 5v14','Latest backtest':'M4 12a8 8 0 1 0 3-6.2M4 4v4h4M12 8v4l3 2','Next idea':'M9 18h6M10 21h4M12 3a6 6 0 0 0-3.5 10.9V15h7v-1.1A6 6 0 0 0 12 3Z','Review chart backtest':'M4 19V5M4 19h16M8 15l4-5 3 3 5-7','Open trades':'M7 20V9M7 4v2M5 6h4v7H5zM17 20v-4M17 4v3M15 7h4v9h-4z','Today':'M4 6h16v14H4zM4 11h16M8 3v4M16 3v4','Astraea':'M12 3l2.2 6.8L21 12l-6.8 2.2L12 21l-2.2-6.8L3 12l6.8-2.2z','X Charts':'M4 19V5M4 19h16M8 15l4-5 3 3 5-7','Macro Desk':'M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18ZM3 12h18M12 3c3 3 3 15 0 18M12 3c-3 3-3 15 0 18'};
function drawIcon(b){
 const d=ICONS[b.textContent];if(!d)return;const ns='http://www.w3.org/2000/svg',svg=document.createElementNS(ns,'svg'),p=document.createElementNS(ns,'path');
 svg.setAttribute('viewBox','0 0 24 24');svg.setAttribute('aria-hidden','true');p.setAttribute('d',d);svg.append(p);b.prepend(svg);
}
// a desk answer laid out to be read at a glance: list rows, Buy / Sell tags, results in green or red. Text nodes only.
function layOut(body,text){
 body.textContent='';
 String(text).split('\n').forEach(line=>{
  if(!line)return;
  const quote=/^([A-Z][^.]{0,40}?) is ([\d,.]+), (up|down) ([\d.]+)% on the previous day’s close\.(?: Today’s range so far ([\d,.]+) – ([\d,.]+)\.)?\s*(.*)$/.exec(line);
  if(quote){body.append(priceCard(quote));if(quote[7])body.append(element('p','ac-line ac-fine',quote[7]));return;}
  const item=line.startsWith('• '),row=element('p',item?'ac-row':/:$/.test(line)?'ac-lead':'ac-line');
  (item?line.slice(2):line).split(/([+−]\d+\.\d\dR|^(?:Buy|Sell) |\b\d+\.\d\d lots\b)/).forEach(part=>{
   if(!part)return;
   const kind=/^[+−][\d.]+R$/.test(part)?(part[0]==='+'?'up':'down'):part==='Buy '?'buy':part==='Sell '?'sell':/ lots$/.test(part)?'big':'';
   row.append(kind?element('b','ac-'+kind,part):document.createTextNode(part));
  });
  body.append(row);
 });
}
async function api(body,signal){
 const controller=signal?null:new AbortController();
 const timeout=controller?setTimeout(()=>controller.abort(),16000):null;
 try{
  const r=await fetch('/api/tester',{method:'POST',credentials:'same-origin',headers:{'Content-Type':'application/json'},body:JSON.stringify(body),signal:signal||controller.signal});
  if(r.status===401||r.status===403)throw Error('Session no longer available. Reload and sign in again.');
  const j=await r.json().catch(()=>null);
  if(!j||typeof j!=='object'||Array.isArray(j))throw Error('Assistant service returned an unexpected response. Try again.');
  if(!r.ok)throw Error(typeof j.error==='string'?j.error.slice(0,200):'Assistant unavailable. Try again.');
  return j;
 }catch(e){if(controller?.signal.aborted)throw Error('Private workspace request timed out. Check the saved conversation before sending again.');throw e;}
 finally{clearTimeout(timeout);}
}
async function start(){
 if(document.getElementById('aureumCompanion')||document.getElementById('hyperionPanel'))return;
 let who;try{if(window.MX_ME)who=await window.MX_ME;else{const r=await fetch('/api/me',{credentials:'same-origin',cache:'no-store'});if(!r.ok)return;who=(await r.json()).account;}}catch{return;}
 const member=!!who&&!['owner','macro','fred'].includes(who.u);   // a member the owner switched the AI companion on for (25 Dec 2026): questions only, no saved chats
 if(!who||(member&&who.perms?.ai!==true)||!window.AureumCompanionAvatar)return;
 const own=who.u==='owner'||who.role==='owner';   // the owner, or an account with full access (api/_accounts.js)
 const name=who.u==='fred'?'Atassa':who.u==='owner'?'Saturn':'Hyperion',root=element('aside');root.id='aureumCompanion';root.dataset.companion=name.toLowerCase();root.setAttribute('aria-label',name+' workspace companion');
 const pet=element('button','ac-pet');pet.type='button';pet.innerHTML=window.AureumCompanionAvatar.make(who.u==='fred'?'atassa':who.u==='owner');pet.setAttribute('aria-label','Open '+name+' assistant');pet.setAttribute('aria-expanded','false');
 const panel=element('section','ac-console');panel.id='ac-console';panel.hidden=true;pet.setAttribute('aria-controls',panel.id);
 const head=element('header','ac-head'),title=element('div'),close=element('button','','Minimise');close.type='button';title.append(element('strong','',name));close.title='Minimise';head.append(title,close);
 const chat=element('section','ac-chat-view');chat.id='ac-chat-view';chat.setAttribute('aria-label','Chat');
 const ctx=element('div','ac-context'),log=element('div','ac-log');log.setAttribute('role','log');log.setAttribute('aria-label','Conversation');
 const status=element('div','ac-status','Ready');status.setAttribute('role','status');
 const feedback=element('div','ac-chat-feedback'),restore=element('button','ac-restore','Restore prompt');
 restore.type='button';restore.hidden=true;feedback.append(status,restore);
 let failedPrompt='',restoredPrompt=false;
 function clearRecovery(){failedPrompt='';restoredPrompt=false;restore.hidden=true;}
 function offerRecovery(q){failedPrompt=q;restoredPrompt=false;restore.hidden=false;}
 restore.onclick=()=>{
  if(!failedPrompt||busy||disposed||!identityReady)return;
  if(input.value.trim()&&input.value.trim()!==failedPrompt){
   status.textContent='Unsent text is already in the box. Keep a copy before restoring another prompt.';
   input.focus({preventScroll:true});return;
  }
  input.value=failedPrompt;restoredPrompt=true;restore.hidden=true;status.textContent='Prompt restored. Edit it or send when ready.';
  input.focus({preventScroll:true});
 };

 const jump=element('button','ac-jump','Jump to latest');jump.type='button';jump.hidden=true;
 const copy=element('button','ac-copy','Copy latest reply');copy.type='button';copy.disabled=true;
 const localLabel=element('label','ac-local-mode'),localOnly=element('input');localOnly.type='checkbox';
 localLabel.append(localOnly,document.createTextNode(' On this page only (no planner)'));
 const options=element('details','ac-chat-options'),summary=element('summary','','Tools & settings');
 const conversationTools=element('div','ac-conversation-tools');conversationTools.append(copy,localLabel);summary.title='Tools & settings';options.append(summary,conversationTools);
 const privateChat=element('input');privateChat.type='checkbox';privateChat.checked=member||own;
 if(who.u!=='owner'){
  const label=element('label','ac-local-mode');
  label.append(privateChat,document.createTextNode(own?' Let the desk’s free AI answer what I can’t (your message and this talk are sent)':' Let the desk’s free AI answer what I can’t (only your current message is sent)'));
  conversationTools.append(label);
 }
 function closeResearchTools(){const research=conversationTools.querySelector('.ac-research[open]');if(research)research.open=false;}
 chat.addEventListener('pointerdown',()=>{if(options.open)options.open=false;});
 options.addEventListener('toggle',()=>{if(!options.open)closeResearchTools();});
 // one slim header: who it is, what it is looking at, the settings and the way out (24 Dec 2026)
 title.append(ctx);close.before(options);
 // before the first word: a greeting in the talk's empty place, in the reader's own hour. Never part of the conversation
 const hour=new Date().getHours(),hello=element('div','ac-hello');const self=element('span','ac-self');self.setAttribute('aria-hidden','true');self.innerHTML=window.AureumCompanionAvatar.make(who.u==='fred'?'atassa':who.u==='owner');
 hello.append(self,element('b','',hour<5?'Still up?':hour<12?'Good morning':hour<18?'Good afternoon':'Good evening'),element('p','',member?'Ask me about a market. What I can’t answer from the desk goes to a free AI service: only that message, never your trades. You can switch that off under Tools & settings.':'Tell me how it is going, or ask me about a market.'));
 const shortcuts=element('div','ac-shortcuts'),form=element('form'),input=element('textarea'),submit=element('button','','Send ↑'),stop=element('button','ac-stop','Stop planning'),more=element('button','ac-more','Quick commands');
 input.maxLength=2000;input.required=true;input.placeholder='Talk to me, or ask';input.setAttribute('aria-label','Ask '+name);submit.type='submit';stop.type='button';stop.hidden=true;form.append(more,input,submit,stop);
 // the quick commands stand open until the talk starts; afterwards this button brings them back
 more.type='button';more.title='Quick commands';more.setAttribute('aria-expanded','false');
 more.onclick=()=>{const on=more.getAttribute('aria-expanded')!=='true';more.setAttribute('aria-expanded',String(on));panel.dataset.commands=String(on);};
 // "Ready" says nothing a reader needs: the line shows only when it has something to say
 const quiet=()=>{feedback.dataset.quiet=String(restore.hidden&&/^(?:Ready|Doing it…|Reading the desk…|Planning…)$/.test(status.textContent));};
 quiet();const quietly=new MutationObserver(quiet);quietly.observe(feedback,{childList:true,subtree:true,characterData:true,attributes:true,attributeFilter:['hidden']});
 let extra=null,live=null,session=null,busy=false,lastDesk=null,talked=[],history=[],lastTask='',latestReply='',moods=null,vault=null,planning=null,identityReady=true,disposed=false;
 const nearLatest=()=>log.scrollHeight-log.scrollTop-log.clientHeight<45;
 const scrollLatest=()=>{log.scrollTop=log.scrollHeight;jump.hidden=true;};
 const refreshJump=()=>{jump.hidden=nearLatest();};
 jump.onclick=()=>{scrollLatest();log.focus({preventScroll:true});};
 log.tabIndex=0;log.addEventListener('scroll',refreshJump);
 copy.onclick=async()=>{if(!latestReply||disposed||!identityReady)return;try{await navigator.clipboard.writeText(latestReply);status.textContent='Latest reply copied';}
 catch{status.textContent='Clipboard unavailable. Select the reply text to copy it.';}};
 localOnly.onchange=()=>{status.textContent=localOnly.checked?'On this page only. Unsupported requests will not contact the planner.':'Planner available for supported requests.';};
 const brain=who.u==='owner'?window.AureumPetTasks?.brain?.(who.u,()=>localStorage,()=>sessionStorage,()=>Date.now()):null;
 // Results live outside the transcript, planner, saved turns and text-to-speech.
 const reading=element('section','ac-review-box');reading.hidden=true;
 reading.setAttribute('aria-label','Private Library results');reading.setAttribute('aria-live','polite');
 reading.style.cssText='max-height:32vh;overflow:auto;overflow-wrap:anywhere;white-space:pre-wrap;min-width:0';
 const reader=brain&&window.AureumPetTasks.sourceReader?.({
  resolve:subject=>brain.referenceSubject?.(subject,chartPage&&context(false).market),
  lookup:api,clock:Date.now,storage:()=>localStorage,allowed:()=>identityReady&&!disposed&&!localOnly.checked,
  paint(data){
   reading.replaceChildren();reading.hidden=!data;if(!data)return;
   const close=element('button','','Dismiss');close.type='button';close.onclick=()=>reader.reset();
   reading.append(close,element('strong','',data.status));
   for(const [action,label] of [[data.undoTerm,'Undo learning'],[data.retry,'Retry with new meaning']]){
    if(!action)continue;
    const button=element('button','',label);button.type='button';button.onclick=action;reading.append(button);
   }
   for(const option of [...(data.options||[]),...(data.controls||[])]){
    const button=element('button','',option.label);button.type='button';button.onclick=option.run;reading.append(button);
   }
   if(data.mute||data.undo){
    const feedback=element('button','',data.mute?'Pause this topic on this page':'Undo pause');
    feedback.type='button';feedback.onclick=data.mute||data.undo;reading.append(feedback);
   }
   for(const row of data.rows){
    const article=element('article','ac-vault-file'),details=element('details');
    details.append(element('summary','',row.clipped?'View context (first 1,400 characters)':'View context'),element('p','',row.excerpt));
    article.append(element('small','',row.file+' • passage starts at character '+row.quoteOffset+(row.partial?' • partial match':'')),element('p','',row.quote),details);
    if(row.comparison)article.append(element('strong','',row.comparison));
    if(row.missing?.length)article.append(element('small','','Missing search terms — '+row.missing.join(', ')));
    if(row.also?.length)article.append(element('small','','Same passage also found in '+row.also.join(' · ')));
    reading.append(article);
   }
  }
 });
 localOnly.addEventListener('change',()=>reader?.reset());
 const greetingHeading=hello.querySelector('b'),defaultGreeting=greetingHeading.textContent;
 function refreshGreeting(){if(brain?.greeting)greetingHeading.textContent=brain.greeting(defaultGreeting);}
 refreshGreeting();
 function resetConversation(){reader?.reset();brain?.remember(null);lastDesk=null;talked=[];try{sessionStorage.removeItem(talkKey);}catch{}moods?.voice?.reset();clearRecovery();history=[];log.replaceChildren();lastTask='';latestReply='';copy.disabled=true;refreshJump();}
 stop.onclick=()=>planning?.abort();
 async function getPlan(payload){
  const controller=new AbortController();planning=controller;stop.hidden=false;
  let timedOut=false;
  const timer=setTimeout(()=>{timedOut=true;controller.abort();},30000);
  try{
   const plan=await api(payload,controller.signal);
   if(controller.signal.aborted)throw Error('Planning stopped');
   return plan;
  }catch(error){
   if(!controller.signal.aborted)throw error;
   if(timedOut)throw Error('Planning timed out. No workspace actions were applied.');
   return null;
  }finally{clearTimeout(timer);planning=null;stop.hidden=true;}
 }
 // Per-tab, account-scoped continuity. No code or account records are stored here.
 const key='aureum-companion-dialog-v1:'+who.u;
 // the talk itself: what was typed to the companion in conversation and what it answered. In this tab only, for an hour; never a desk figure
 const talkKey='aureum.pet.talk.v1:'+who.u;
 try{const t=JSON.parse(sessionStorage.getItem(talkKey)||'null');if(t&&Date.now()-t.at<36e5&&Array.isArray(t.turns))talked=t.turns.filter(x=>x&&['user','pet'].includes(x.role)&&typeof x.text==='string').slice(-10);}catch{}
 const keepTalk=(q,r)=>{talked=talked.concat({role:'user',text:q.slice(0,500)},{role:'pet',text:r.slice(0,500)}).slice(-10);try{sessionStorage.setItem(talkKey,JSON.stringify({at:Date.now(),turns:talked}));}catch{}};
 try{const stored=JSON.parse(sessionStorage.getItem(key)||'[]');if(Array.isArray(stored))history=stored.filter(x=>x&&['user','assistant'].includes(x.role)&&typeof x.text==='string').slice(-8).map(x=>({role:x.role,text:x.text.slice(0,600)}));}catch{}
 function message(role,value,remember=true,persist=true,transient=!remember,silent=false){if(disposed||!identityReady)return;const follow=nearLatest(),previous=log.scrollTop;const text=String(value||'').slice(0,5000),row=element('div','ac-message');row.dataset.role=role;if(transient)row.dataset.transient='true';row.append(element('small','',role==='user'?'You':name),element('span','',text));log.append(row);let removed=0;while(log.children.length>30){removed+=log.firstElementChild.offsetHeight+8;log.firstChild.remove();}if(follow||role==='user')scrollLatest();else{log.scrollTop=Math.max(0,previous-removed);refreshJump();}if(role==='assistant'){if(!silent&&(remember||transient)){if(live?.on())live.reply(text);else moods?.voice?.reply(text);}latestReply=text;copy.disabled=!text;}
 if(remember){history.push({role,text:text.slice(0,600)});history=history.slice(-8);if(vault){if(persist)vault.record(role,text).catch(()=>{});}else try{sessionStorage.setItem(key,JSON.stringify(history));}catch{}}}
 history.forEach(x=>message(x.role,x.text,false,false,false));
 function visibleText(selector){
  const n=document.querySelector(selector);
  return n&&n.getClientRects().length&&!n.closest('[hidden]')?n.textContent.trim().slice(0,100):'';
 }
 function context(paint=true){let data={page:pages[route]||'Aureum workspace',route,capabilities:['page navigation','conversation']};try{const adapter=window.AureumPageCompanion;if(adapter)data={...data,...displayContext(adapter.context()||{}),route};}catch{}
  // Only collect approved display fields. Never read arbitrary page text, accounts or source.
  if(data.page==='Markets'){
   const market=visibleText('#m-name'),price=visibleText('#m-px');
   if(market&&!/loading/i.test(market))data.market=market;
   data.section=visibleText('#mk-grid [role=tab][aria-selected=true]');
   if(data.market&&/\d/.test(price))data.quote=['Displayed '+price,visibleText('#m-chg'),visibleText('#m-time')].filter(Boolean).join(' · ');
  }
  if(data.page==='Equinox')data.section=visibleText('header.top .hdr-sw [data-hz][aria-current=page]')||visibleText('.view:not([hidden]) > .desk-sw [aria-current=page]');
  if(data.page==='Macro Desk')data.section=visibleText('nav.toc [aria-current=true]');
  if(paint){const called=data.market&&window.AureumPetDesk?.called?.(data.market)||data.market;ctx.textContent=(data.page==='Equinox'?'Desk':data.page)+(called?' · '+called:'')+(data.frame?' · '+data.frame:'');ctx.title=ctx.textContent;}return data;}
 // the desk at a glance under the greeting: gold and the session that is open or next, read when the window opens. Nothing shows when it cannot be read
 const glance=element('div','ac-glance');glance.hidden=true;hello.append(glance);let glanced=0,goldNow='';
 async function lookAround(){
  if(log.children.length||Date.now()-glanced<60000)return;glanced=Date.now();
  let now='';try{now=await window.AureumPetDesk?.mood()||'';}catch{}
  if(disposed||!identityReady)return;
  const gold=/Gold (?:is|closed at) ([\d,.]+)(?: on [^,]+)?, (up|down) ([\d.]+)%/.exec(now),open=[...now.matchAll(/(Asia|London|New York): open, closes in ([\dhm ]+)/g)].pop(),soon=/(Asia|London|New York): opens in ([\dhm ]+)/.exec(now);
  const chip=(label,value,tone,cmd)=>{const b=element('button');b.type='button';b.append(element('i','',label+' '),element('b','',value+' '),element('em',tone[0],tone[1]));b.onclick=()=>ask(cmd);return b;};
  goldNow=gold?gold[0].replace(/ on [^,]+/,'')+'.':'';const list=[];
  if(gold)list.push(chip('Gold',gold[1],[gold[2]==='up'?'ac-up':'ac-down',(gold[2]==='up'?'+':'−')+gold[3]+'%'],'gold price'));
  if(open||soon){const x=open||soon;list.push(chip(x[1],open?'open':'opens in '+x[2].trim(),[open?'ac-live':'',open?x[2].trim()+' left':''],'when does London open'));}
  glance.replaceChildren(...list);glance.hidden=!list.length;if(!list.length)glanced=0;
 }
 function toggle(on){if(disposed||!identityReady)return;if(!on)reader?.reset();panel.hidden=!on;pet.setAttribute('aria-expanded',String(on));pet.setAttribute('aria-label',(on?'Minimise ':'Open ')+name+' assistant');if(on){refreshGreeting();extra?.open();context();refreshJump();lookAround();vault?.ensure().catch(e=>{if(!disposed)status.textContent=e.message;});if(!vault?.focusView())input.focus({preventScroll:true});}else{options.open=false;closeResearchTools();}}
 function working(on){busy=on;if(on)moods?.start();else moods?.finish();root.dataset.working=String(on);submit.disabled=on;vault?.setBusy(on);shortcuts.querySelectorAll('button').forEach(b=>b.disabled=on);}
 const chartPage=['/pro','/charts','/charts-pro.html'].includes(route);
 shortcuts.setAttribute('aria-label','Suggested workspace commands');
 for(const [label,cmd] of (chartPage?[['Brief me','Brief me'],['Get ready','Get me ready for this chart'],['Chart layout','Show chart layout'],['Latest backtest','Show the latest chart backtest']]:[['Brief me','Brief me'],['Gold ready','Get me ready for gold'],['Open trades','Open trades'],['Today','How did we do today?'],['Astraea','open Astraea'],['X Charts','open X Charts'],['Macro Desk','open Macro Desk']])){const b=element('button','',label);b.type='button';b.onclick=()=>ask(cmd);shortcuts.append(b);}
 const nextIdea=element('button','','Next idea');nextIdea.type='button';nextIdea.onclick=()=>{const saved=input.value;ask('What should we do next?');input.value=saved;};shortcuts.append(nextIdea);
 const reviewBox=element('section','ac-review-box');reviewBox.hidden=true;reviewBox.setAttribute('aria-label','Review historical chart backtest');
 const reviewFacts=element('p','ac-status'),approveBacktest=element('button','','Run reviewed backtest'),cancelBacktest=element('button','','Cancel review');
 approveBacktest.type=cancelBacktest.type='button';const reviewControls=element('div','ac-shortcuts');reviewControls.append(approveBacktest,cancelBacktest);reviewBox.append(reviewFacts,reviewControls);
 let pendingBacktest=null;
 function clearBacktest(){pendingBacktest=null;reviewBox.hidden=true;}
 function stageBacktest(){
  clearBacktest();
  try{
   const adapter=window.AureumPageCompanion;
   if(!chartPage||!adapter?.prepareBacktest)throw Error('Open X Charts to prepare a historical chart backtest.');
   pendingBacktest=adapter.prepareBacktest();reviewFacts.textContent=pendingBacktest.summary;reviewBox.hidden=false;
   status.textContent='Review the setup, then choose Run reviewed backtest. Nothing has run.';
   approveBacktest.focus({preventScroll:true});
  }catch(e){message('assistant',e.message||'Chart backtest is unavailable.',false);status.textContent='No backtest started';}
 }
 approveBacktest.onclick=async()=>{
  if(busy||!pendingBacktest||disposed||!identityReady)return;
  const plan=pendingBacktest;clearBacktest();working(true);status.textContent='Running historical chart backtest…';
  try{lastTask=await plan.run();message('assistant',lastTask,false);status.textContent='Historical result ready';moods?.outcome('success');}
  catch(e){lastTask=e.message||'Chart backtest did not complete.';message('assistant',lastTask,false);status.textContent='Backtest not completed';moods?.outcome('error');}
  finally{working(false);input.focus({preventScroll:true});}
 };
 cancelBacktest.onclick=()=>{clearBacktest();status.textContent='Review cancelled. Nothing was run.';input.focus({preventScroll:true});};
 if(chartPage){const preview=element('button','','Review chart backtest');preview.type='button';preview.onclick=()=>ask('Review chart backtest setup');shortcuts.append(preview);}
 function chartReport(q){
  if(!chartPage)return null;
  const text=q.toLowerCase().replace(/[?!. ]+$/,'').replace(/\s+/g,' ');
  const topic=/^(?:please )?(?:show|summari[sz]e|review) (?:me )?(?:the )?(?:last|latest) chart backtest$/.test(text)?'backtest':
   /^(?:please )?(?:show|summari[sz]e|inspect) (?:me )?(?:the )?chart (?:candles|data coverage)$/.test(text)?'candles':null;
  if(!topic)return null;
  return window.AureumPageCompanion?.readReport?.(topic)||'X Charts is still loading. No report was run.';
 }
 // what to tap next, under the newest reply: whole commands, sent as they read. Older rows of them go, so one set shows at a time
 function offer(list){
  log.querySelectorAll('.ac-next').forEach(x=>x.remove());const row=log.lastElementChild;if(!list?.length||!row||row.dataset.role!=='assistant')return;
  const follow=nearLatest(),box=element('div','ac-next');box.setAttribute('role','group');box.setAttribute('aria-label','Next questions');
  list.slice(0,3).forEach(t=>{const b=element('button','',t);b.type='button';b.onclick=()=>{const kept=input.value;ask(t);if(kept.trim()&&kept!==t)input.value=kept;};box.append(b);});
  row.append(box);if(follow)scrollLatest();
 }
 let lastTopicAt=0;
 const seen=()=>lastDesk||(chartPage&&context(false).market?{intent:'price',market:context(false).market}:null);
 async function doSteps(steps,before=''){
  let done=null;
  try{done=await window.AureumPetTasks.run(steps,petWorld);}catch{}
  if(disposed||!identityReady)return;
  if(done?.ok)brain?.observe?.(steps);
  const about=steps.map(x=>x.market).filter(Boolean).pop();if(about&&(!brain||done?.ok)){lastDesk={intent:'price',market:about};lastTopicAt=Date.now();brain?.remember(lastDesk,chartPage&&context(false).market);}
  const reply=before+(done?.text||'That didn’t work just now. Nothing was changed that I can confirm.');
  message('assistant',reply,false);const laid=log.lastElementChild?.querySelector('span');if(laid){layOut(laid,reply);log.lastElementChild.classList.add('ac-rich');}
  lastTask=reply;context();status.textContent='Ready';moods?.outcome(done?.ok?'success':'error');working(false);
  if(done?.after)setTimeout(done.after,700);if(done?.go)setTimeout(()=>location.assign(done.go),700);
 }
 // tasks begun on another page end here
 async function carryOn(){
  if(!chartPage||disposed||!identityReady||busy)return;let left=null;
  try{left=JSON.parse(sessionStorage.getItem(carryKey)||'null');sessionStorage.removeItem(carryKey);}catch{}
  if(!left||!Array.isArray(left.steps)||!left.steps.length||!(Date.now()-left.at<120000))return;
  for(let i=0;i<100&&!onDesk();i++)await new Promise(ok=>setTimeout(ok,100));
  if(disposed||!identityReady||busy)return;
  toggle(true);vault?.showChat();clearRecovery();working(true);status.textContent='Carrying on…';await doSteps(left.steps,Array.isArray(left.said)&&left.said.length?left.said.join('\n').slice(0,1200)+'\n':'');
 }
 // the planner could not be reached: say what still works here, never a dead end
 function offerHelp(failed){
  if(!window.AureumPetDesk)return;
  const line='I didn’t catch that one, and the free-form helper is not reachable just now. I can still answer these:';
  if(!failed&&!log.lastElementChild?.textContent.includes(line))message('assistant',line,false);
  offer(window.AureumPetDesk.next(seen()&&{market:seen().market}));
 }
 async function ask(q){
  if(busy||!q.trim()||disposed||!identityReady)return;q=q.trim();moods?.voice?.stop();clearBacktest();
  if(reader){
   if(localOnly.checked&&/\b(?:my notes|my files|my materials?|my documents|my library|my pdfs?|my playbook|related reading|library term|search library|check library)\b/i.test(q)){
    status.textContent='Private Library lookup is unavailable in page-only mode.';return;
   }
   if(reader.handle(q)){brain?.clearMistakeFocus?.();if(localOnly.checked){status.textContent='Private Library unavailable in page-only mode.';return;}input.value='';clearRecovery();return;}
   reader.reset();
  }
  if(chartPage&&/^(?:please )?(?:run (?:the |my )?(?:current |selected )?chart backtest|(?:review|prepare|preview) (?:the )?chart backtest(?: setup)?)[?!. ]*$/i.test(q)){
   clearRecovery();message('user',q,false);input.value='';stageBacktest();return;
  }
  if(brain&&lastDesk&&Date.now()-lastTopicAt>=1800000)lastDesk=null;
  const focus=brain?.respond(q,chartPage&&context(false).market,lastDesk);
  if(focus?.text||focus?.steps){
   if(focus.resetTopic)lastDesk=null;
   if(focus.private)refreshGreeting();
   clearRecovery();message('user',q,false);input.value='';
   if(focus.steps){working(true);await doSteps(focus.steps);}
   else {message('assistant',focus.text,false,false,true,focus.private);status.textContent='Ready';
    if(focus.private&&focus.reading&&!localOnly.checked)reader?.offerTopic?.(focus.reading);
   }
   return;
  }
  if(!focus&&extra&&window.AureumCompanionMore.match(q)&&!localOnly.checked){const kept=input.value;input.value='';if(await extra.ask(q))return;input.value=kept;}
  const current=context();
  const isStatus=/^(?:done|status|finished)[?!. ]*$/i.test(q);
  const normalized=q.toLowerCase().replace(/^please +/,'').replace(/[?!. ]+$/,'').replace(/\s+/g,' ');
  const nav=/^(?:open|go to|switch to|take me to) (?:the )?(.+)$/.exec(normalized);
  const target=nav&&Object.hasOwn(navigation,nav[1])?navigation[nav[1]]:null;
  if(target&&linkAllows(target)){clearRecovery();input.value='';location.assign(target);return;}
  const chartFacts=/^(?:(?:show(?: me)?|what is|what's) )?(?:(?:the|my|this|active|current) )?(chart layout|active chart|chart indicators)$/.exec(normalized);
  const info=chartFacts&&chartPage?(chartFacts[1]==='chart layout'?(current.layout?'Chart layout: '+current.layout+(current.layout===1?' chart':' charts'):'Chart layout is not loaded.'):
   chartFacts[1]==='active chart'?(current.activeChart?'Active chart: '+current.activeChart:'The active chart is not loaded.'):
    (current.ready===false?'Chart indicators are not loaded.':current.indicators?.length?'Chart indicators: '+current.indicators.join(', '):'No chart indicators are visible.')):null;
  const denied=/^(?:place|submit|execute|cancel|close|modify) (?:a |an |the |my )?(?:live |broker |real )?(?:order|position)(?: |$)/.test(normalized);
  const idea=window.AureumCompanionAvatar.asksForIdea?.(q);
  const study=idea&&chartPage&&window.AureumPageCompanion?.study?.();
  const answer=moods?.coach?.answer(q);
  // the desk's own figures (assets/pet-desk.js): answered here, never sent to a planner, never saved as chat
  const skills=window.AureumPetDesk,tasks=window.AureumPetTasks;
  // tasks first (assets/pet-tasks.js): done here on the device, never sent to a planner
  // a trading session comes first: what he waits for, a trade about to be taken (assets/companion-session.js)
  if(session&&!answer&&!info&&!target&&(!denied||session.on())){
   const starting=brain&&!session.on();
   let told=null;working(true);try{told=await session.answer(q);}catch{}
   if(disposed||!identityReady)return;
   if(told){clearRecovery();message('user',q,false);input.value='';if(starting&&session.on()){const tip=brain.recap?.(true);if(tip)message('assistant',tip,false,false,true,true);}message('assistant',told,false);const laid=log.lastElementChild?.querySelector('span');if(laid){layOut(laid,told);log.lastElementChild.classList.add('ac-rich');}status.textContent='Ready';moods?.outcome('success');working(false);live?.mine();return;}
   working(false);
  }
  const steps=!focus&&!answer&&!idea&&!denied&&!target&&!info&&tasks?.plan(q,seen());
  if(steps){
   clearRecovery();message('user',q,false);input.value='';working(true);status.textContent='Doing it…';
   await doSteps(steps);
   return;
  }
  const deskAsk=!answer&&!idea&&!denied&&!target&&!info&&(focus?.ask||skills?.parse(q,seen()));
  if(deskAsk&&tasks)tasks.fill(deskAsk,petWorld.load());
  // small talk and a bad day go to the conversation when there is one; the ready answer stands by for when it cannot be reached
  const small=deskAsk&&skills.small(deskAsk)&&!localOnly.checked&&(who.u==='owner'||privateChat.checked)?await skills.answer(deskAsk):'';
  const plain=()=>{message('assistant',small,false);const said=log.lastElementChild?.querySelector('span');if(said){layOut(said,small);log.lastElementChild.classList.add('ac-rich');}offer(skills.next(deskAsk));status.textContent='Ready';};
  if(deskAsk&&!small){
   clearRecovery();message('user',q,false);input.value='';working(true);status.textContent='Reading the desk…';
   let text=null;
   try{text=await skills.answer(deskAsk);}catch{}
   if(disposed||!identityReady)return;
   if(text||!brain){lastDesk=deskAsk;lastTopicAt=Date.now();brain?.remember(deskAsk,chartPage&&current.market);}message('assistant',text||'I couldn’t read that just now. Try again in a moment.',false);
   const said=text&&log.lastElementChild?.querySelector('span');if(said){layOut(said,text);log.lastElementChild.classList.add('ac-rich');log.scrollTop=Math.max(0,log.lastElementChild.offsetTop-6);}
   offer(text?skills.next(deskAsk):skills.next(null));
   if(text&&reader&&!panel.hidden&&!localOnly.checked&&panel.dataset.view!=='files')reader.related(deskAsk.market,deskAsk.intent,(subject,search)=>{
    const row=log.lastElementChild;
    if(!row||row.dataset.role!=='assistant')return;
    let box=row.querySelector('.ac-next');
    if(!box){box=element('div','ac-next');row.append(box);}
    const b=element('button','','Check my notes');b.type='button';b.title='Search private Library for '+subject;
    b.onclick=()=>{if(!busy&&!disposed&&identityReady&&!localOnly.checked&&row.isConnected)search();};box.append(b);
   });
   status.textContent='Ready';moods?.outcome(text?'success':'error');working(false);return;
  }
  const local=answer|| (idea?(study&&moods?.coach?.discuss(study))||window.AureumCompanionAvatar.nextIdea(current):denied?'I cannot place, cancel or change orders. Use your broker controls for orders, or ask me to review a historical simulation.':
   target?'That destination is not available from this page or account. Use the site navigation to check access.':
   isStatus?(lastTask||'No verified task has completed on this page.'):info||
   chartReport(q)||window.AureumCompanionLibrary?.quickAnswer?.(q,current)||
   (localOnly.checked?'No local action matches this request. Try “what can you see?”, “current market and timeframe”, or open an available workspace.':null));
  if(local){
   // A display-only answer must not wait for, create, or get appended to a saved chat.
   clearRecovery();message('user',q,false);message('assistant',local,false);input.value='';status.textContent='Ready';moods?.outcome('success');return;
  }
  working(true);let firstSaved=false;
  try{firstSaved=await vault?.begin(q);if(disposed||!identityReady){working(false);return;}}catch(e){if(small){clearRecovery();message('user',q,false);input.value='';plain();working(false);return;}status.textContent='Could not open private chat. Your draft is still here. '+e.message;working(false);offerHelp(false);input.focus({preventScroll:true});return;}
  const exactRetry=restoredPrompt&&q===failedPrompt;
  const recent=(exactRetry&&history.at(-1)?.role==='user'&&history.at(-1)?.text===q.slice(0,600)?history.slice(0,-1):history).slice(-6);
  clearRecovery();if(!exactRetry)message('user',q,true,!firstSaved);input.value='';
  status.textContent='Planning…';
  let planReady=false;
  try{
   let now='';try{now=await Promise.race([skills?.mood()||'',new Promise(ok=>setTimeout(ok,1500,''))]);}catch{}
   if(disposed||!identityReady)return;
   const p=await getPlan({action:'hyperionPlan',prompt:q,talk:true,...(live?.on()?{aloud:true}:{}),...(who.u==='owner'||own&&privateChat.checked?{turns:talked}:{}),...(now?{now}:{}),...(privateChat.checked?{allowHostedChat:true}:{}),context:JSON.stringify({activePage:current,lastTask:lastTask.slice(0,350),recent:recent.slice(-5).map(x=>({...x,text:x.text.slice(-400)}))}).slice(0,3500)});
   if(disposed||!identityReady)return;
   if(!p){lastTask='Stopped planning. No workspace actions were applied.';message('assistant',lastTask,false);offerRecovery(q);status.textContent='Planning stopped';return;}
   if(!Array.isArray(p.actions))throw Error('Invalid plan.');
   planReady=true;if(p.source==='ai'&&p.reply&&!p.actions.length)keepTalk(q,p.reply);
   if(p.actions.some(a=>a?.type==='runChartBacktest')){
    // A proposed run is never a completed action, and a combined plan must not
    // change the chart or scope before asking for review.
    if(p.actions.length===1&&Object.keys(p.actions[0]).length===1)stageBacktest();
    else{message('assistant','Prepare the chart in separate steps, then request a backtest review. No workspace action was taken.',false);status.textContent='No backtest started';}
    return;
   }
   // Actual action outcomes, not the model's claimed results, are authoritative.
   // General plans do not retrieve private Library evidence. Ignore citation metadata from older responses.
   if(p.reply){
    // When a plan proposes actions, distinguish its text from the verified
    // action result even if the model phrases it as already completed.
    message('assistant',p.actions.length?'Planner note (not a completed action): '+p.reply:p.reply);
   }
   let unsupported=[];
   for(const a of p.actions){
    if(disposed||!identityReady)return;
    if(!a||typeof a.type!=='string')throw Error('Invalid workspace action.');
    if(who.u==='fred'&&a.type==='ictDesk'){await vault?.flush();if(disposed||!identityReady)return;location.assign('/#ict');return;}
    if(who.u==='fred'&&a.type==='ictTool'){if(!window.AureumAtassaICT)throw Error('ICT workspace unavailable');lastTask=await window.AureumAtassaICT.execute(a,api);message('assistant',lastTask);continue;}
    if(a.type==='page'){
     if(!destinations.has(a.route)||!linkAllows(a.route))throw Error('This destination is not available from this page or account.');
     lastTask='Opening '+a.route+'.';message('assistant',lastTask);await vault?.flush();if(disposed||!identityReady)return;location.assign(a.route);return;
    }
    const adapter=window.AureumPageCompanion;
    const result=adapter?await adapter.execute(a):null;
    if(typeof result==='string'){lastTask=result;message('assistant',result);context();}
    else unsupported.push(a.type);
   }
   if(unsupported.length){lastTask='Not executed: '+unsupported.join(', ')+'. These controls are not connected on this page. Open Astraea for its full strategy and code tools.';message('assistant',lastTask);}
   if(!p.actions.length&&!p.reply)message('assistant','Ready for your next request.');
   status.textContent='Ready';moods?.outcome(unsupported.length?'error':'success');
  }catch(e){
   if(disposed||!identityReady)return;
   if(small&&!planReady){plain();return;}
   const own=!planReady&&!localOnly.checked&&extra?await extra.fallback(q):'';if(disposed||!identityReady)return;
   if(own){clearRecovery();lastTask=own;message('assistant',own,false);status.textContent='Ready';return;}   // this computer's own AI, when it has one
   lastTask='Request failed: '+String(e.message||e);message('assistant',lastTask,false);status.textContent='Request failed';
   if(!planReady)offerHelp(true);
   if(!planReady)offerRecovery(q); // After a plan starts executing, replay might repeat an action.
   moods?.outcome('error');
  }
  finally{working(false);}
 }
 input.addEventListener('keydown',e=>{if(e.key==='Enter'&&!e.shiftKey&&!e.isComposing){e.preventDefault();form.requestSubmit();}});
 pet.onclick=()=>toggle(panel.hidden);close.onclick=()=>{toggle(false);pet.focus();};form.onsubmit=e=>{e.preventDefault();ask(input.value);};
 root.addEventListener('keydown',e=>{if(e.key==='Escape'&&!e.defaultPrevented&&!panel.hidden){
  e.preventDefault();
  if(chat.hidden){vault?.showChat();return;}
  if(options.open){options.open=false;summary.focus();return;}
  toggle(false);pet.focus();
 }});
 const transcript=element('div','ac-transcript-wrap');transcript.append(hello,log,jump);
 const markEmpty=()=>{const v=!log.firstChild;panel.toggleAttribute('data-empty',v);transcript.toggleAttribute('data-empty',v);};markEmpty();new MutationObserver(markEmpty).observe(log,{childList:true});   // assets/companion.css styles a chat with no message by it
 chat.append(transcript,shortcuts,feedback,reviewBox,form);if(reader)form.before(reading);const sky=element('div','ac-sky');sky.setAttribute('aria-hidden','true');sky.append(element('span','ac-ink'));panel.addEventListener('pointermove',e=>{if(e.pointerType==='touch')return;const r=panel.getBoundingClientRect();sky.style.setProperty('--ix',Math.round(e.clientX-r.left)+'px');sky.style.setProperty('--iy',Math.round(e.clientY-r.top)+'px');},{passive:true});panel.append(sky,head,chat);shortcuts.querySelectorAll('button').forEach(drawIcon);
 const shortWindow=window.matchMedia('(max-height: 550px)');
 const placeCommands=()=>{if(shortWindow.matches)conversationTools.prepend(shortcuts);else transcript.after(shortcuts);};
 placeCommands();shortWindow.addEventListener('change',placeCommands);

 if(who.u==='fred'&&window.AureumAtassaICT)window.AureumAtassaICT.mount(conversationTools,api);
 root.append(pet,panel);document.body.append(root);moods=window.AureumCompanionAvatar.attach(root,pet,panel,api,who.u);
 const petSettings=panel.querySelector('.ac-mood-controls');if(petSettings)conversationTools.append(petSettings);
 const suggestion=panel.querySelector('.ac-insight');if(suggestion)transcript.before(suggestion);
 vault=member?null:window.AureumCompanionLibrary?.mount({panel,api,name,account:who.u,isBusy:()=>busy,canRead:()=>identityReady&&!disposed,recoveryTools:true,compact:true,onViewChange:view=>{
  if(view!=='chat')reader?.reset();
  const changed=panel.dataset.view!==view;panel.dataset.view=view;chat.hidden=view!=='chat';options.open=false;closeResearchTools();
  if(changed&&view==='chat'&&!panel.hidden){refreshJump();input.focus({preventScroll:true});}
 },onLoad:(rows,{restoring=false}={})=>{if(disposed||!identityReady)return;if(!restoring){moods?.coach?.clear();clearBacktest();if(!busy&&input.value.trim())status.textContent='Unsent text was kept. Review it before sending in this conversation.';}const draftRows=restoring?Array.from(log.children).filter(row=>row.dataset.transient==='true'):[];resetConversation();for(const row of rows){message(row.role,row.text,false,false,false);history.push({role:row.role,text:row.text.slice(0,600)});}history=history.slice(-8);for(const row of draftRows){log.append(row);if(row.dataset.role==='assistant'){latestReply=row.querySelector('span')?.textContent||'';copy.disabled=!latestReply;}}scrollLatest();}});context();
 moods?.coach?.watch(()=>context(false));
 // the world the tasks act in: this device's storage and the page's own controls
 const memoryKey='aureum.pet.tasks.v1:'+who.u;
 const carryKey='aureum.pet.carry.v1:'+who.u,onDesk=()=>chartPage&&window.AureumPageCompanion?.pet||null;
 const petWorld={
  now:()=>Date.now(),
  load(){try{const m=JSON.parse(localStorage.getItem(memoryKey)||'{}');return m&&typeof m==='object'?m:{};}catch{return {};}},
  save(m){localStorage.setItem(memoryKey,JSON.stringify(m));},
  alerts(){try{const a=JSON.parse(localStorage.getItem('mkAlerts')||'[]');return Array.isArray(a)?a.filter(x=>x&&x.k&&+x.p>0):[];}catch{return [];}},
  saveAlerts(a){localStorage.setItem('mkAlerts',JSON.stringify(a));document.dispatchEvent(new CustomEvent('mk:alerts'));},
  async candles(k,tf,n){try{const r=await fetch('/md/bars?sym='+encodeURIComponent(k)+'&tf='+tf+'&n='+n,{credentials:'same-origin',signal:AbortSignal.timeout(10000)});const j=r.ok?await r.json():null;return Array.isArray(j?.bars)?j.bars:null;}catch{return null;}},
  async price(k){try{const r=await fetch('/md/bars?sym='+encodeURIComponent(k)+'&tf=1m&n=2',{credentials:'same-origin',signal:AbortSignal.timeout(10000)});const j=r.ok?await r.json():null;const v=j?.bars?.at(-1)?.close;return Number.isFinite(v)?v:null;}catch{return null;}},
  async events(){try{const r=await fetch('/cdata/macro/events.json',{credentials:'same-origin',signal:AbortSignal.timeout(10000)});const e=r.ok?await r.json():[];return Array.isArray(e)?e:[];}catch{return [];}},
  canGo:target=>own||!/users/.test(target),
  theme(v){if(window.msSetTheme){window.msSetTheme(v);return;}const R=document.documentElement;R.dataset.theme=v;delete R.dataset.themeAuto;try{const p=JSON.parse(localStorage.getItem('msPrefs')||'{}');p.theme=v;localStorage.setItem('msPrefs',JSON.stringify(p));}catch{}},
  look(v){window.mxLook?.set(v);},
  tint(v){localStorage.setItem('mxTint',v);const R=document.documentElement;if(v==='sage')delete R.dataset.tint;else R.dataset.tint=v;if((window.mxLook?.get()||'standard')!=='standard')window.mxLook.set('standard');},
  view(v){if(window.msPhoneView){window.msPhoneView(v);return;}if(v==='full')localStorage.setItem('ms-phone','full');else localStorage.removeItem('ms-phone');},
  shows(kind,v){const R=document.documentElement;if(kind==='theme')return (R.dataset.theme==='midnight'?'dark':R.dataset.theme)===v;try{return kind==='tint'?localStorage.getItem('mxTint')===v:(localStorage.getItem('ms-phone')==='full')===(v==='full');}catch{return false;}},
  async chart(market,frame){const desk=onDesk();return desk?desk.do({do:'charts',list:[{k:market||null,tf:frame||null}]}):null;},
  onDesk:()=>!!onDesk(),shown:()=>window.AureumPageCompanion?.context?.().market||null,
  hide(){toggle(false);},
  desk:a=>{const d=onDesk();if(!d)throw Error('no charts');return d.do(a);},snap:()=>onDesk().snap(),undesk:b=>onDesk().put(b),
  ask:a=>window.AureumPetDesk?.answer(a),
  // what is left to do on the charts travels in this tab only, for two minutes, and is read once
  carry(steps,said){if(!linkAllows('/pro'))return false;sessionStorage.setItem(carryKey,JSON.stringify({at:Date.now(),steps,said}));return !!sessionStorage.getItem(carryKey);}
 };
 extra=window.AureumCompanionMore?.mount({form,input,status,tools:conversationTools,busy:()=>busy,alive:()=>!disposed&&identityReady,working,candles:petWorld.candles,latest:scrollLatest,can:c=>live?.offer(c),
  said:t=>{clearRecovery();message('user',t,false);},reply:t=>{message('assistant',t,false);const row=log.lastElementChild,laid=row?.querySelector('span');if(laid){layOut(laid,t);row.classList.add('ac-rich');}return row;}})||null;
 session=window.AureumCompanionSession?.mount({u:who.u,own,candles:petWorld.candles,price:petWorld.price,events:petWorld.events,memory:petWorld.load,
  onReentry:brain?()=>!disposed&&identityReady&&!document.hidden&&!busy&&!input.value.trim()&&!session?.waiting()&&!live?.on()?brain.checkIn?.():'':undefined,
  onOverLimit:(n,cap)=>{if(!disposed&&identityReady)brain?.overLimit?.(n,cap);},change:()=>live?.mine(),say:speakUp})||null;
 live=window.AureumCompanionLive?.mount({session,root,panel,chat,form,hello,name,face:()=>window.AureumCompanionAvatar.make(who.u==='fred'?'atassa':who.u==='owner'),tint:()=>who.u==='fred'?[.20,.58,.68]:who.u==='owner'?[.27,.46,.75]:[.50,.34,.80],voice:()=>moods?.voice,ask:q=>{vault?.showChat();return ask(q);},stop:()=>planning?.abort(),busy:()=>busy,greet:()=>(defaultGreeting||'Hello').replace(/[?.]?$/,x=>x==='?'?'?':'.')+(goldNow?' '+goldNow:''),alive:()=>!disposed&&identityReady,toggle,status:t=>{status.textContent=t;}})||null;
 live?.resume();setTimeout(carryOn,300);
 // he speaks up by himself: in the talk when it is open, else in the chat and beside the pet
 function speakUp(t){
  if(disposed||!identityReady)return;message('assistant',t,false);headsItem=null;heads.textContent=t;heads.hidden=!panel.hidden||!!live?.on();clearTimeout(headsTimer);headsTimer=setTimeout(()=>{heads.hidden=true;},60000);
  try{if(window.Notification?.permission==='granted'&&document.hidden)new Notification(name,{body:t});}catch{}
 }
 // reminders and price alerts that have come due (the Markets page checks its own alerts)
 async function dueNow(){
  if(disposed||!identityReady||!window.AureumPetTasks)return;
  let found=[];try{found=await window.AureumPetTasks.tick(petWorld,route!=='/markets'&&route!=='/markets.html');}catch{}
  if(!found.length||disposed)return;
  for(const item of found){message('assistant',item.text,false);try{if(window.Notification?.permission==='granted'&&document.hidden)new Notification(name,{body:item.text});}catch{}}
  headsItem=null;heads.textContent=found.length===1?found[0].text:found.length+' reminders and alerts';heads.hidden=!panel.hidden;moods?.react?.('happy',2600);
 }
 // a heads-up beside the pet when a dollar release is under 30 minutes away: once each, dismissed by opening or closing it
 const heads=element('button','ac-heads');heads.type='button';heads.hidden=true;root.append(heads);
 let headsItem=null,headsTimer=0,seatTimer=0;const told=new Set();
 // 23 Dec 2026: the heads-up never sits on a control of the page (it covered Home's "Open the charts" for a minute): the first free place of above the pet, beside it, or higher up
 const CONTROL='a[href],button,input,select,textarea,summary,[role=button],[role=tab]';
 const seat=()=>{if(heads.hidden)return;heads.style.translate='';const h=heads.getBoundingClientRect(),z=root.getBoundingClientRect(),px=z.left+pet.offsetLeft,a={left:px,right:px+pet.offsetWidth,top:z.top+pet.offsetTop,height:pet.offsetHeight},right=h.left+h.width/2>innerWidth/2;
  const beside=[right?a.left-6-h.right:a.right+6-h.left,a.top+(a.height-h.height)/2-h.top],spots=[[0,0],beside,[beside[0],innerHeight-6-h.bottom]];for(let up=44;up<=264;up+=44)spots.push([0,-up]);
  const free=([dx,dy])=>{const l=h.left+dx,t=h.top+dy;if(l<4||l+h.width>innerWidth-4||t<72||t+h.height>innerHeight-4)return false;
   for(let i=0;i<=8;i++)for(const y of [t-2,t+h.height/2,t+h.height+2])for(const e of document.elementsFromPoint(l+h.width*i/8,Math.min(innerHeight-1,y)))if(!root.contains(e)&&e.closest(CONTROL))return false;return true;};
  const s=spots.find(free);if(s&&(s[0]||s[1]))heads.style.translate=s[0]+'px '+s[1]+'px';};
 const reseat=()=>{clearTimeout(seatTimer);if(!heads.hidden)seatTimer=setTimeout(seat,160);};addEventListener('scroll',reseat,{capture:true,passive:true});addEventListener('resize',reseat);addEventListener('ms:seat',reseat);
 new MutationObserver(seat).observe(heads,{attributes:true,attributeFilter:['hidden'],childList:true});
 heads.onclick=()=>{const item=headsItem;heads.hidden=true;if(!item){toggle(true);vault?.showChat();return;}toggle(true);vault?.showChat();message('assistant',item.detail,false);const said=log.lastElementChild?.querySelector('span');if(said)layOut(said,item.detail);};
 async function lookAhead(){
  if(disposed||!identityReady||document.hidden||!window.AureumPetDesk)return;
  const item=await window.AureumPetDesk.soon();
  if(disposed||!identityReady||document.hidden)return;
  if(!brain&&!item){heads.hidden=true;return;}
  if(!item||told.has(item.id)){
   if(brain&&!busy&&heads.hidden&&!live?.on()&&!session?.waiting()&&!input.value.trim()){
    const note=brain.nudge();if(note)speakUp(note);
   }
   return;
  }
  if(told.has(item.id)||disposed)return;
  told.add(item.id);live?.tell(item.text);headsItem=item;heads.textContent=item.text;heads.hidden=!panel.hidden;
  clearTimeout(headsTimer);headsTimer=setTimeout(()=>{heads.hidden=true;},60000);
 }
 const headsEvery=setInterval(lookAhead,300000);setTimeout(lookAhead,4000);
 const dueEvery=setInterval(dueNow,30000);setTimeout(dueNow,2000);
 // the pet steps out of the way while the page scrolls, so it never hides the line being read
 let tucked=0;
 const tuck=()=>{if(!panel.hidden)return;clearTimeout(tucked);root.dataset.tuck='true';tucked=setTimeout(()=>{delete root.dataset.tuck;},700);};
 addEventListener('scroll',tuck,{passive:true,capture:true});
 // Revalidate the identity if the page is restored from the back-forward cache.
 function dispose(){disposed=true;extra?.stop();session?.dispose();clearInterval(headsEvery);clearInterval(dueEvery);removeEventListener('scroll',tuck,{capture:true});clearTimeout(headsTimer);clearTimeout(seatTimer);removeEventListener('scroll',reseat,{capture:true});removeEventListener('resize',reseat);removeEventListener('ms:seat',reseat);shortWindow.removeEventListener('change',placeCommands);planning?.abort();moods?.dispose();root.remove();resetConversation();input.value='';}
 window.addEventListener('pagehide',e=>{
  reader?.reset();planning?.abort();clearBacktest();
  if(e.persisted){identityReady=false;root.hidden=true;}
 });
 window.addEventListener('pageshow',async e=>{
  if(!e.persisted||disposed)return;identityReady=false;root.hidden=true;
  try{const r=await fetch('/api/me',{credentials:'same-origin',cache:'no-store'});if(!r.ok||(await r.json()).account?.u!==who.u){dispose();return;}
   identityReady=true;root.hidden=false;
  }catch{dispose();}
 });
}
if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',start,{once:true});else start();
})();

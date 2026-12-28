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
  if(a.origin!==location.origin||a.pathname!==target||a.closest('[hidden],[inert],[aria-disabled="true"],[aria-hidden="true"],[disabled]'))return false;
  const nav=a.closest('nav.mx-sections'),toggle=nav?.previousElementSibling;
  if(a.getClientRects().length&&getComputedStyle(a).visibility==='visible')return true;
  return !!(toggle?.matches('button.mx-sections-toggle[aria-expanded="false"]')&&!toggle.closest?.('[hidden],[inert],[aria-disabled="true"],[aria-hidden="true"],[disabled]')&&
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
// Optional assistant code is only requested after the existing account check.
// The page supplies fingerprinted URLs. Restrict execution to these local modules.
async function loadCompanionModules(){
 const expected=['pet-tasks','companion-more','companion-live','companion-session'];
 await Promise.all(expected.map(name=>{
  const tag=document.head.querySelector('template[data-companion-module="'+name+'"]');
  const src=tag?.content.querySelector('script')?.getAttribute('src');
  if(!src||src.split('?')[0]!=='/assets/'+name+'.js'||!/^([^?]+)(?:\?v=[a-f0-9]{10})?$/.test(src))return;
  if(name==='pet-tasks'&&window.AureumPetTasks)return;
  return new Promise(done=>{
   const script=document.createElement('script');
   script.async=false;script.onload=script.onerror=done;
   script.src=src;document.head.append(script);
  });
 }));
}
async function start(){
 if(document.getElementById('aureumCompanion')||document.getElementById('hyperionPanel'))return;
 let who;try{if(window.MX_ME)who=await window.MX_ME;else{const r=await fetch('/api/me',{credentials:'same-origin',cache:'no-store'});if(!r.ok)return;who=(await r.json()).account;}}catch{return;}
 const member=!!who&&!['owner','macro','fred'].includes(who.u);   // a member the owner switched the AI companion on for (25 Dec 2026): questions only, no saved chats
 if(!who||(member&&who.perms?.ai!==true)||!window.AureumCompanionAvatar)return;
 // X Charts gives the first candle frame priority. A slow feed must never block Saturn.
 const early=window.CP_EARLY;
 if(early && !early.painted)await new Promise(resolve=>{
  const timer=setTimeout(done,1100);
  function done(){clearTimeout(timer);delete early.onPaint;resolve();}
  early.onPaint=done;
 });
 await loadCompanionModules();
 if(document.getElementById('aureumCompanion')||document.getElementById('hyperionPanel'))return;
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
 function clearRecovery(){clearPageRun();failedPrompt='';restoredPrompt=false;restore.hidden=true;}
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
 let petWorld,extra=null,live=null,session=null,busy=false,lastDesk=null,talked=[],history=[],lastTask='',latestReply='',moods=null,vault=null,planning=null,identityReady=true,disposed=false;
 const nearLatest=()=>log.scrollHeight-log.scrollTop-log.clientHeight<45;
 const scrollLatest=()=>{log.scrollTop=log.scrollHeight;jump.hidden=true;};
 const refreshJump=()=>{jump.hidden=nearLatest();};
 jump.onclick=()=>{scrollLatest();log.focus({preventScroll:true});};
 log.tabIndex=0;log.addEventListener('scroll',refreshJump);
 copy.onclick=async()=>{if(!latestReply||disposed||!identityReady)return;try{await navigator.clipboard.writeText(latestReply);status.textContent='Latest reply copied';}
 catch{status.textContent='Clipboard unavailable. Select the reply text to copy it.';}};
 localOnly.onchange=()=>{clearPageRun();status.textContent=localOnly.checked?'On this page only. Unsupported requests will not contact the planner.':'Planner available for supported requests.';};
 const brain=who.u==='owner'?window.AureumPetTasks?.brain?.(who.u,()=>localStorage,()=>sessionStorage,()=>Date.now()):null;
 // Results live outside the transcript, planner, saved turns and text-to-speech.
 const reading=element('section','ac-review-box');reading.hidden=true;
 reading.setAttribute('aria-label','Private Library results');reading.setAttribute('aria-live','polite');
 reading.style.cssText='max-height:32vh;overflow:auto;overflow-wrap:anywhere;white-space:pre-wrap;min-width:0';
 const reader=brain&&window.AureumPetTasks.sourceReader?.({
  chartStudies:()=>chartPage&&identityReady&&!disposed&&!localOnly.checked?context(false):null,
  resolve:subject=>brain.referenceSubject?.(subject,chartPage&&context(false).market),
  lookup:api,clock:Date.now,storage:()=>localStorage,allowed:()=>identityReady&&!disposed&&!localOnly.checked,
  paint(data){
   reading.followup=null;
   const focusInside=reading.contains(document.activeElement);
   reading.replaceChildren();reading.scrollTop=0;reading.hidden=!data;reading.onkeydown=null;
   if(!data){
    if(focusInside&&identityReady&&!disposed&&!document.hidden&&!panel.hidden)input.focus({preventScroll:true});
    return;
   }
   const close=element('button','','Dismiss');close.type='button';close.onclick=()=>{if(reading.contains(close))reader.reset();};
   const canNavigate=()=>reading.contains(close)&&!reading.hidden&&identityReady&&!disposed&&!document.hidden&&!panel.hidden&&
    (typeof localOnly==='undefined'||!localOnly.checked);
   const contexts=[],articles=[];
   let selectPassage=()=>{};
   reading.onkeydown=event=>{
    if(!canNavigate()||event.defaultPrevented||event.isComposing||event.altKey||event.metaKey||event.ctrlKey||event.shiftKey)return;
    if(event.key==='Escape'){
     event.preventDefault();event.stopPropagation();
     const expanded=contexts.filter(d=>d.open);
     if(expanded.length){
      const owner=contexts.findIndex(d=>d.open&&d.contains(event.target));
      for(const d of expanded)d.open=false;
      if(owner>=0)articles[owner].focus({preventScroll:true});
      return;
     }
     reader.reset();return;
    }
    const index=articles.findIndex(a=>a.contains(event.target));
    if(index>=0&&event.key==='Enter'&&event.target===articles[index]){
     event.preventDefault();event.stopPropagation();
     if(!event.repeat)contexts[index].open=!contexts[index].open;
     return;
    }
    if(!['PageDown','PageUp'].includes(event.key)||!articles.length)return;
    if(articles.length===1&&index===0){
     const label=event.key==='PageDown'?'Next passage':'Previous passage';
     const option=data.controls?.find(c=>c.label===label);
     if(!option||event.repeat)return;
     event.preventDefault();event.stopPropagation();option.run();
     if(!reading.hidden&&identityReady&&!disposed&&!document.hidden&&!panel.hidden)reading.querySelector?.('article')?.focus();
     return;
    }
    const next=articles[index+(event.key==='PageDown'?1:-1)];
    if(!next)return;
    event.preventDefault();event.stopPropagation();next.focus();
   };
   reading.append(close,element('strong','',data.status));
   for(const [action,label] of [[data.undoTerm,'Undo learning'],[data.retry,'Retry with new meaning']]){
    if(!action)continue;
    const button=element('button','',label);button.type='button';button.onclick=action;reading.append(button);
   }
   for(const option of [...(data.options||[]),...(data.controls||[])]){
    const button=element('button','',option.label);button.type='button';button.onclick=()=>{if(canNavigate())option.run();};reading.append(button);
   }
   if(data.mute||data.undo){
    const feedback=element('button','',data.mute?'Pause this topic on this page':'Undo pause');
    feedback.type='button';feedback.onclick=data.mute||data.undo;reading.append(feedback);
   }
   if(data.rows.length>1){
    const expand=element('button','','Expand all contexts'),collapse=element('button','','Collapse all contexts');
    expand.type=collapse.type='button';
    expand.onclick=()=>{if(canNavigate())for(const d of contexts)d.open=true;};
    collapse.onclick=()=>{for(const d of contexts)d.open=false;};
    reading.append(expand,collapse);
   }
   // Only explicit Library result screens receive Reading help. Quiz and
   // automatic cards must not gain a way to inspect their hidden source.
   if(data.controls?.some(c=>c.label==='Reading help')&&data.rows.length){
    const sources=[];
    data.rows.forEach((row,index)=>{
     const {offset,quoteOffset,quote,excerpt,file}=row,start=quoteOffset-offset;
     if(!Number.isSafeInteger(offset)||offset<1||!Number.isSafeInteger(quoteOffset)||start<0||
       typeof excerpt!=='string'||excerpt.length>1400||!Number.isSafeInteger(offset+excerpt.length)||
       typeof file!=='string'||!file||typeof quote!=='string'||!quote||excerpt.slice(start,start+quote.length)!==quote)return;
     sources.push({index,file,offset,excerpt,start,end:start+quote.length,clipped:!!row.clipped});
    });
    // Compare only the verified quoted spans. Context outside them never
    // contributes a match, and all values stay in this particular results view.
    const locations=new Set();
    const distinct=sources.filter(s=>{
     const key=JSON.stringify([s.file,s.offset+s.start,s.end-s.start]);
     if(locations.has(key))return false;
     locations.add(key);return true;
    });
    const openedAt=Date.now();
    let compareTurn=null;
    if(distinct.length>=2){
     const compare=element('details'),title=element('summary','','Compare exact terms in two passages');
     const output=element('div');
     const active=()=>reading.contains(compare)&&compare.open&&!reading.hidden&&identityReady&&!disposed&&
      !localOnly.checked&&!document.hidden&&!panel.hidden;
     function button(label,run){
      const b=element('button','',label);b.type='button';
      b.onclick=()=>{if(active()&&compare.contains(b))run();};
      return b;
     }
     function choose(side,index){
      const label=element('label','','Passage '+side+' '),pick=element('select');
      for(const [i,s] of distinct.entries()){
       const item=element('option','','Result '+(s.index+1)+' • '+s.file+' • '+(s.offset+s.start));
       item.value=String(i);pick.append(item);
      }
      pick.value=String(index);pick.onchange=()=>output.replaceChildren();
      label.append(pick);compare.append(label);return pick;
     }
     compare.append(title,element('p','','Case-sensitive words and numbers from the two quotes only. Shared wording does not establish agreement or accuracy.'));
     const left=choose('A',0),right=choose('B',1);
     const indexedQuotes=new Map();
     let renderedPair=null,comparisonActions=null;
     function compareTerms(){
      const pair=[distinct[left.value],distinct[right.value]];
      if(renderedPair&&renderedPair.every((source,i)=>source===pair[i])&&output.children.length)return;
      renderedPair=null;comparisonActions=null;
      output.replaceChildren();
      if(!pair[0]||!pair[1]||pair[0]===pair[1]){
       output.append(element('p','','Choose two different passages.'));return;
      }
      renderedPair=pair;
      const sides=pair.map((source,i)=>{
       let indexed=indexedQuotes.get(source);
       if(!indexed){
        const quote=source.excerpt.slice(source.start,source.end);
        // Keep the sign inside the highlighted numeric span, including the Unicode minus.
        const tokens=[...quote.matchAll(/(?:[+−-]?\.?(?=\p{N}))?[\p{L}\p{N}][\p{L}\p{M}\p{N}]*(?:[’'-][\p{L}\p{N}][\p{L}\p{M}\p{N}]*|[.,]\p{N}+)*%?/gu)];
        indexed={quote,tokens,terms:new Set(tokens.map(m=>m[0]))};
        indexedQuotes.set(source,indexed);
       }
       return {source,...indexed,label:i?'B':'A'};
      });
      const [a,b]=sides;
      const groups=[
       ['Shared',[...a.terms].filter(t=>b.terms.has(t))],
       ['Only A',[...a.terms].filter(t=>!b.terms.has(t))],
       ['Only B',[...b.terms].filter(t=>!a.terms.has(t))]
      ];
      const counts=element('p','',groups.map(([label,words])=>label+' • '+words.length).join(' | '));
      output.append(counts);
      const view=element('div');
      function draw(group,word=null){
       view.replaceChildren();
       const [heading,words]=groups[group],selected=new Set(word===null?words:[word]);
       view.append(element('strong','',heading+' • '+(word===null?'all distinct terms':word)));
       if(!words.length)view.append(element('p','','No terms in this group.'));
       else{
        const label=element('label','','Highlight '),filter=element('select');
        const all=element('option','','All '+heading.toLowerCase()+' terms');all.value='';filter.append(all);
        for(const t of words){
         const option=element('option','',t);option.value=t;filter.append(option);
        }
        filter.value=word??'';
        filter.onchange=()=>{
         if(!active()||!output.contains(filter))return;
         draw(group,filter.value||null);
         view.querySelector?.('select')?.focus({preventScroll:true});
        };
        label.append(filter);view.append(label);
       }
       for(const {source:s,quote,tokens,label} of sides){
        const base=s.offset+s.start,marks=[],body=element('p');
        let cursor=0;
        for(const match of tokens){
         if(!selected.has(match[0]))continue;
         const mark=element('mark','',match[0]);mark.tabIndex=-1;
         const start=base+match.index;
         mark.title='Characters '+start+'–'+(start+match[0].length-1);
         marks.push(mark);body.append(quote.slice(cursor,match.index),mark);
         cursor=match.index+match[0].length;
        }
        body.append(quote.slice(cursor));
        view.append(element('p','',label+' • '+s.file+' • result '+(s.index+1)+' • characters '+base+'–'+
         (base+quote.length-1)+(s.clipped?' • excerpt clipped':'')),body);
        const info=element('small','',marks.length+' highlighted occurrences');
        view.append(info);
        let at=-1;
        if(marks.length)view.append(button('Next occurrence in '+label,()=>{
         at=(at+1)%marks.length;
         info.textContent=(at+1)+' of '+marks.length+' • '+marks[at].title;
         marks[at].focus();
        }));
        view.append(sourceButton({source:s,label}));
       }
      }
      // Pair only single-figure clauses whose remaining wording and units match.
      // Keep strings intact: decimal conventions, precision and signs may matter.
      function drawFigures(mode){
       view.replaceChildren();
       const age=Date.now()-openedAt;
       if(age<0||age>=300000){view.append(element('p','','Open fresh private Library results to continue.'));return;}
       const groups=new Map(),unpaired=[];
       for(const side of sides){
        for(const clause of side.quote.matchAll(/[^\n;!?]+|[!?]/g)){
         for(const part of clause[0].matchAll(/.+?(?:\.(?=\s|$)|$)/g)){
          const line=part[0].trim();
          if(!/\d/.test(line))continue;
          const offset=clause.index+part.index+part[0].indexOf(line);
          const numbers=[...line.matchAll(/(?:[+−-]\s*)?(?:\p{Sc}\s*)?(?:[+−-]\s*)?(?:\d+(?:[.,]\d+)*|[.,]\d+)(?:\s*(?:[%‰]|bps?\b|basis points?\b|percent\b|USD\b|EUR\b|GBP\b|kg\b|km\b|ms\b|°[CF]\b))?/giu)];
          const record={side,line,offset,numbers};
          const [n]=numbers;
          if(numbers.length!==1||/[\p{L}\d_]$/u.test(line.slice(0,n.index))||
             /^[\p{L}\d_]/u.test(line.slice(n.index+n[0].length))){
           unpaired.push(record);continue;
          }
          const prefix=line.slice(0,n.index).trim(),suffix=line.slice(n.index+n[0].length).replace(/\.$/,'').trim();
          if(!/\p{L}/u.test(prefix+suffix)){unpaired.push(record);continue;}
          const key=JSON.stringify([prefix,n[0].replace(/[+−\d.,\s-]/g,''),suffix]);
          if(!groups.has(key))groups.set(key,{A:[],B:[]});
          groups.get(key)[side.label].push(record);
         }
        }
       }
       const repeated=[],different=[];
       for(const {A,B} of groups.values()){
        const values=list=>new Set(list.map(r=>r.numbers[0][0]));
        if(values(A).size!==1||values(B).size!==1){unpaired.push(...A,...B);continue;}
        (A[0].numbers[0][0]===B[0].numbers[0][0]?repeated:different).push([...A,...B]);
       }
       view.append(element('p','','Verified quotes only. Matching wording and units allow a side-by-side reading. Different written figures may reflect formatting or context and do not establish a conflict.'));
       view.append(element('small','','Ask “Which figures repeat?”, “Which figures differ?” or “Show unpaired figures”.'));
       function cite({side,line,offset,numbers}){
        const {source:s,label}=side,base=s.offset+s.start+offset;
        const body=element('p');
        let cursor=0;
        for(const n of numbers){
         const mark=element('mark','',n[0]);
         mark.title='Characters '+(base+n.index)+'–'+(base+n.index+n[0].length-1);
         body.append(line.slice(cursor,n.index),mark);
         cursor=n.index+n[0].length;
        }
        body.append(line.slice(cursor));
        view.append(element('small','',label+' • '+s.file+' • result '+(s.index+1)+' • characters '+base+'–'+
         (base+line.length-1)+(s.clipped?' • excerpt clipped':'')),body);
       }
       for(const [key,title,sets] of [['repeat','Repeated wording and figure',repeated],['differ','Different written figures with matching wording',different],['other','Unpaired clauses',unpaired.map(r=>[r])]]){
        if(mode!=='all'&&mode!==key)continue;
        view.append(element('strong','',title+' • '+sets.length));
        if(key==='other')view.append(element('p','','Separate review for unmatched labels or units, missing labels, multiple figures or ambiguous pairings.'));
        for(const records of sets)records.forEach(cite);
       }
       for(const side of sides)view.append(sourceButton(side));
      }
      function sourceButton({source:s,label}){
       return button('Open source '+label,()=>{
        if(Date.now()<openedAt||Date.now()-openedAt>=300000)return;
        selectPassage(s.index);
        contexts.forEach((d,i)=>d.open=i===s.index);
        const target=contexts[s.index];
        (target.querySelector?.('mark')||target.children[0]).focus();
       });
      }
      output.append(button('Compare figures',()=>drawFigures('all')));
      groups.forEach(([label],i)=>output.append(button('Highlight '+label[0].toLowerCase()+label.slice(1),()=>draw(i))));
      output.append(view);draw(0);
      comparisonActions={draw,drawFigures,pair};
     }
     function clearComparison(){
      renderedPair=null;comparisonActions=null;indexedQuotes.clear();output.replaceChildren();left.value='0';right.value='1';
     }
     compare.append(button('Compare passages',compareTerms),button('Clear comparison',clearComparison),output);
     compare.ontoggle=()=>{if(!compare.open)clearComparison();};
     compare.onkeydown=event=>{
      if(event.key==='Escape'&&!event.isComposing&&active()){
       event.preventDefault();event.stopPropagation();clearComparison();compare.open=false;title.focus();
      }
     };
     compareTurn=request=>{
      if(request.action==='pair'){
       const ids=request.pair.map(n=>n===Infinity?distinct.length-1:distinct.findIndex(s=>s.index+1===n));
       if(ids.includes(-1)||ids[0]===ids[1]){
        clearComparison();return 'Choose two different verified result numbers from this view.';
       }
       compare.open=true;left.value=String(ids[0]);right.value=String(ids[1]);compareTerms();
      }else{
       if(!active()||!comparisonActions||!output.children.length)return 'Compare two displayed passages first.';
       if(request.action==='sourceA'||request.action==='sourceB'){
        const source=comparisonActions.pair[request.action==='sourceA'?0:1];
        selectPassage(source.index);
        contexts.forEach((d,i)=>d.open=i===source.index);
        const context=contexts[source.index];
        (context.querySelector?.('mark')||context.children[0]).focus();
        return 'Source opened in private results.';
       }
       if(request.action==='figures')comparisonActions.drawFigures(request.mode);
       else comparisonActions.draw({shared:0,left:1,right:2}[request.action]);
      }
      output.scrollIntoView?.({block:'nearest'});
      return 'Comparison shown in private results.';
     };
     reading.append(compare);
    }
    if(sources.length){
     const finder=element('details'),summary=element('summary','','Find exact wording in these excerpts');
     const term=element('input'),result=element('div'),tools=element('div');
     term.type='text';term.maxLength=120;term.autocomplete='off';term.spellcheck=false;
     term.setAttribute('aria-label','Exact wording in displayed excerpts');
     term.setAttribute('autocorrect','off');term.setAttribute('autocapitalize','off');
     term.placeholder='Exact phrase, including case';
     const live=()=>canNavigate()&&reading.contains(finder)&&finder.open;
     // Bounded to this open finder. Never store a phrase on the reader or account.
     const evidence=element('div');
     let selected=null;
     const forgetSelection=()=>{selected=null;evidence.replaceChildren();};
     selectPassage=index=>{
      forgetSelection();
      const source=sources.find(s=>s.index===index);
      if(source)selected={source,at:source.start,end:source.end};
     };
     function explainSelection(request){
      evidence.replaceChildren();
      const single=!request.match&&!selected&&data.rows.length===1&&!finder.open?sources[0]:null;
      const choice=request.match&&!selected?.match?null:selected||
       (single?{source:single,at:single.start,end:single.end}:null);
      if(!choice||choice.match&&(!live()||term.value!==choice.phrase))
       return 'Choose a verified passage with “Locate passage” or find wording in the displayed excerpts first.';
      const {source:s,at,end,match}=choice;
      const range=(start,stop)=>(s.offset+start)+'–'+(s.offset+stop-1);
      const add=(label,start,stop)=>{
       if(start>=stop)return;
       evidence.append(element('strong','',label+' • characters '+range(start,stop)),element('p','',s.excerpt.slice(start,stop)));
      };
      evidence.append(element('strong','',s.file+' • displayed result '+(s.index+1)),
       element('p','','Quoted passage • characters '+range(s.start,s.end)+'. Displayed excerpt • '+range(0,s.excerpt.length)+'.'));
      if(match){
       add(choice.speech?'Matched original wording':'Exact match',at,end);
       const region=at>=s.start&&end<=s.end?'Entirely inside the quoted passage.':
        end<=s.start?'Entirely before the quoted passage.':at>=s.end?'Entirely after the quoted passage.':
        'Only part of this match is quoted. The match crosses a quote boundary.';
       evidence.append(element('p','',region));
      }
      const mode=request.detail;
      if(mode==='boundary'||mode==='quote')add('Full verified quote',s.start,s.end);
      if(mode==='boundary'&&match){
       add('Match before quote',at,Math.min(end,s.start));
       add('Match inside quote',Math.max(at,s.start),Math.min(end,s.end));
       add('Match after quote',Math.max(at,s.end),end);
      }
      if(['before','after','context'].includes(mode)){
       const start=request.quote?s.start:at,stop=request.quote?s.end:end;
       if(mode!=='after'){
        if(!start)evidence.append(element('p','','No earlier text in this displayed excerpt.'));
        else add('Before selection',0,start);
       }
       if(mode==='context')add('Selection',start,stop);
       if(mode!=='before'){
        if(stop===s.excerpt.length)evidence.append(element('p','','No later text in this displayed excerpt.'));
        else add('After selection',stop,s.excerpt.length);
       }
      }
      evidence.append(element('small','','Positions are inclusive Library character offsets. Page numbers are unavailable.'+
       (s.clipped?' The excerpt is clipped.':'')+' Context is limited to this excerpt.'));
      const open=element('button','','Go to cited quote');open.type='button';
      open.onclick=()=>{
       if(!canNavigate()||!reading.contains(open)||!evidence.contains(open)||Date.now()<openedAt||Date.now()-openedAt>=300000)return;
       contexts.forEach((d,i)=>d.open=i===s.index);
       const target=contexts[s.index];
       (target.querySelector?.('mark')||target.children[0]).focus();
      };
      evidence.append(open);evidence.scrollIntoView?.({block:'nearest'});
      return 'Source details shown in private results.';
     }
     const recentMatches=new Map();
     let hits=[],position=0,advance=null,navigate=null;
     function clearMatches(){
      recentMatches.clear();speechIndex.clear();term.value='';setMode(false);
     }
     function resetFinder(){
      forgetSelection();hits=[];position=0;advance=null;navigate=null;result.replaceChildren();tools.replaceChildren();
     }
     function control(label,run){
      const button=element('button','',label);
      button.type='button';button.onclick=()=>{if(live()&&finder.contains(button))run();};
      return button;
     }
     // Only comparison keys are normalized. Offsets always span original UTF-16 text.
     const speechIndex=new Map();
     const small='zero one two three four five six seven eight nine ten eleven twelve thirteen fourteen fifteen sixteen seventeen eighteen nineteen'.split(' ');
     const tens='twenty thirty forty fifty sixty seventy eighty ninety'.split(' ');
     function speechTokens(value){
      const parts=Array.from(value.matchAll(/(?:[+−-]?\.?(?=\p{N}))?[\p{L}\p{N}][\p{L}\p{M}\p{N}]*(?:[’'][\p{L}\p{M}]+|[.,]\p{N}+)*%?|%/gu),
       m=>({key:m[0].normalize('NFC').toLowerCase().replace(/’/g,"'").replace(/−/g,'-'),start:m.index,end:m.index+m[0].length}));
      const output=[];
      const key=i=>parts[i]?.key;
      const gap=i=>value.slice(parts[i-1].end,parts[i].start);
      const adjacent=i=>!!parts[i]&&/^[\s-]*$/.test(gap(i));
      for(let i=0;i<parts.length;i++){
       const start=parts[i].start;
       let word=key(i);
       // Join only known study names, so ordinary single words stay distinct.
       if(/^[a-z]$/.test(word)&&parts[i+2]&&/^[.\s]*$/.test(gap(i+1))&&/^[.\s]*$/.test(gap(i+2))){
        const study=word+key(i+1)+key(i+2);
        if(/^(?:[eshw]ma|rsi|atr)$/.test(study)){word=study;i+=2;}
       }
       const unit=small.indexOf(word),ten=tens.indexOf(word);
       if(unit>=0)word=String(unit);
       if(ten>=0){
        const ones=small.indexOf(key(i+1));
        const add=ones>0&&ones<10&&adjacent(i+1);
        word=String((ten+2)*10+(add?ones:0));
        if(add)i++;
       }
       if(/^[+-]?\d+$/.test(word)&&key(i+1)==='point'&&adjacent(i+1)){
        let fraction='',j=i+2;
        while(adjacent(j)){
         const digit=small.indexOf(key(j));
         if(digit>=0&&digit<=9)fraction+=digit;
         else if(/^\d+$/.test(key(j)))fraction+=key(j);
         else break;
         j++;
        }
        if(fraction){word+='.'+fraction;i=j-1;}
       }
       if(/^[+-]?(?:\d+(?:[.,]\d+)*|\.\d+)%?$/.test(word)){
        if(!word.endsWith('%')&&['percent','%'].includes(key(i+1))&&adjacent(i+1)){word+='%';i++;}
        const prior=output.at(-1);
        if(!/^[+-]/.test(word)&&prior&&['minus','plus'].includes(prior.key)&&/^\s+$/.test(value.slice(prior.end,start))){
         output.pop();output.push({key:(prior.key==='minus'?'-':'+')+word,start:prior.start,end:parts[i].end});continue;
        }
       }
       output.push({key:word,start,end:parts[i].end});
      }
      return output;
     }
     function* findSpans(source,phrase,words){
      if(!words){
       for(let at=source.excerpt.indexOf(phrase);at!==-1;at=source.excerpt.indexOf(phrase,at+1))yield [at,at+phrase.length];
       return;
      }
      if(!speechIndex.has(source))speechIndex.set(source,speechTokens(source.excerpt));
      const tokens=speechIndex.get(source);
      for(let i=0;i+words.length<=tokens.length;i++){
       if(words.every((word,j)=>word===tokens[i+j].key))yield [tokens[i].start,tokens[i+words.length-1].end];
      }
     }
     let speech=false;
     const mode=control('Speech-friendly matching',()=>{
      setMode(!speech);
      if(term.value.trim())search.onclick();
     });
     function setMode(enabled){
      speech=enabled;resetFinder();
      mode.setAttribute('aria-pressed',String(enabled));
      mode.textContent=enabled?'Switch to exact matching':'Speech-friendly matching';
      term.placeholder=enabled?'Words in order, e.g. E M A twenty':'Exact phrase, including case';
      term.setAttribute('aria-label',enabled?'Speech-friendly wording in displayed excerpts':'Exact wording in displayed excerpts');
     }
     setMode(false);
     function matchIndex(hits){
      const files=new Map();
      hits.forEach(({source},i)=>{
       if(!files.has(source.file))files.set(source.file,i);
      });
      const positions=[...files.values()];
      const jumps=new Map();
      positions.forEach((start,i)=>jumps.set(hits[start].source.file,{
       next:positions[(i+1)%positions.length],previous:positions[(i+positions.length-1)%positions.length]
      }));
      return {hits,jumps,position:0};
     }
     function lookupPhrase(phrase,words){
      const cacheKey=words?'speech:'+JSON.stringify(words):'exact:'+phrase;
      const cached=recentMatches.get(cacheKey);
      if(cached){
       recentMatches.delete(cacheKey);recentMatches.set(cacheKey,cached);
       return cached;
      }
      const hits=[];
      const seen=new Map();
      for(const source of sources){
       for(const [at,end] of findSpans(source,phrase,words)){
        const key=JSON.stringify([source.file,source.offset+at,source.offset+end]);
        const quoted=at>=source.start&&end<=source.end;
        const prior=seen.get(key);
        if(prior!==undefined){
         // Prefer an actual citation over the same location in surrounding context.
         if(quoted&&!hits[prior].quoted)hits[prior]={source,at,end,quoted};
         continue;
        }
        seen.set(key,hits.length);hits.push({source,at,end,quoted});
       }
      }
      const entry={all:matchIndex(hits),quoted:null};
      if(recentMatches.size>=6)recentMatches.delete(recentMatches.keys().next().value);
      recentMatches.set(cacheKey,entry);
      return entry;
     }
     const search=control('Find wording',()=>{
      resetFinder();
      const phrase=term.value;
      if(!phrase.trim()||phrase.length>120){
       result.append(element('p','','Enter 1 to 120 characters, including the original capitalization.'));return;
      }
      const words=speech?speechTokens(phrase).map(t=>t.key):null;
      if(words&&!words.some(word=>/[\p{L}\p{N}]/u.test(word))){
       result.append(element('p','','Enter a word or number. Use exact matching to find punctuation alone.'));return;
      }
      const entry=lookupPhrase(phrase,words);
      if(!entry.all.hits.length){
       result.append(element('p','',speech?'No matching word sequence in the displayed excerpts. Try fewer words or switch to exact matching.':'No exact match in the displayed excerpts. Check capitalization and spacing. Other parts of your files were not searched.'));return;
      }
      renderMatches(phrase,entry,false);
     });
     function renderMatches(phrase,entry,quoted){
      if(term.value!==phrase)return;
      resetFinder();
      const bucket=quoted?(entry.quoted??=matchIndex(entry.all.hits.filter(hit=>hit.quoted))):entry.all;
      hits=bucket.hits;
      const files=bucket.jumps;
      navigate=request=>{
       if(!live()||term.value!==phrase)return 'Find wording in the displayed excerpts first.';
       const {action}=request;
       if(action==='quotes'||action==='all')renderMatches(phrase,entry,action==='quotes');
       else if(!hits.length)return 'No matches in this view. Try “all matches”.';
       else if(action==='locate'){locate.onclick();return 'Source opened in private results.';}
       else if(action==='nextFile'||action==='previousFile'){
        if(files.size<2)return 'Only one matching file in this view.';
        fileJump(action==='nextFile'?'next':'previous');
       }else{
        const i=action==='number'?(request.index===Infinity?hits.length:request.index)-1:position+(action==='next'?1:-1);
        if(!hits[i])return action==='number'?'Choose a match from 1 to '+hits.length+'.':'No more matches in that direction.';
        show(i);
       }
       result.scrollIntoView?.({block:'nearest'});
       return 'Updated private matches.';
      };
      const scope=control(quoted?'All matches':'Quoted matches only',()=>renderMatches(phrase,entry,!quoted));
      if(!hits.length){
       tools.append(scope);result.append(element('p','','No matches entirely inside the quoted passages. Check all matches for surrounding context.'));return;
      }
      const previous=control('Previous match',()=>show(position-1)),next=control('Next match',()=>show(position+1));
      const fileJump=direction=>show(files.get(hits[position].source.file)[direction]);
      const another=control('Next file',()=>fileJump('next'));
      const priorFile=control('Previous file',()=>fileJump('previous'));
      const locate=control('Open matching excerpt',()=>{
       const hit=hits[position];if(!hit||term.value!==phrase)return;
       forgetSelection();selected={...hit,match:true,phrase,speech};
       contexts.forEach((d,i)=>d.open=i===hit.source.index);
       contexts[hit.source.index].children[0].focus();
      });
      const navigation=[previous,next,...(files.size>1?[priorFile,another]:[]),locate,scope];
      tools.append(...navigation);
      function show(i){
       if(!live()||!tools.contains(previous)||!hits[i]||term.value!==phrase)return;
       bucket.position=position=i;previous.disabled=i===0;next.disabled=i===hits.length-1;
       const {source,at,end}=hits[i],absolute=source.offset+at;
       forgetSelection();selected={source,at,end,match:true,phrase,speech};
       const region=at>=source.start&&end<=source.end?'Inside the quoted passage':
        end<=source.start?'Before the quoted passage':at>=source.end?'After the quoted passage':'Crosses the quote boundary';
       const text=element('p'),start=Math.max(0,at-100),stop=Math.min(source.excerpt.length,end+100);
       text.append(source.excerpt.slice(start,at),element('mark','',source.excerpt.slice(at,end)),source.excerpt.slice(end,stop));
       result.replaceChildren();
       result.append(element('strong','','Match '+(i+1)+' of '+hits.length+' • '+files.size+' file'+(files.size===1?'':'s')),
        element('p','',source.file+' • result '+(source.index+1)+' • characters '+absolute+'–'+(source.offset+end-1)),
        element('small','',region+(speech?' • speech-friendly match, original wording shown':'')+(source.clipped?' • excerpt clipped':'')),text);
      }
      advance=delta=>show((position+delta+hits.length)%hits.length);
      show(bucket.position);
     }
     term.oninput=resetFinder;
     term.onkeydown=event=>{
      if(event.isComposing)return;
      if(event.key==='Enter'||event.key==='Escape'){
       event.preventDefault();event.stopPropagation();
       if(!live()||event.repeat)return;
       if(event.key==='Enter'){
        if(advance)advance(event.shiftKey?-1:1);else search.onclick();
       }else{clearMatches();finder.open=false;summary.focus();}
      }
     };
     finder.ontoggle=()=>{if(!finder.open)clearMatches();};
     finder.append(summary,element('p','','Search only these displayed excerpts. Matching words alone do not verify a claim.'),
      element('small','','Enter finds the next match. Shift+Enter goes back. Recent phrases resume here until you clear or close the finder.'),
      mode,element('small','','Optional matching ignores case and punctuation between words. Try “E M A twenty” or “minus one point two five percent”.'),
      term,search,control('Clear searches',()=>{clearMatches();term.focus();}),tools,result);
     reading.followup=request=>{
      const age=Date.now()-openedAt;
      if(!canNavigate()||!reading.contains(finder)||age<0||age>=300000)
       return 'Open fresh private Library results to continue.';
      if(request.action==='explain')return explainSelection(request);
      if(['pair','shared','left','right','sourceA','sourceB','figures'].includes(request.action))
       return compareTurn?compareTurn(request):'Choose a view with two verified passages.';
      if(request.action==='clear'){clearMatches();finder.open=false;return 'Private excerpt search cleared.';}
      if(request.action==='find'&&request.phrase.trim()&&request.phrase.length<=120&&!/[\r\n]/.test(request.phrase)){
       finder.open=true;setMode(request.speech);term.value=request.phrase;search.onclick();
       result.scrollIntoView?.({block:'nearest'});
       return 'Search shown in private results.';
      }
      if(request.action==='help'||request.action==='find'||!navigate)
       return 'Try “find "Gold" in these excerpts” with up to 120 characters.';
      return navigate(request);
     };
     finder.append(element('small','','In Ask, type “find "your phrase" in these excerpts”, “next match” or “open matching excerpt”.'));
     finder.append(element('small','','Ask “Which file is this match from?” or “Show the quote boundaries”.'));
     reading.append(finder,evidence);
    }
   }
   for(const row of data.rows){
    const article=element('article','ac-vault-file'),details=element('details'),body=element('p');
    article.tabIndex=-1;articles.push(article);contexts.push(details);
    const index=articles.length-1;
    const action=(label,run)=>{
     const button=element('button','',label);button.type='button';
     button.onclick=()=>{
      if(!canNavigate()||!reading.contains(article))return;
      run();
     };
     article.append(button);
    };
    const start=row.quoteOffset-row.offset;
    let highlight;
    if(Number.isInteger(start)&&start>=0&&row.quote&&row.excerpt.slice(start,start+row.quote.length)===row.quote){
     highlight=element('mark','',row.quote);highlight.tabIndex=-1;
     body.append(row.excerpt.slice(0,start),highlight,row.excerpt.slice(start+row.quote.length));
    }else body.textContent=row.excerpt;
    details.append(element('summary','',row.clipped?'View context (first 1,400 characters)':'View context'),body);
    article.append(element('small','',row.file+' • passage starts at character '+row.quoteOffset+(row.partial?' • partial match':'')),element('p','',row.quote),details);
    if(highlight)action('Locate passage',()=>{selectPassage(index);details.open=true;highlight.focus();});
    if(data.rows.length>1)action('Only this context',()=>{
     selectPassage(index);
     for(const context of contexts)context.open=context===details;
     details.children[0].focus();
    });
    if(row.comparison){
     article.append(element('strong','',row.comparison));
     if(index>0)action('Compare contexts',()=>{
      for(const [i,context] of contexts.entries())context.open=i===0||i===index;
      articles[0].focus();
     });
    }
    if(row.missing?.length)article.append(element('small','','Missing search terms — '+row.missing.join(', ')));
    if(row.also?.length)article.append(element('small','','Same passage also found in '+row.also.join(' · ')));
    reading.append(article);
   }
   if(focusInside&&identityReady&&!disposed&&!document.hidden&&!panel.hidden)close.focus({preventScroll:true});
  }
 });
 localOnly.addEventListener('change',()=>reader?.reset());
 const greetingHeading=hello.querySelector('b'),defaultGreeting=greetingHeading.textContent;
 function refreshGreeting(){if(brain?.greeting)greetingHeading.textContent=brain.greeting(defaultGreeting);}
 refreshGreeting();
 let trendHelp=null;
 function resetConversation(){clearTrendHelp();window.AureumPetTasks?.clearSetupQuestion?.(petWorld);live?.stopDictation?.();reader?.reset();brain?.remember(null);lastDesk=null;talked=[];try{sessionStorage.removeItem(talkKey);}catch{}moods?.voice?.reset();clearRecovery();history=[];log.replaceChildren();lastTask='';latestReply='';copy.disabled=true;refreshJump();}
 stop.onclick=()=>planning?.abort();
 async function prepareTalk(q){
  const controller=new AbortController();
  planning=controller;stop.hidden=false;
  let timer;
  const interrupted=new Promise(resolve=>controller.signal.addEventListener('abort',()=>resolve(''),{once:true}));
  const optional=Promise.race([
   Promise.resolve().then(()=>skills?.mood()||'').catch(()=>''),
   new Promise(resolve=>{timer=setTimeout(()=>resolve(''),180);}),interrupted
  ]);
  try{
   const firstSaved=await vault?.begin(q);
   const now=await optional;
   if(controller.signal.aborted||disposed||!identityReady)return null;
   return {firstSaved,now};
  }catch(error){
   if(controller.signal.aborted||disposed||!identityReady)return null;
   throw error;
  }finally{
   clearTimeout(timer);
   if(planning===controller){planning=null;stop.hidden=true;}
  }
 }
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
 function message(role,value,remember=true,persist=true,transient=!remember,silent=false,routeStatus=null){if(disposed||!identityReady)return;const follow=nearLatest(),previous=log.scrollTop;const text=String(value||'').slice(0,5000),row=element('div','ac-message');row.dataset.role=role;if(transient)row.dataset.transient='true';row.append(element('small','',role==='user'?'You':name),element('span','',text));log.append(row);let removed=0;while(log.children.length>30){removed+=log.firstElementChild.offsetHeight+8;log.firstChild.remove();}if(follow||role==='user')scrollLatest();else{log.scrollTop=Math.max(0,previous-removed);refreshJump();}if(role==='assistant'){if(!silent&&(remember||transient)){if(live?.on())live.reply(text,routeStatus);else moods?.voice?.reply(text);}latestReply=text;copy.disabled=!text;}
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
 function toggle(on){if(disposed||!identityReady)return;if(!on){live?.stopDictation?.();reader?.reset();}panel.hidden=!on;pet.setAttribute('aria-expanded',String(on));pet.setAttribute('aria-label',(on?'Minimise ':'Open ')+name+' assistant');if(on){refreshGreeting();extra?.open();context();refreshJump();lookAround();vault?.ensure().catch(e=>{if(!disposed)status.textContent=e.message;});if(!vault?.focusView())input.focus({preventScroll:true});}else{options.open=false;closeResearchTools();}}
 function working(on){busy=on;if(on)moods?.start();else moods?.finish();root.dataset.working=String(on);submit.disabled=on;vault?.setBusy(on);shortcuts.querySelectorAll('button').forEach(b=>b.disabled=on);}
 const chartPage=['/pro','/charts','/charts-pro.html'].includes(route);
 shortcuts.setAttribute('aria-label','Suggested workspace commands');
 for(const [label,cmd] of (chartPage?[['Brief me','Brief me'],['Get ready','Get me ready for this chart'],['Chart layout','Show chart layout'],['Latest backtest','Show the latest chart backtest']]:[['Brief me','Brief me'],['Gold ready','Get me ready for gold'],['Open trades','Open trades'],['Today','How did we do today?'],['Astraea','open Astraea'],['X Charts','open X Charts'],['Macro Desk','open Macro Desk']])){const b=element('button','',label);b.type='button';b.onclick=()=>ask(cmd);shortcuts.append(b);}
 const nextIdea=element('button','','Next idea');nextIdea.type='button';nextIdea.onclick=()=>{const saved=input.value;ask('What should we do next?');input.value=saved;};shortcuts.append(nextIdea);
 const reviewBox=element('section','ac-review-box');reviewBox.hidden=true;reviewBox.setAttribute('aria-label','Review historical chart backtest');
 const reviewFacts=element('p','ac-status'),approveBacktest=element('button','','Run reviewed backtest'),cancelBacktest=element('button','','Cancel review');
 approveBacktest.type=cancelBacktest.type='button';const reviewControls=element('div','ac-shortcuts');reviewControls.append(approveBacktest,cancelBacktest);reviewBox.append(reviewFacts,reviewControls);
 const refreshBacktest=element('button','','Refresh review');
 refreshBacktest.type='button';reviewControls.append(refreshBacktest);
 let pendingBacktest=null,reviewGeneration=0;
 const reviewNotes=new Map();
 function clearReviewNotes(){for(const note of reviewNotes.values()){note.textContent='';note.hidden=true;}}
 for(const [topic,label] of [['candles','Check candle coverage'],['backtest','Inspect last result']]){
  const button=element('button','',label),note=element('p','ac-status');
  button.type='button';note.hidden=true;note.setAttribute('aria-live','polite');
  reviewControls.append(button);reviewBox.append(note);reviewNotes.set(topic,note);
  button.onclick=()=>{
   if(!pendingBacktest||disposed||busy||!identityReady)return;
   const before=pendingBacktest;
   let current;
   try{current=reviewSetup();}catch{clearBacktest();status.textContent='Cannot verify the setup. Review again in X Charts.';return;}
   if(current.adapter!==before.adapter||current.summary!==before.summary){
    stageBacktest(current,'Setup changed. Check the updated review before inspecting reports.');return;
   }
   let report;
   try{report=current.adapter.readReport?.(topic);}catch{}
   if(before!==pendingBacktest||disposed||!identityReady)return;
   note.textContent=label+' - '+(typeof report==='string'&&report.trim()?report:'Report unavailable. Try again when the chart is ready.');
   note.hidden=false;
  };
 }
 const hideNotes=element('button','','Clear review reports');
 hideNotes.type='button';hideNotes.onclick=clearReviewNotes;reviewControls.append(hideNotes);
 function clearBacktest(){clearReviewNotes();if(status.textContent==='Running historical chart backtest...')status.textContent='Review closed. Check the last chart backtest for results.';reviewGeneration++;pendingBacktest=null;reviewBox.hidden=true;reviewFacts.textContent='';}
 function reviewSetup(){
  const adapter=window.AureumPageCompanion;
  if(!chartPage||!adapter?.prepareBacktest)throw Error('Open X Charts to prepare a historical chart backtest.');
  const plan=adapter.prepareBacktest();
  if(typeof plan?.summary!=='string'||!plan.summary.trim()||typeof plan.run!=='function')throw Error('Setup incomplete. Check X Charts and review again.');
  return {adapter,plan,summary:plan.summary,time:Date.now()};
 }
 function stageBacktest(next,notice){
  if(disposed||!identityReady)return;
  clearBacktest();
  try{
   pendingBacktest=next||reviewSetup();reviewFacts.textContent=pendingBacktest.summary;reviewBox.hidden=false;
   status.textContent=notice||'Review the setup, then choose Run reviewed backtest. Nothing has run.';
   approveBacktest.focus({preventScroll:true});
  }catch(e){message('assistant',e.message||'Chart backtest is unavailable.',false);status.textContent='No backtest started';}
 }
 refreshBacktest.onclick=()=>{if(!busy&&pendingBacktest)stageBacktest(null,'Review refreshed. Nothing has run.');};
 approveBacktest.onclick=async()=>{
  if(busy||!pendingBacktest||disposed||!identityReady)return;
  if(input.value.trim()){status.textContent='Unsent instructions. Send or clear them before starting the backtest.';input.focus({preventScroll:true});return;}
  let current;
  try{current=reviewSetup();}catch{clearBacktest();status.textContent='Cannot verify the setup. Review again in X Charts.';return;}
  if(current.adapter!==pendingBacktest.adapter||current.summary!==pendingBacktest.summary)
   return stageBacktest(current,'Chart setup changed. Review the updated setup before running.');
  const age=current.time-pendingBacktest.time;
  if(age<0||age>=300000)return stageBacktest(current,'Five-minute review expired. Check the refreshed setup before running.');
  const {plan,adapter,summary}=pendingBacktest;clearBacktest();
  const generation=reviewGeneration,active=()=>!disposed&&identityReady&&generation===reviewGeneration;
  working(true);status.textContent='Running historical chart backtest...';
  try{
   const result=await plan.run();
   if(!active())return;
   if(adapter!==window.AureumPageCompanion){status.textContent='Chart connection changed. Check the last chart backtest before trying again.';return;}
   if(typeof result!=='string'||!result.trim())throw Error('No readable result returned. Check the last chart backtest before retrying.');
   lastTask=result;message('assistant',lastTask,false);status.textContent='Historical result ready for '+summary;moods?.outcome('success');
  }catch(e){
   if(!active())return;
   lastTask=e?.message||'Chart backtest did not complete.';message('assistant',lastTask,false);status.textContent='Backtest not completed';moods?.outcome('error');
  }finally{
   if(!disposed)working(false);
   if(active()&&!panel.hidden&&(document.activeElement===document.body||reviewBox.contains(document.activeElement)))input.focus({preventScroll:true});
  }
 };
 reviewBox.onkeydown=e=>{
  if(e.key==='Escape'&&!e.defaultPrevented&&!e.isComposing&&pendingBacktest){
   e.preventDefault();e.stopPropagation();cancelBacktest.onclick();
  }
 };
 cancelBacktest.onclick=()=>{clearBacktest();status.textContent='Review cancelled. Nothing was run.';input.focus({preventScroll:true});};
 if(chartPage){const preview=element('button','','Review chart backtest');preview.type='button';preview.onclick=()=>{if(input.value.trim()){status.textContent='Draft preserved. Send or clear it before opening a review.';input.focus({preventScroll:true});return;}ask('Review chart backtest setup');};shortcuts.append(preview);}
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
 let lastTopicAt=0,refreshCancel=null;
 const seen=()=>lastDesk||(chartPage&&context(false).market?{intent:'price',market:context(false).market}:null);
 let pendingDeparture=null,carriedRequest=null;
 function queueDeparture(target,source,carried,siteLink=false,ready=null){
  pendingDeparture?.();
  const button=element('button','ac-restore','Stay here'),hold=element('button','ac-restore','Pause navigation');
  hold.type=button.type='button';feedback.append(hold);feedback.append(button);
  const started=Date.now();
  let paused=false;
  const doc=typeof document==='undefined'?null:document;
  const listeners=[];
  const watch=(type,handler,owner=doc)=>{
   if(!owner?.addEventListener||!owner.removeEventListener)return;
   owner.addEventListener(type,handler,true);
   listeners.push([owner,type,handler]);
  };
  const clear=()=>{
   pendingDeparture=null;
   for(const [owner,type,handler] of listeners)owner.removeEventListener(type,handler,true);
   button.remove();hold.remove();
  };
  const cancel=()=>{
   if(pendingDeparture!==cancel)return;
   const returnFocus=doc?.activeElement===button||doc?.activeElement===hold;
   clear();
   if(returnFocus&&!disposed&&identityReady&&!doc.hidden&&typeof input!=='undefined'&&!input.disabled)
    try{input.focus?.({preventScroll:true});}catch{}
   if(carried)try{if(sessionStorage.getItem(carryKey)===carried)sessionStorage.removeItem(carryKey);}catch{}
   if(!disposed&&identityReady)status.textContent='Page change cancelled.';
  };
  const stop=reason=>{cancel();if(!disposed&&identityReady)status.textContent=reason;};
  const proceed=()=>{
   if(pendingDeparture!==cancel)return;
   if(disposed||!identityReady||busy||location.href!==source)return cancel();
   const elapsed=Date.now()-started;
   if(elapsed<0||elapsed>=(paused?30000:5000))return stop('Page request expired. Please ask again.');
   if(typeof document!=='undefined'&&document.hidden)return stop('Stayed here because the page was in the background.');
   if(doc?.querySelector?.('dialog[open]'))return stop('Stayed here because a dialog needs attention.');
   const modal='[aria-modal="true"]:is([role="dialog"],[role="alertdialog"])';
   if(Array.from(doc?.querySelectorAll?.(modal)||[]).some(node=>node.matches?.(modal)&&
      !node.closest('[hidden],[inert],[aria-hidden="true"]')&&node.getClientRects().length&&getComputedStyle(node).visibility==='visible'))
    return stop('Stayed here because a dialog needs attention.');
   if(typeof input!=='undefined'&&input.value?.trim())return stop('Stayed here to keep your unfinished message.');
   try{
    if(ready&&!ready())return stop('Stayed here. Chart work or page access changed.');
    if(!petWorld.canGo(target)||siteLink&&(!destinations.has(target)||!linkAllows(target))||carried&&(!linkAllows('/pro')||sessionStorage.getItem(carryKey)!==carried)){
     stop('Destination or pending chart steps changed. Please ask again.');return;
    }
    location.assign(target);
    clear();
   }catch{stop('Could not open that page.');}
  };
  button.onclick=cancel;pendingDeparture=cancel;
  if(doc?.hidden)return stop('Stayed here because the page was in the background.');
  watch('contextmenu',event=>{
   if(event.isTrusted&&!paused)hold.onclick();
  });
  watch('wheel',event=>{
   if(paused||!event.isTrusted||!(event.deltaX||event.deltaY))return;
   const control=event.composedPath?.()[0]||event.target;
   if(control?.matches?.('canvas'))hold.onclick();
  });
  watch('dragstart',event=>{
   if(event.isTrusted)stop('Stayed here while you drag an item.');
  });
  watch('reset',event=>{
   if(event.isTrusted)stop('Stayed here so you can review the reset form.');
  });
  watch('dragenter',event=>{
   if(event.isTrusted&&Array.from(event.dataTransfer?.types||[]).includes('Files'))
    stop('Stayed here to let you finish dropping files.');
  });
  let pressing=false;
  watch('pointerdown',event=>{
   if(paused||!event.isTrusted||event.button!==0||event.isPrimary===false)return;
   const pressed=event.composedPath?.()[0]||event.target;
   if(pressed?.matches?.('canvas')||pressed?.closest?.('[role="slider"],[role="scrollbar"]')){
    hold.onclick();return;
   }
   if(event.target!==hold&&event.target!==button&&!event.composedPath?.().some(node=>node===hold||node===button))return;
   pressing=true;
   const left=5000-(Date.now()-started);
   if(left<=0||left>5000)return cancel();
   setTimeout(()=>{if(pressing&&!paused&&pendingDeparture===cancel)cancel();},left);
  });
  watch('pointercancel',()=>{if(pressing&&!paused)cancel();});
  watch('keydown',event=>{
   if(!paused&&event.isTrusted&&!event.isComposing&&!event.altKey&&!event.metaKey&&!event.ctrlKey&&
      /^(?:Arrow(?:Left|Right|Up|Down)|PageUp|PageDown|Home|End)$/.test(event.key)){
    const control=event.composedPath?.()[0]||event.target;
    if(control?.matches?.('canvas,input[type="range"],[role="slider"],[role="scrollbar"]')){
     hold.onclick();return;
    }
   }
   if(event.key==='Tab'&&event.isTrusted&&!event.isComposing&&!event.defaultPrevented&&!event.altKey&&!event.metaKey&&!event.ctrlKey){
    if(!paused)hold.onclick();
    return;
   }
   if(event.key!=='Escape'||event.isComposing||event.defaultPrevented)return;
   if(typeof root!=='undefined'&&event.composedPath?.().includes(root))event.preventDefault();
   cancel();
  });
  watch('compositionstart',event=>{
   if(event.isTrusted)stop('Stayed here to let you finish typing.');
  });
  watch('submit',event=>{
   if(event.isTrusted)stop('Page change cancelled while submitting a form.');
  });
  watch('invalid',event=>{
   if(event.isTrusted)stop('Stayed here so you can correct the form.');
  });
  watch('beforeprint',()=>stop('Stayed here while you print.'),doc?.defaultView);
  watch('fullscreenchange',()=>stop('Page change cancelled because fullscreen changed.'));
  watch('focusin',event=>{
   if(paused||!event.isTrusted||event.target===input||typeof root!=='undefined'&&root.contains?.(event.target))return;
   const control=event.composedPath?.()[0]||event.target;
   if(control?.isContentEditable||control?.matches?.('textarea:enabled,input:enabled:not([type="hidden"]),select:enabled,[role="textbox"],[role="combobox"]'))hold.onclick();
  });
  watch('pagehide',cancel,doc?.defaultView);
  watch('popstate',cancel,doc?.defaultView);
  watch('hashchange',cancel,doc?.defaultView);
  watch('click',event=>{
   if(!event.isTrusted||event.defaultPrevented||event.button!==0||event.ctrlKey||event.metaKey||event.shiftKey||event.altKey)return;
   const target=event.composedPath?.()[0]||event.target;
   if(target?.matches?.('input[type="file"]')||target?.closest?.('label')?.control?.type==='file'){
    stop('Stayed here while you choose files.');return;
   }
   const link=target?.closest?.('a[href]')||event.composedPath?.().find(node=>node?.matches?.('a[href]'))||event.target?.closest?.('a[href]');
   if(link&&!link.hasAttribute('download')&&(!link.target||link.target.toLowerCase()==='_self'))cancel();
  });
  watch('input',event=>{
   if(event.isTrusted)stop('Stayed here to protect your latest edit.');
  });
  watch('visibilitychange',()=>{
   if(doc.hidden)stop('Stayed here because the page was in the background.');
  });
  hold.onclick=()=>{
   if(pendingDeparture!==cancel)return;
   if(paused)return proceed();
   const elapsed=Date.now()-started;
   if(elapsed<0||elapsed>=5000||disposed||!identityReady||busy||location.href!==source)return cancel();
   pressing=false;paused=true;hold.textContent='Continue navigation';
   status.textContent='Page change paused. Continue within 30 seconds of the request.';
   setTimeout(()=>{if(pendingDeparture===cancel)stop('Paused page request expired. Please ask again.');},30000-elapsed);
  };
  setTimeout(()=>{if(!paused&&!pressing)proceed();},700);
 }
 function siteChoices(text){
  const q=text.trim().toLowerCase().replace(/^please +/,'').replace(/[?!. ]+$/,'').replace(/\s+/g,' ');
  const currentPath=({'/charts':'/pro','/charts-pro.html':'/pro','/markets.html':'/markets','/macro':'/macro-desk','/macro-desk.html':'/macro-desk','/live.html':'/live','/toolbox.html':'/toolbox','/backtest.html':'/backtest','/index.html':'/','/market-structure.html':'/equinox'})[location.pathname]||location.pathname;
  const ranked=/^(open|preview) (nearest available site link|immediate (?:next|previous) site link|available site link number ([1-9]\d?)|first available site link with ([1-9]\d?) fallbacks?) in (.+)$/.exec(q);
  const counted=/^(open|preview) site link (.+?) if (at least|exactly) ([1-9]\d?) of (.+?) are available$/.exec(q);
  if(ranked||counted){
   if(disposed||!identityReady||busy)return true;
   const request=ranked||counted,labels=request[5].split(/, *(?:and )?| and /);
   if(counted)labels.unshift(counted[2]);
   const paths=labels.map(k=>Object.hasOwn(navigation,k)?navigation[k]:null);
   if(paths.length>12||paths.length<2||new Set(paths).size!==paths.length||paths.some(p=>!destinations.has(p))){
    status.textContent='Choose 2 to 12 distinct known site links. Stayed here.';return true;
   }
   const index=paths.indexOf(currentPath);
   const choose=()=>{
    try{
     const allowed=paths.map(p=>petWorld.canGo(p)&&linkAllows(p));
     if(counted){
      const count=allowed.slice(1).filter(Boolean).length,n=Number(counted[4]);
      if(allowed[0]&&(counted[3]==='exactly'?count===n:count>=n))return paths[0];
      return;
     }
     const available=paths.filter((_,i)=>allowed[i]);
     if(ranked[3])return available[Number(ranked[3])-1];
     if(ranked[4])return available.length>Number(ranked[4])?available[0]:undefined;
     if(index<0)return;
     if(ranked[2].startsWith('immediate')){
      const i=index+(ranked[2].includes('next')?1:-1);
      return allowed[i]?paths[i]:undefined;
     }
     for(let gap=1;gap<paths.length;gap++){
      const left=allowed[index-gap],right=allowed[index+gap];
      if(left&&right)return 'tie';
      if(left||right)return paths[left?index-gap:index+gap];
     }
    }catch{}
   };
   const target=choose();
   if(target==='tie')status.textContent='Two links are equally close. Choose next or previous. Stayed here.';
   else if(!target)status.textContent='No site link meets those conditions. Check the list and current page. Stayed here.';
   else if(request[1]==='preview'){
    input.value='';status.textContent='Selected site link • '+labels[paths.indexOf(target)]+'. No page change.';
   }else openSiteLink(target,()=>choose()===target);
   return true;
  }
  const relative=/^(open|preview) (next|previous) available site link in (.+)$/.exec(q);
  const fallback=/^(open|preview) site link (.+?) only if (.+?) (?:is|are) unavailable$/.exec(q);
  const dependency=fallback?[q,fallback[1],fallback[2],'only if unavailable',fallback[3]]:/^(open|preview) site link (.+?) (if available with any of|if available with) (.+)$/.exec(q);
  if(relative||dependency){
   if(disposed||!identityReady||busy)return true;
   const labels=(relative?relative[3]:dependency[4]).split(/, *(?:and )?| and /);
   if(dependency)labels.unshift(dependency[2]);
   const paths=labels.map(k=>Object.hasOwn(navigation,k)?navigation[k]:null);
   if(paths.length>12||paths.length<(relative?2:dependency[3]==='if available with any of'?3:2)||paths.some(p=>!destinations.has(p))||new Set(paths).size!==paths.length){
    status.textContent='Choose distinct site links that are all available to check. Stayed here.';return true;
   }
   const index=paths.indexOf(currentPath);
   if(relative&&index<0){status.textContent='Include the current page in the ordered site links.';return true;}
   const order=relative?(relative[2]==='next'?paths.slice(index+1):paths.slice(0,index).reverse()):null;
   const available=p=>petWorld.canGo(p)&&linkAllows(p);
   const choose=()=>{
    try{
     if(relative)return order.find(available);
     const [target,...others]=paths;
     if(!available(target))return;
     const rule=dependency[3];
     const ok=rule==='if available with any of'?others.some(available):rule==='only if unavailable'?!others.some(available):others.every(available);
     if(ok)return target;
    }catch{}
   };
   const target=choose();
   if(!target){status.textContent='No site link meets those conditions. Stayed here.';return true;}
   if((relative||dependency)[1]==='preview'){
    input.value='';status.textContent='Selected site link • '+labels[paths.indexOf(target)]+'. No page change.';
   }else openSiteLink(target,()=>choose()===target);
   return true;
  }
  const match=/^(show available site links|check site links for (.+)|(open first|preview first|open first other|preview first other|open only) available site link from (.+))$/.exec(q);
  if(!match)return false;
  if(disposed||!identityReady||busy)return true;
  const names=match[2]||match[4];
  const items=names?names.split(/, *(?:and )?| and /):Object.keys(navigation);
  if(names&&(items.length>12||items.some(k=>!Object.hasOwn(navigation,k)))){
   status.textContent='Choose up to 12 known site links. Say “show available site links” for choices.';
   return true;
  }
  const routes=new Map();
  for(const label of items){
   const path=navigation[label];
   if(!destinations.has(path)||routes.has(path))continue;
   const here=currentPath===path&&!location.hash&&!location.search;
   let available=false;
   try{available=petWorld.canGo(path)&&linkAllows(path);}catch{}
   routes.set(path,{label,here,available});
  }
  if(match[3]){
   const other=match[3].endsWith(' other');
   const candidates=[...routes].filter(([path])=>!other||path!==currentPath);
   const available=candidates.filter(([,row])=>row.available);
   if(!available.length){
    status.textContent='None of the requested site links are available. Stayed here.';
    return true;
   }
   const [path,row]=available[0];
   if(match[3].startsWith('preview first')){
    input.value='';
    status.textContent='First available • '+row.label+(row.here?' • current page':'')+'. No page change.';
   }else if(match[3]==='open only'){
    if(available.length>1)status.textContent='Several site links are available. Choose one • '+available.map(([,r])=>r.label).join(', ');
    else openSiteLink(path,()=>[...routes.keys()].every(p=>p===path||!petWorld.canGo(p)||!linkAllows(p)));
   }else openSiteLink(path,()=>candidates.find(([p])=>petWorld.canGo(p)&&linkAllows(p))?.[0]===path);
   return true;
  }
  input.value='';
  const rows=[...routes.values()];
  if(match[2])status.textContent=rows.map(r=>r.label+' • '+(r.here?'current page':r.available?'available':'unavailable')).join('\n');
  else{
   const choices=rows.filter(r=>r.available&&!r.here).map(r=>r.label);
   status.textContent=choices.length?'Available site links • '+choices.join(', '):'No other site links verified.';
  }
  return true;
 }
 function openSiteLink(target,ready=null){
  if(disposed||!identityReady||!destinations.has(target))return;
  if(location.pathname===target&&!location.hash&&!location.search){
   status.textContent='Already on this page. Kept the current view.';
   return;
  }
  if(!linkAllows(target)||!petWorld.canGo(target)){
   const alternatives=new Map();
   for(const [label,path] of Object.entries(navigation)){
    if(path===target||path===location.pathname||alternatives.has(path)||!destinations.has(path))continue;
    if(petWorld.canGo(path)&&linkAllows(path))alternatives.set(path,label);
   }
   status.textContent='Page unavailable here.'+(alternatives.size?' Available links • '+[...alternatives.values()].join(', '):' No other links verified.');
   return;
  }
  clearRecovery();input.value='';
  status.textContent='Opening '+(pages[target]||'the selected page')+'…';
  queueDeparture(target,location.href,null,true,ready);
 }
 // Keep preview help outside the spoken receipt, saved transcript and copy buffer.
 function clearTrendHelp(){
  if(!trendHelp)return;
  clearInterval(trendHelp.timer);
  trendHelp.node.remove();
  trendHelp=null;
 }
 function trendAnswer(q){
  const steps=window.AureumPetTasks?.setupReviewTurn?.(q,petWorld);
  return steps?.length===1&&['trendEdit','trendRepair'].includes(steps[0].kind)?steps[0]:null;
 }
 function showTrendHelp(row,step,receipt){
  if(!row||!receipt||!['anchorTrend','trendEdit','trendRepair'].includes(step?.kind))return;
  const options=receipt.trendOptions;
  if(options!=null&&(!Array.isArray(options)||options.length<1||options.length>3||
    !Array.from(options).every(label=>typeof label==='string'&&label.trim())))return;
  if(!receipt.ok&&!options)return;
  const editing=step.kind!=='anchorTrend'||!!options;
  const question=editing&&trendAnswer('cancel edit');
  if(editing?question?.action!=='skip'||!question.token:!step.anchors?.[1])return;
  const seconds=receipt.trendSeconds??Number(/You have (\d+) seconds left\./.exec(receipt.text)?.[1]||0);
  if(editing&&(!Number.isFinite(seconds)||seconds<=0||seconds>30))return;
  const expires=Date.now()+1000*seconds;
  const current=()=>!disposed&&identityReady&&row.isConnected&&(editing?
   Date.now()<expires&&trendAnswer('cancel edit')?.token===question.token:
   window.AureumPetTasks?.drawingPreviewMatches?.(receipt));
  if(!current())return;
  clearTrendHelp();
  const follow=nearLatest(),node=element('div','ac-status');
  if(editing){
   const count=receipt.trendPointCount??Number(/Choose 1 to ([2-5])\./.exec(receipt.text)?.[1]||0);
   const choices=options?options.map((label,i)=>'Option '+(i+1)+' · '+label.trim()):
    Number.isInteger(count)&&count>=2&&count<=5?Array.from({length:count},(_,i)=>'Point '+(i+1)):
    step.action==='insert'&&step.field?[]:['Open','High','Low','Close'];
   node.textContent=options?'Choose a correction or say “use option 1”. You’ll review the line before approval.':
    choices.length?'Say or select one answer. “Cancel edit” keeps the preview.':'Say how many bars ago. “Cancel edit” keeps the preview.';
   const controls=element('div','ac-shortcuts');
   controls.setAttribute('role','group');
   controls.setAttribute('aria-label',options?'Trend line correction options':'Trend line edit answers');
   for(const [i,label] of [...choices,'Cancel edit'].entries()){
    // The supplied descriptions are display text only. Send a fixed command
    // tied to the same question even if a description resembles an instruction.
    const option=options&&i<choices.length;
    const command=option?'use option '+(i+1):label;
    const b=element('button','',label);
    b.type='button';
    if(option){
     b.setAttribute('aria-label',label+'. Preview this correction.');
     b.style.whiteSpace='normal';
     b.style.textAlign='left';
     b.style.maxWidth='100%';
    }else if(i===choices.length)b.setAttribute('aria-label','Cancel edit and keep the trend line preview');
    b.onclick=()=>{
     if(busy||disposed||!identityReady||panel.hidden||trendHelp?.node!==node)return;
     if(!current()){clearTrendHelp();status.textContent='That question expired. Preview the line again.';return;}
     if(input.value.trim()){status.textContent='Draft preserved. Send or clear it before choosing an answer.';input.focus({preventScroll:true});return;}
     ask(command,null,question.token);
    };
    controls.append(b);
   }
   node.append(controls);
  }else{
   const field=step.anchors[1].field==='high'?'low':'high';
   node.textContent='Try saying “read the points” or “move point two to '+field+'”. Say “undo that edit” to go back or “cancel preview” to discard. Approve the drawing separately.';
  }
  row.append(node);
  trendHelp={node,timer:setInterval(()=>{if(trendHelp?.node===node&&!current())clearTrendHelp();},1000)};
  if(follow)scrollLatest();else refreshJump();
 }
 function showSampleChoices(row,receipt){
  if(!receipt?.ok||!row||!receipt.sampleToken||!receipt.sampleOptions?.length)return;
  const token=receipt.sampleToken,follow=nearLatest(),group=element('div','ac-shortcuts');
  group.setAttribute('role','group');group.setAttribute('aria-label','Explore the selected candles');
  for(const [label,command] of receipt.sampleOptions){
   const b=element('button','',label);
   b.type='button';b.title=command;
   b.onclick=()=>{
    if(disposed||!identityReady||busy||panel.hidden||!row.isConnected)return;
    if(input.value.trim()){status.textContent='Send or clear your draft before selecting a candle question.';return;}
    const route=window.AureumPetTasks?.setupReviewTurn?.(command,petWorld)?.[0];
    const current=route?.pinAction==='watch'?(route.draft||route.expected):route?.kind==='sampleReport'?route.previous:route?.sample?.expected;
    if(!current||current.buttonToken!==token){
     group.remove();status.textContent='That selection changed. Ask for a new candle review.';return;
    }
    group.remove();ask(command);
   };
   group.append(b);
  }
  if(group.children.length>5){
   const extra=Array.from(group.children).slice(4);
   const more=element('button','','More ('+extra.length+')');
   more.type='button';
   more.setAttribute('aria-expanded','false');
   for(const action of extra)action.remove();
   more.onclick=()=>{
    if(disposed||!row.isConnected)return;
    const expand=more.getAttribute('aria-expanded')!=='true';
    more.setAttribute('aria-expanded',String(expand));
    more.textContent=expand?'Fewer choices':'More ('+extra.length+')';
    if(expand)group.append(...extra);
    else for(const action of extra)action.remove();
    more.focus({preventScroll:true});
    if(expand&&group.getBoundingClientRect().bottom>log.getBoundingClientRect().bottom)
      log.scrollTop+=group.getBoundingClientRect().bottom-log.getBoundingClientRect().bottom;
   };
   group.append(more);
  }
  row.append(group);
  if(follow)log.scrollTop=log.scrollHeight;
 }
 function showBriefChoices(row,step,receipt){
  if(!receipt?.ok||!row||!['panelReading','chartBrief','briefWatch'].includes(step?.kind)||step.action==='forget')return;
  const follow=nearLatest(),node=element('div','ac-shortcuts');
  node.setAttribute('role','group');node.setAttribute('aria-label','Ask about this chart brief');
  const route=command=>window.AureumPetTasks?.setupReviewTurn?.(command,petWorld)?.[0];
  const panels=step.kind==='panelReading',marking=!!receipt.briefMarkSeconds,watch=step.kind==='briefWatch';
  if(watch&&!receipt.watchSeconds)return;
  const routeId=command=>{
   const candidate=route(command);
   return marking?candidate?.expected:!watch&&candidate?.kind==='briefWatch'?candidate.source:candidate?.token;
  };
  const identify=watch?'Review watch preview':panels?'List the panels':marking?'Review preview':'Repeat the chart brief';
  const token=routeId(identify);
  if(!token)return;
  const until=Date.now()+(receipt.watchSeconds||receipt.briefMarkSeconds||600)*1000;
  const current=()=>!disposed&&identityReady&&row.isConnected&&Date.now()<until&&routeId(identify)===token;
  const choices=watch
    ?[['Past matches','Show past matches'],['Rule','Review watch preview'],['Changes','Compare watch changes'],['Undo','Undo watch edit'],['Redo','Redo watch edit'],['Cancel','Cancel watch preview']]
    :panels
    ?[['Scope','List the panels'],['Changes','What changed across panels?'],['Refresh','Refresh the comparison'],
      ...(receipt.pairView?[['Correlation','What is their correlation?'],['Divergence','Largest divergence']]:
        receipt.frameView?[['Levels','Compare levels across timeframes'],['Overlap','Do the timeframe ranges overlap?']]:
        [['Movers','Which panel moved most?'],['Method','How did you rank them?']])]
    :marking
    ?[['Retests','Mark retests'],['Dashed','Use dashed line'],['Undo edit','Undo that edit'],
      ...(receipt.briefMarkBand?[['Midpoint','Toggle midpoint']]:[]),['Cancel','Cancel preview']]
    :step.action==='reference'||step.review
    ?[['Mark','Mark that'],['Touches','Mark touches'],['Watch touch','Alert me when it touches that'],['Watch close above','Tell me when it closes above that'],['Watch close below','Tell me when it closes below that'],['Evidence','Show the evidence']]
    :step.action==='delta'||step.action==='breaks'
    ?[['Range breaks','Did we break the old range?'],['Refresh','Refresh the brief'],['Previous reading','Repeat the chart brief']]
    :[['Structure','Structure'],['Momentum','Momentum'],['Volatility','Volatility'],
      step.action==='topic'?['Evidence','Show the evidence']:['Compare','Compare with the previous window'],
      ['Changes','What changed since then?']];
  for(const [label,command] of choices){
   const b=element('button','',label);
   b.type='button';b.setAttribute('aria-label',command);b.title=command;
   b.onclick=()=>{
    if(busy||disposed||panel.hidden||trendHelp?.node!==node)return;
    if(!current()||routeId(command)!==token){clearTrendHelp();status.textContent='Ask for a new chart brief.';return;}
    if(input.value.trim()){status.textContent='Draft preserved. Send or clear it before choosing a question.';input.focus({preventScroll:true});return;}
    ask(command);
   };
   node.append(b);
  }
  row.append(node);
  trendHelp={node,timer:setInterval(()=>{if(trendHelp?.node===node&&!current())clearTrendHelp();},5000)};
  if(follow)scrollLatest();else refreshJump();
 }
 async function doSteps(steps,before='',voiceCheck=null){
  clearTrendHelp();
  const source=location.href;carriedRequest=null;
  let done=null;
  try{done=await (voiceCheck?window.AureumPetTasks.runVoicePreview(steps,petWorld,voiceCheck):window.AureumPetTasks.run(steps,petWorld));}catch{}finally{refreshCancel?.remove();refreshCancel=null;}
  if(disposed||!identityReady)return;
  const chartHint=done?.ok&&brain?.observe?.(steps,done);
  const previewMarkets=new Set(window.AureumPetTasks.appliedCharts?.(done)?.map(x=>x.market)||[]);
  const about=steps.length===1&&['prepDraft','setupPreview'].includes(steps[0].do)?(previewMarkets.size===1?[...previewMarkets][0]:null):steps.map(x=>x.market).filter(Boolean).pop();if(about&&(!brain||done?.ok)){lastDesk={intent:'price',market:about};lastTopicAt=Date.now();brain?.remember(lastDesk,chartPage&&context(false).market);}
  const reply=before+(done?.text||'That didn’t work just now. Nothing was changed that I can confirm.');
  const single=!before&&steps.length===1?steps[0].do:null;
  const routeStatus=single==='nextGoal'?done:single==='chartDrawing'?(window.AureumPetTasks.drawingFailure?.(done)||window.AureumPetTasks.drawingPreviewMatches?.(done)||window.AureumPetTasks.dueSpeechLead?.(done,reply)?done:null):
   ['studyRoute','contextRoute','goalMatch','remainingGoals','routeRoutine','routinePricing','resumeScan','routeSubset','pausedStudy'].includes(single)?(window.AureumPetTasks.dueSpeechLead?.(done,reply)?done:done?.ok):null;
  message('assistant',reply,false,true,true,false,routeStatus);const laid=log.lastElementChild?.querySelector('span');if(laid){layOut(laid,reply);log.lastElementChild.classList.add('ac-rich');}
  if(chartPage&&single==='chartDrawing'&&laid){
   if(done?.sampleOptions)showSampleChoices(log.lastElementChild,done);
   else if(['chartBrief','panelReading','briefWatch'].includes(steps[0].kind))showBriefChoices(log.lastElementChild,steps[0],done);
   else showTrendHelp(log.lastElementChild,steps[0],done);
  }
  if(typeof chartHint==='string')message('assistant',chartHint,false,false,true,true);
  lastTask=done?.private?'':reply;context();status.textContent='Ready';moods?.outcome(done?.ok?'success':'error');working(false);
  if(done?.after)setTimeout(done.after,700);if(done?.go)queueDeparture(done.go,source,carriedRequest,false,done.departureReady);
  if(voiceCheck)return done?.ok===true&&single==='setupPreview'&&steps[0].action==='preview';
 }
 // tasks begun on another page end here
 let handoffGeneration=0,handoffEdits=null;
 const studyEditPattern=/^(?:omit indicator (\d+)|set indicator (\d+) period to (\d+)|append indicator ([a-z0-9 ,/.-]{1,64})|convert averages to (ema|sma|wma|hma)) at step (\d+) in$/;
 const shortStudyEdit=mode=>!mode.includes(' at step ')&&mode.endsWith(' in')&&studyEditPattern.test(mode.slice(0,-3)+' at step 1 in');
 async function carryOn(mode='auto'){
  if(!chartPage||disposed||!identityReady)return;
  const generation=++handoffGeneration;
  let raw,left;
  const report=text=>{if(!disposed&&identityReady&&!busy)status.textContent=text;};
  try{
   raw=sessionStorage.getItem(carryKey);
   if(handoffEdits?.raw!==raw)handoffEdits=null;
   if(!raw){if(mode!=='auto')report('No chart handoff pending.');return;}
   if(mode==='cancel'){
    handoffEdits=null;
    sessionStorage.removeItem(carryKey);
    report(sessionStorage.getItem(carryKey)===null?'Chart handoff cancelled.':'Could not confirm cancellation. Review the pending handoff before reloading.');return;
   }
   left=JSON.parse(raw);
  }catch{report('Unable to read the chart handoff.');return;}
  const midnight=new Date(Number.isFinite(left?.at)?left.at:0);midnight.setHours(24,0,0,0);
  const deadline=Number.isFinite(left?.at)?Math.min(left.at+120000,midnight.getTime()):0;
  const fresh=()=>Number.isFinite(left?.at)&&Date.now()>=left.at&&Date.now()<deadline;
  const take=()=>{
   try{
    if(sessionStorage.getItem(carryKey)!==raw)return false;
    handoffEdits=null;
    sessionStorage.removeItem(carryKey);return sessionStorage.getItem(carryKey)===null;
   }catch{return false;}
  };
  if(!fresh()||!Array.isArray(left?.steps)||!left.steps.length||
    !left.steps.every(s=>s&&/^(chart|charts|ind|unind|level|mark|unmark|replay|layout|tool|sight|ask)$/.test(s.do))){
   take();report('Chart handoff expired or invalid. Request a fresh setup.');return;
  }
  const initialDraft=mode==='resume'||mode==='restore target for'?input.value:'';
  const interruption=()=>{
   if(typeof document!=='undefined'){
    if(document.hidden)return 'The chart tab is in the background.';
    if(document.querySelector?.('dialog[open]'))return 'Close the open dialog first.';
   }
   if(input.value!==initialDraft&&input.value.trim())return 'Your draft is still here.';
   return '';
  };
  const actionIssue=()=>typeof window!=='undefined'&&window.AureumPetTasks?.handoffIssue?.(left.steps,Date.now());
  const invalidGroup=()=>{
   const api=typeof window!=='undefined'&&window.AureumPetTasks;
   if(!api?.handoffTarget)return -1;
   return left.steps.findIndex(s=>s.do==='charts'&&(!Array.isArray(s.list)||!s.list.length||s.list.length>4||
    s.list.some(x=>!x||typeof x!=='object'||Array.isArray(x)||
     (x.k!=null&&typeof x.k!=='string')||(x.tf!=null&&typeof x.tf!=='string')||
     (x.k==null?!api.validHandoffFrame?.(x.tf):!api.handoffTarget({market:x.k,frame:x.tf})))));
  };
  const groupProblem=i=>'Check the markets, intervals and panel count at step '+(i+1)+'. Nothing applied.';
  const mismatch=left.steps.findIndex(s=>s.do==='ask'&&s.market&&s.ask?.market&&s.market!==s.ask.market);
  const readingProblem='Conflicting markets for reading step '+(mismatch+1)+'. Skip the reading or request a fresh setup.';
  const badDrawing=left.steps.findIndex(s=>s.do==='level'&&(!Number.isFinite(s.price)||s.price<=0)||s.do==='mark'&&!['day','week','both'].includes(s.what));
  const drawingProblem='Check the drawing at step '+(badDrawing+1)+'. Its price or marking period is invalid.';
  if(mode==='check readiness of'){
   const blockers=[],reason=interruption(),invalid=invalidGroup();
   const issue=actionIssue();
   if(issue)blockers.push(issue);
   if(invalid>=0)blockers.push(groupProblem(invalid));
   if(mismatch>=0)blockers.push(readingProblem);
   if(badDrawing>=0)blockers.push(drawingProblem);
   if(reason)blockers.push(reason);
   if(!onDesk())blockers.push('Chart still loading.');
   else{
    const shown=context(false)||{};
    if(shown.ready===false)blockers.push('Chart still loading.');
    else if(left.target&&!window.AureumPetTasks.handoffTarget(left.target,shown)?.matches)blockers.push('Original target not confirmed.');
   }
   if(!window.AureumPetTasks?.guardHandoff)blockers.push('Reload X Charts to verify pending steps.');
   report((blockers.join(' ')||'Ready for a manual resume.')+' '+Math.ceil((deadline-Date.now())/1000)+'s left. Nothing applied.');
   return;
  }
  if(mode==='check target for'){
   const shown=context(false)||{},target=left.target&&window.AureumPetTasks.handoffTarget(left.target,shown);
   report(!target?'No explicit original target.':shown.ready===false?'Chart still loading.':target.label+(target.matches?' matches the active chart.':' does not match a verified active chart.'));
   return;
  }
  if(mode==='auto'&&left.paused===true){
   report('Chart handoff paused. Say “review chart handoff” for details.');return;
  }
  const names={chart:'switch chart',charts:'select panels',ind:'add indicators',unind:'remove indicators',level:'draw levels',mark:'mark levels',unmark:'remove marks',tool:'chart tool',sight:'adjust view',ask:'fetch reading'};
  const describe=s=>s.do==='layout'?(s.save?'save layout':'load layout'):s.do==='replay'?(s.off?'exit replay':'start replay'):names[s.do];
  if(mode==='help with'){
   const choices=new Set(['check readiness of','map steps in']);
   for(const s of left.steps){
    const command={charts:'review panels in',ind:'review indicators in',unind:'review indicators in',ask:'review readings in',level:'review drawings in',mark:'review drawings in',unmark:'review drawings in',layout:'audit risks in',replay:'review replay in',sight:'review view changes in'}[s.do];
    if(command)choices.add(command);
    if(s.do==='tool'&&s.k==='picture')choices.add('stop before outputs in');
    if(s.do==='tool'&&['traps','odds','ghost','mood'].includes(s.k))choices.add('review view changes in');
   }
   if(handoffEdits?.past.length)choices.add('preview undo in');
   if(handoffEdits?.bookmark)choices.add('restore bookmark in');
   report([...choices].map(c=>c+' chart handoff').join('\n'));return;
  }
  const explain=/^explain step (\d+) in$/.exec(mode);
  if(explain){
   const i=Number(explain[1])-1,s=left.steps[i];
   if(!s){report('Choose a step from 1 to '+left.steps.length+'.');return;}
   const selects=x=>x.do==='chart'||x.do==='charts'||x.do==='layout'&&!x.save||x.do!=='ask'&&(x.market||x.frame);
   const prior=left.steps.slice(0,i).findLastIndex(selects);
   const source=s.do==='ask'?'Reading request':selects(s)?'Selects its own chart or layout':prior>=0?'Uses the chart after step '+(prior+1):'Uses the starting chart';
   const effects=[];
   if(s.do!=='ask')for(let j=i+1;j<left.steps.length;j++){
    const later=left.steps[j];
    if(selects(later))break;
    if(later.do==='layout'&&later.save)effects.push('save '+(j+1));
    if(later.do==='tool'&&later.k==='picture')effects.push('screenshot '+(j+1));
   }
   report('Step '+(i+1)+' • '+describe(s)+' • '+source+(effects.length?' • may affect '+effects.join(', '):''));return;
  }
  if(shortStudyEdit(mode)){
   const matches=left.steps.flatMap((s,i)=>s.do==='ind'?[i+1]:[]);
   if(matches.length!==1){
    report(matches.length?'Choose an indicator step ('+matches.join(', ')+'). Add “at step '+matches[0]+'” before “in chart handoff”.':'No pending indicator additions.');return;
   }
   mode=mode.slice(0,-3)+' at step '+matches[0]+' in';
  }
  if(mode==='map steps in'){
   report(left.steps.map((step,i)=>(i+1)+'. '+describe(step)+' • original '+((handoffEdits?.ids[i]??i)+1)).join('\n'));
   return;
  }
  if(mode==='audit risks in'){
   const rows=[],writes=new Map();
   left.steps.forEach((step,i)=>{
    const n=i+1;
    if(step.do==='unind'||step.do==='unmark')rows.push('Step '+n+' • '+describe(step));
    if(step.do!=='layout')return;
    const key=typeof step.name==='string'?step.name.trim().toLowerCase():'';
    const prior=key&&writes.get(key);
    rows.push('Step '+n+' • '+describe(step)+(prior?(step.save?' • repeats save ':' • follows save ')+prior:''));
    if(key&&step.save)writes.set(key,n);
   });
   report(rows.join('\n')||'No removals or layout actions in this handoff.');
   return;
  }
  const panelLabel=x=>x&&typeof x.k==='string'&&(x.tf==null||typeof x.tf==='string')&&window.AureumPetTasks.handoffTarget({market:x.k,frame:x.tf})?.label;
  if(mode==='review panels in'){
   const rows=[];
   left.steps.forEach((s,i)=>{
    if(s.do!=='charts'||!Array.isArray(s.list))return;
    const changed=handoffEdits&&JSON.stringify(s.list)!==JSON.stringify(handoffEdits.original[handoffEdits.ids[i]].list);
    rows.push('Step '+(i+1)+(changed?' (edited)':'')+' • '+s.list.map((x,j)=>(j+1)+'. '+(panelLabel(x)||'unresolved target')).join(' / '));
   });
   report(rows.join('\n')||'No pending panel groups.');return;
  }
  if(mode==='check panel coverage in'){
   const rows=[];
   left.steps.forEach((s,i)=>{
    if(s.do!=='charts')return;
    const prefix='Step '+(i+1)+' • ';
    if(!Array.isArray(s.list)||!s.list.length||s.list.length>4||!s.list.every(x=>panelLabel(x)&&x.tf)){
     rows.push(prefix+'needs explicit markets and intervals');return;
    }
    const markets=new Set(s.list.map(x=>x.k)),frames=new Set(s.list.map(x=>x.tf)),missing=[];
    for(const k of markets)for(const tf of frames)if(!s.list.some(x=>x.k===k&&x.tf===tf))missing.push(panelLabel({k,tf}));
    const repeated=s.list.flatMap((x,j)=>s.list.findIndex(y=>y.k===x.k&&y.tf===x.tf)<j?[j+1]:[]);
    rows.push(prefix+(missing.length?'missing '+missing.join(', '):'all pairs covered')+(repeated.length?' • duplicate panels '+repeated.join(', '):'')+
      (markets.size*frames.size>4?' • full grid exceeds four panels':''));
   });
   report(rows.join('\n')||'No pending panel groups.');return;
  }
  const namedPanel=/^set ([a-z0-9 /.-]{1,40}) panel to (\d+[mhdw]) at step (\d+) in$/.exec(mode);
  if(namedPanel){
   const k=window.AureumPetTasks.handoffMarket({market:namedPanel[1]}),step=left.steps[Number(namedPanel[3])-1];
   const matches=k&&step?.do==='charts'&&Array.isArray(step.list)?step.list.flatMap((x,j)=>x?.k===k?[j+1]:[]):[];
   if(matches.length!==1){report(matches.length?'Choose a panel number: '+matches.join(', ')+'.':'No matching market at that step.');return;}
   mode='set panel '+matches[0]+' to '+namedPanel[2]+' at step '+namedPanel[3]+' in';
  }
  const pin=/^pin current market at step (\d+) in$/.exec(mode);
  const sortFrames=/^sort panels by interval at step (\d+) in$/.exec(mode);
  const swap=/^swap panels (\d+) and (\d+) at step (\d+) in$/.exec(mode);
  const drop=/^drop panel (\d+) at step (\d+) in$/.exec(mode);
  const interval=/^set panel (\d+) to (\d+[mhdw]) at step (\d+) in$/.exec(mode);
  const replaceMarket=/^change panel (\d+) market to ([a-z0-9 /.-]{1,40}) at step (\d+) in$/.exec(mode);
  const appendPanel=/^append panel ([a-z0-9 /.-]{1,40}) (\d+[mhdw]) at step (\d+) in$/.exec(mode);
  const align=/^align panels to (\d+[mhdw]) at step (\d+) in$/.exec(mode);
  const cross=/^cross markets and intervals at step (\d+) in$/.exec(mode);
  const transpose=/^transpose grid at step (\d+) in$/.exec(mode);
  const uniquePanels=/^deduplicate panels at step (\d+) in$/.exec(mode);
  const isolate=/^keep only ([a-z0-9 /.-]{1,40}) panels at step (\d+) in$/.exec(mode);
  const panelEdit=transpose||uniquePanels||isolate||pin||sortFrames||swap||drop||interval||replaceMarket||appendPanel||align||cross;
  let editIndex,updatedStep;
  if(panelEdit){
   editIndex=Number(panelEdit.at(-1))-1;
   const step=left.steps[editIndex],a=transpose||uniquePanels||isolate||pin||sortFrames||appendPanel||align||cross?0:Number(panelEdit[1])-1,b=swap?Number(swap[2])-1:a;
   if(step?.do!=='charts'||!Array.isArray(step.list)||step.list.length<(appendPanel?1:2)||step.list.length>4||
      !step.list[a]||!step.list[b]||!step.list.every(x=>pin?x&&x.k==null&&x.same===true&&window.AureumPetTasks.validHandoffFrame(x.tf):panelLabel(x))){
    report('Choose valid panels in an explicit comparison. Handoff unchanged.');return;
   }
   if(editIndex!==left.steps.length-1){
    report('Later actions may depend on these panels. Only the final step can be edited.');return;
   }
   const list=step.list.slice();
   if(transpose){
    if(list.length!==4){report('Transposing requires four panels.');return;}
    [list[1],list[2]]=[list[2],list[1]];
   }
   if(uniquePanels){
    if(list.some(x=>!x.tf)){report('Set explicit intervals before removing duplicates.');return;}
    const unique=list.filter((x,i)=>list.findIndex(y=>y.k===x.k&&y.tf===x.tf)===i);
    list.splice(0,list.length,...unique);
   }
   if(isolate){
    const k=window.AureumPetTasks.handoffMarket({market:isolate[1]});
    const selected=list.filter(x=>x.k===k);
    if(!selected.length){report('That market is not in this comparison.');return;}
    list.splice(0,list.length,...selected);
   }
   if(pin){
    const shown=context(false),k=window.AureumPetTasks.handoffMarket(shown);
    if(!onDesk()||shown?.ready===false||!k){report('Wait for a recognized active market before pinning.');return;}
    list.forEach((x,i)=>{list[i]={k,tf:x.tf};});
   }
   if(sortFrames){
    const order=['1m','5m','15m','30m','1h','4h','1d','1w'];
    if(!list.every(x=>order.includes(x.tf))){report('Set an explicit interval on each panel first.');return;}
    list.sort((x,y)=>order.indexOf(x.tf)-order.indexOf(y.tf));
   }
   if(swap)[list[a],list[b]]=[list[b],list[a]];
   if(drop)list.splice(a,1);
   if(interval){
    list[a]={...list[a],tf:interval[2]};
    if(!panelLabel(list[a])||list.some((x,i)=>i!==a&&x.k===list[a].k&&x.tf===list[a].tf)){
     report('Choose a supported interval that keeps this panel distinct.');return;
    }
   }
   if(replaceMarket||appendPanel){
    const k=window.AureumPetTasks.handoffMarket({market:replaceMarket?replaceMarket[2]:appendPanel[1]});
    if(!k){report('Choose one recognized market. Panels unchanged.');return;}
    if(appendPanel){
     if(list.length>=4){report('This comparison already uses all four panels.');return;}
     list.push({k,tf:appendPanel[2]});
    }else if(k!==list[a].k)list[a]={k,tf:list[a].tf};
   }
   if(align)list.forEach((x,i)=>{list[i]={...x,tf:align[1]};});
   if(cross){
    const [x,y]=list;
    if(list.length!==2||!x.tf||!y.tf||x.tf===y.tf||x.k===y.k){
     report('Choose exactly two markets with two different explicit intervals.');return;
    }
    list.splice(0,2,x,{k:x.k,tf:y.tf},{k:y.k,tf:x.tf},y);
   }
   if((pin||replaceMarket||appendPanel||align)&&(!list.every(panelLabel)||new Set(list.map(x=>x.k+':'+(x.tf||''))).size!==list.length)){
    report('Choose supported intervals and distinct market and interval pairs. Panels unchanged.');return;
   }
   updatedStep={...step,list,market:list[0].k};
   if(JSON.stringify(list)===JSON.stringify(step.list)){report('Panels already match.');return;}
  }
  const study=s=>s?.do==='ind'||s?.do==='unind';
  if(mode==='review indicators in'||mode==='find indicator conflicts in'){
   const review=mode==='review indicators in',rows=[],added=new Map();
   left.steps.forEach((s,i)=>{
    if(!study(s)){if(s.do!=='ask')added.clear();return;}
    if(s.market||s.frame)added.clear();
    const step='Step '+(i+1)+' • ',clear=s.do==='unind'&&s.list===null;
    const items=Array.isArray(s.list)?s.list:[];
    const labels=items.map(window.AureumPetTasks.studyLabel);
    if(review){
     rows.push(step+(clear?'remove all indicators':describe(s)+' • '+(labels.map(x=>x||'unknown').join(', ')||'unknown')));
     return;
    }
    if(clear){
     if(added.size)rows.push(step+'clears earlier additions • '+[...added.keys()].join(', '));
     added.clear();return;
    }
    labels.forEach((label,j)=>{
     if(!label)return;
     if(s.do==='ind'){
      if(added.has(label))rows.push(step+'repeats '+label+' from step '+added.get(label));
      added.set(label,i+1);
     }else for(const [key,n] of added){
      if(key===label||items[j].n==null&&key.startsWith(label+' ')){
       rows.push(step+'may remove '+key+' from step '+n);added.delete(key);
      }
     }
    });
   });
   report(rows.join('\n')||(review?'No pending indicators.':'No obvious conflicts within uninterrupted indicator groups.'));return;
  }
  const studyEdit=studyEditPattern.exec(mode);
  if(studyEdit){
   const [,omit,edit,period,append,average,position]=studyEdit;
   editIndex=Number(position)-1;
   const step=left.steps[editIndex],api=window.AureumPetTasks;
   if(step?.do!=='ind'||!Array.isArray(step.list)||!step.list.length||!step.list.every(api.studyLabel)){
    report('Choose a recognized indicator addition step. Handoff unchanged.');return;
   }
   const list=step.list.slice(),index=Number(omit||edit)-1;
   if((omit||edit)&&!list[index]){report('Choose an indicator by its position within the step.');return;}
   if(omit){
    if(list.length===1){report('Only one indicator remains. Use “skip indicator step '+position+' in chart handoff” instead.');return;}
    list.splice(index,1);
   }
   if(edit){
    if(!['ema','sma','wma','hma','rsi','atr'].includes(list[index].t)){
     report('Choose a moving average, RSI or ATR for a period change.');return;
    }
    list[index]={...list[index],n:Number(period)};
   }
   if(append){
    const extra=api.inds(append);
    if(!extra?.length){report('Choose supported indicators to append.');return;}
    list.push(...extra);
   }
   if(average)list.forEach((item,i)=>{
    if(['ema','sma','wma','hma'].includes(item.t))list[i]={...item,t:average};
   });
   const labels=list.map(api.studyLabel);
   if(list.length>8||labels.includes(null)||new Set(labels).size!==list.length){
    report('Choose up to eight distinct indicators with valid periods. Handoff unchanged.');return;
   }
   if(JSON.stringify(list)===JSON.stringify(step.list)){report('No indicator changes needed.');return;}
   updatedStep={...step,list};
  }
  const skipStudy=/^skip indicator step (\d+) in$/.exec(mode),protect=mode==='protect existing indicators in';
  if(protect&&left.steps.some(s=>s.do==='layout'&&!s.save)){
   report('Loading a layout may replace indicators. Handoff unchanged.');return;
  }
  if(skipStudy||protect){
   const chosen=skipStudy?left.steps[Number(skipStudy[1])-1]:null;
   if(skipStudy&&!study(chosen)){report('Choose an indicator step. Handoff unchanged.');return;}
   if(left.steps.some(s=>(skipStudy?s===chosen:s.do==='unind')&&(s.market||s.frame))){
    report('That indicator action also selects a chart. Handoff unchanged.');return;
   }
  }
  const markEdit=/^set marks at step (\d+) to (daily|weekly|both) in$/.exec(mode);
  const omitDrawing=/^skip drawing at step (\d+) in$/.exec(mode);
  const dedupLevels=mode==='deduplicate levels in';
  const markLabel=what=>what==='day'?'previous day':what==='week'?'previous week':what==='both'?'previous day and week':'unresolved period';
  const drawing=s=>s?.do==='mark'||s?.do==='level';
  if(mode==='review drawings in'){
   const rows=[];
   left.steps.forEach((s,i)=>{
    if(!drawing(s)&&s.do!=='unmark')return;
    const label=s.do==='mark'?markLabel(s.what):s.do==='unmark'?'clear marks':s.fromAlert?'alert level':'price line';
    const target=s.market?window.AureumPetTasks.handoffTarget({market:s.market,frame:s.frame})?.label||'unresolved target':s.frame?'interval change':'active chart';
    rows.push('Step '+(i+1)+' • '+label+' • '+target);
   });
   report(rows.join('\n')||'No pending drawing commands.');return;
  }
  if(markEdit){
   editIndex=Number(markEdit[1])-1;
   const step=left.steps[editIndex];
   if(step?.do!=='mark'){report('Choose a previous day or week marking step.');return;}
   const what={daily:'day',weekly:'week',both:'both'}[markEdit[2]];
   if(step.what===what){report('The marking period already matches.');return;}
   updatedStep={...step,what};
  }
  if(omitDrawing){
   const step=left.steps[Number(omitDrawing[1])-1];
   if(!drawing(step)||step.market||step.frame||step.fromAlert){
    report('Choose a drawing without a chart switch or alert link. Handoff unchanged.');return;
   }
  }
  const retime=/^set replay at step (\d+) to (\d+) days? ago in$/.exec(mode);
  const excludeReplay=mode==='exclude readings during replay in';
  const replaySteps=new Set();
  let inReplay=false;
  left.steps.forEach((s,i)=>{
   if(s.do==='replay')inReplay=!s.off;
   else if(inReplay)replaySteps.add(i);
  });
  if(mode==='review replay in'){
   const rows=[];
   left.steps.forEach((s,i)=>{
    if(s.do==='replay'){
     const days=Number.isInteger(s.days)&&s.days>=0&&s.days<=999?s.days:null;
     rows.push('Step '+(i+1)+' • '+(s.off?'exit replay':days===null?'start replay • date unresolved':days===0?'replay today':'replay '+days+' day'+(days===1?'':'s')+' ago'));
    }else if(replaySteps.has(i))rows.push('Step '+(i+1)+' • '+(s.do==='ask'?'reading may use current data':describe(s)));
   });
   report(rows.join('\n')||'No replay commands pending.');return;
  }
  if(retime){
   editIndex=Number(retime[1])-1;
   const step=left.steps[editIndex],days=Number(retime[2]);
   if(step?.do!=='replay'||step.off||days>999){report('Choose a replay start and a distance of 0 to 999 days.');return;}
   const {date,offset,anchor,weekdays,weekday,...rest}=step;
   updatedStep={...rest,days};
  }
  const skipOne=/^skip reading at step (\d+) in$/.exec(mode);
  const restoreOne=/^restore original reading (\d+) in$/.exec(mode);
  const groupMarkets=mode==='group readings by market in',dedup=mode==='deduplicate readings in';
  const readingEdit=/^(prioritize|skip) (news|price|trend|levels) readings in$/.exec(mode);
  const limitReadings=/^limit readings per market to (\d+) in$/.exec(mode);
  const readingKind=s=>['price','news','levels','trend'].includes(s.ask?.intent)?s.ask.intent:null;
  const panelRead=/^(match readings to panels|order readings by panels|keep panel markets|keep shared readings) at step (\d+) in$/.exec(mode);
  let readingBlock;
  if(panelRead){
   const index=Number(panelRead[2])-1,group=left.steps[index];
   if(group?.do!=='charts'||!Array.isArray(group.list)||group.list.length<2||group.list.length>4||!group.list.every(panelLabel)){
    report('Choose an explicit comparison step.');return;
   }
   const markets=[...new Set(group.list.map(x=>x.k))],start=index+1;
   let end=start;
   const types=new Map(markets.map(k=>[k,new Set()])),outside=[],tags=new Map();
   while(left.steps[end]?.do==='ask'){
    const s=left.steps[end],kind=readingKind(s);
    if(!kind||typeof s.market!=='string'||!window.AureumPetTasks.handoffTarget({market:s.market})||
       s.ask.market&&s.ask.market!==s.market||kind==='news'&&!['today','tomorrow','week'].includes(s.ask.period)){
     report('Cannot match reading step '+(end+1)+' to a known market and reading type. Handoff unchanged.');return;
    }
    const tag=kind==='news'?kind+' '+s.ask.period:kind;
    tags.set(end,tag);
    if(types.has(s.market))types.get(s.market).add(tag);
    else outside.push(end);
    end++;
   }
   if(start===end){report('No readings directly follow this comparison.');return;}
   const shared=[...types.get(markets[0])].filter(tag=>markets.every(k=>types.get(k).has(tag)));
   if(panelRead[1]==='match readings to panels'){
    const rows=group.list.map((x,i)=>'Panel '+(i+1)+' • '+panelLabel(x)+' • '+([...types.get(x.k)].join(', ')||'no readings'));
    if(outside.length)rows.push('Other markets at steps '+outside.map(i=>i+1).join(', '));
    report(rows.join('\n')+'\nMatched by market only.');return;
   }
   if(panelRead[1]==='keep shared readings'&&!shared.length){
    report('No reading type is shared by all panel markets. Handoff unchanged.');return;
   }
   readingBlock={start,end,markets,outside,shared,tags};
  }
  const alternate=mode==='alternate markets in',lead=/^lead with ([a-z0-9 /.-]{1,40}) readings in$/.exec(mode);
  const firstMarket=lead&&window.AureumPetTasks.handoffMarket({market:lead[1]});
  if(lead&&!firstMarket){report('Choose one recognized market for the first readings.');return;}
  if(mode==='check reading coverage in'){
   const rows=[],markets=new Map(),types=new Set();
   left.steps.forEach((s,i)=>{
    if(s.do!=='ask')return;
    const label=typeof s.market==='string'&&window.AureumPetTasks.handoffTarget({market:s.market})?.label;
    const kind=readingKind(s);
    if(!label||!kind||s.ask.market&&s.ask.market!==s.market){
     rows.push('Step '+(i+1)+' • unresolved reading');return;
    }
    const type=kind==='news'&&['today','tomorrow','week'].includes(s.ask.period)?kind+' '+s.ask.period:kind;
    if(!markets.has(label))markets.set(label,new Set());
    types.add(type);markets.get(label).add(type);
   });
   for(const [label,have] of markets){
    const missing=[...types].filter(t=>!have.has(t));
    rows.push(label+' • '+[...have].join(', ')+(missing.length?' • missing '+missing.join(', '):' • all requested types'));
   }
   report(rows.join('\n')||'No pending readings.');return;
  }
  if(mode==='review readings in'){
   const rows=left.steps.flatMap((s,i)=>{
    if(s.do!=='ask')return [];
    const kind=readingKind(s),period=kind==='news'&&['today','tomorrow','week'].includes(s.ask.period)?' • '+s.ask.period:'';
    return ['Step '+(i+1)+' • '+(kind||'other reading')+period];
   });
   report(rows.join('\n')||'No pending readings.');
   return;
  }
  if(limitReadings&&(!Number.isSafeInteger(+limitReadings[1])||+limitReadings[1]<1||+limitReadings[1]>16)){
   report('Choose a reading limit from 1 to 16.');return;
  }
  const traceSave=/^trace save at step (\d+) in$/.exec(mode);
  const skipSave=/^skip save at step (\d+) in$/.exec(mode);
  const consolidate=/^keep (first|last) save per layout in$/.exec(mode);
  const beforeLoad=mode==='stop before layout load in';
  const loadLayout=s=>s.do==='layout'&&!s.save;
  const saveLayout=s=>s?.do==='layout'&&s.save===true;
  const firstLoad=beforeLoad?left.steps.findIndex(loadLayout):-1;
  if(beforeLoad&&firstLoad<=0){
   report(firstLoad===0?'The next step loads a layout. Handoff unchanged.':'No pending layout load.');return;
  }
  if(traceSave||skipSave){
   const i=Number((traceSave||skipSave)[1])-1;
   if(!saveLayout(left.steps[i])){report('Choose a pending layout save step.');return;}
   if(traceSave){
    const rows=[];
    for(let j=i-1;j>=0;j--){
     const s=left.steps[j];
     if(s.do==='ask'||saveLayout(s)||s.do==='tool'&&s.k==='picture'&&!s.market&&!s.frame)continue;
     rows.unshift('Step '+(j+1)+' • '+describe(s));
     if(loadLayout(s))break;
    }
    report('Before save '+(i+1)+' • possible chart changes\n'+(rows.join('\n')||'No chart changes queued before this save.'));return;
   }
  }
  const omittedSaves=new Set();
  if(skipSave)omittedSaves.add(Number(skipSave[1])-1);
  if(consolidate||mode==='remove saves from'){
   const byName=new Map();
   left.steps.forEach((s,i)=>{
    if(!saveLayout(s))return;
    if(!consolidate){omittedSaves.add(i);return;}
    if(typeof s.name!=='string'||!s.name.trim())return;
    if(byName.has(s.name))omittedSaves.add(consolidate[1]==='first'?i:byName.get(s.name));
    byName.set(s.name,i);
   });
  }
  if(omittedSaves.size){
   const earliest=Math.min(...omittedSaves);
   if(left.steps.some((s,i)=>i>earliest&&loadLayout(s))){
    report('A later layout load could depend on a save. Say “stop before layout load in chart handoff” to omit the load and following actions.');return;
   }
   if(left.steps.some((s,i)=>omittedSaves.has(i)&&(s.market||s.frame))){
    report('A save also selects a chart. Handoff unchanged.');return;
   }
  }
  const keepZoom=mode==='keep current zoom in',simplify=mode==='simplify switches in';
  const zoomLimit=/^limit zoom runs to (\d+) in$/.exec(mode);
  const switchName=s=>s.do==='sight'&&s.k==='markup'?'market structure':
   s.do==='tool'&&typeof s.k==='string'&&['traps','odds','ghost','mood'].includes(s.k)?s.k:null;
  const zoom=s=>s.do==='sight'&&s.k==='zoom';
  if(mode==='review view changes in'){
   const rows=[];
   left.steps.forEach((s,i)=>{
    const name=switchName(s);
    const label=name?name+(s.on?' on':' off'):zoom(s)?(s.on?'zoom in':'zoom out'):s.do==='sight'&&s.k==='fit'?'fit chart':null;
    if(label)rows.push('Step '+(i+1)+' • '+label+(s.market||s.frame?' • changes chart selection':''));
   });
   report(rows.join('\n')||'No pending view changes.');return;
  }
  const omitView=new Set();
  if(keepZoom||zoomLimit||simplify){
   const cap=zoomLimit&&Number(zoomLimit[1]);
   if(zoomLimit&&(cap<1||cap>8)){report('Choose a zoom limit from 1 to 8.');return;}
   const lastSwitch=new Map();
   let count=0,direction;
   left.steps.forEach((s,i)=>{
    const name=switchName(s);
    if(simplify){
     if(!name||s.market||s.frame||typeof s.on!=='boolean'){lastSwitch.clear();return;}
     if(lastSwitch.has(name))omitView.add(lastSwitch.get(name));
     lastSwitch.set(name,i);return;
    }
    if(keepZoom){
     if(zoom(s)||s.do==='sight'&&s.k==='fit')omitView.add(i);
     return;
    }
    if(!zoom(s)){count=0;return;}
    if(s.market||s.frame||direction!==s.on)count=0;
    direction=s.on;
    if(++count>cap)omitView.add(i);
   });
   if([...omitView].some(i=>left.steps[i].market||left.steps[i].frame)){
    report('A view change also selects a chart. Handoff unchanged.');return;
   }
  }
  const screenshot=s=>s.do==='tool'&&s.k==='picture';
  const skipPictures=mode==='remove screenshots from',beforeOutput=mode==='stop before outputs in';
  const firstOutput=beforeOutput?left.steps.findIndex(s=>screenshot(s)||s.do==='layout'&&s.save):-1;
  if(beforeOutput&&firstOutput<=0){
   report(firstOutput===0?'The next step already saves a layout or takes a screenshot. Handoff unchanged.':'No pending saves or screenshots.');return;
  }
  if(skipPictures&&left.steps.some(s=>screenshot(s)&&(s.market||s.frame))){
   report('A screenshot also selects a chart. Say “stop before outputs in chart handoff” to keep just the earlier steps.');return;
  }
  const reset=mode==='reset edits to',beforeRemoval=mode==='stop before removals in';
  const removal=beforeRemoval?left.steps.findIndex(s=>s.do==='unind'||s.do==='unmark'):-1;
  if(beforeRemoval&&removal<=0){
   report(removal===0?'The next action already removes chart content. Handoff unchanged.':'No removal pending. Handoff unchanged.');
   return;
  }
  const trim=/^stop after step (\d+) in$/.exec(mode);
  const travel=/^(undo|redo) (\d+) edits to$/.exec(mode);
  const undo=mode==='undo edit to'||travel?.[1]==='undo',redo=mode==='redo edit to'||travel?.[1]==='redo';
  const distance=travel?Number(travel[2]):1;
  const restorePart=/^restore step (\d+) from bookmark in$/.exec(mode);
  if(mode==='review omitted steps in'){
   const rows=handoffEdits?.original.flatMap((s,i)=>handoffEdits.ids.includes(i)?[]:['Original '+(i+1)+' • '+describe(s)])||[];
   report(rows.join('\n')||'No steps omitted on this page.');return;
  }
  const revert=/^revert step (\d+) in$/.exec(mode);
  const bookmark=mode==='bookmark edits to',recall=mode==='restore bookmark in';
  if(mode==='inspect changes in'){
   const rows=[];
   handoffEdits?.ids.forEach((id,i)=>{
    const prior=handoffEdits.original[id],next=handoffEdits.actions[id];
    if(prior===next)return;
    if(prior.do==='mark'){
     rows.push('Step '+(i+1)+' • '+markLabel(prior.what)+' → '+markLabel(next.what));return;
    }
    if(prior.do==='replay'){
     const age=s=>Number.isInteger(s.days)?s.days+' days ago':'date unresolved';
     rows.push('Step '+(i+1)+' • replay '+age(prior)+' → '+age(next));return;
    }
    if(!['ind','charts'].includes(prior.do))return;
    const label=prior.do==='ind'?window.AureumPetTasks.studyLabel:panelLabel;
    const summarize=s=>s.list.map(x=>label(x)||'unknown').join(', ');
    rows.push('Step '+(i+1)+' • '+summarize(prior)+' → '+summarize(next));
   });
   report(rows.join('\n')||'No pending panel, marking, replay or indicator changes on this page.');return;
  }
  if(mode==='preview undo in'||mode==='preview bookmark in'){
   const previewMark=mode==='preview bookmark in';
   const prior=previewMark?handoffEdits?.bookmark:handoffEdits?.past.at(-1);
   if(previewMark&&!prior){report('No bookmark for this handoff on this page.');return;}
   if(!prior){report('No handoff edit to undo.');return;}
   const rows=[];
   prior.ids.forEach((id,i)=>{
    const position=handoffEdits.ids.indexOf(id),action=prior.actions[id];
    if(position<0)rows.push('Restore step '+(i+1)+' • '+describe(action));
    else if(action!==handoffEdits.actions[id])rows.push('Revert step '+(i+1)+' • '+describe(action));
    else if(position!==i)rows.push('Move step '+(position+1)+' to '+(i+1));
   });
   handoffEdits.ids.forEach((id,i)=>{if(!prior.ids.includes(id))rows.push('Omit step '+(i+1));});
   report(rows.join('\n')||'No pending changes.');return;
  }
  if(mode==='compare edits to'){
   if(!handoffEdits){report('No edits to compare on this page.');return;}
   const original=handoffEdits.original;
   const omitted=original.flatMap((_,i)=>handoffEdits.ids.includes(i)?[]:[i+1]);
   const reordered=handoffEdits.ids.some((id,i,list)=>i>0&&id<list[i-1]);
   const modified=handoffEdits.ids.filter(id=>handoffEdits.actions[id]!==original[id]).map(id=>id+1);
   report('Original actions: '+original.length+' • remaining: '+left.steps.length+' • omitted original steps: '+(omitted.join(', ')||'none')+(modified.length?' • edited original steps '+modified.join(', '):'')+(reordered?' • original order now '+handoffEdits.ids.map(id=>id+1).join(', '):''));return;
  }
  if(restorePart||panelRead||lead||alternate||keepZoom||zoomLimit||simplify||beforeLoad||skipSave||consolidate||markEdit||omitDrawing||dedupLevels||retime||excludeReplay||beforeOutput||skipPictures||revert||bookmark||recall||studyEdit||panelEdit||skipStudy||protect||skipOne||restoreOne||groupMarkets||dedup||readingEdit||limitReadings||undo||redo||reset||beforeRemoval||trim||mode==='pause'||mode==='remove saves from'||mode==='remove readings from'||mode==='keep charts only in'){
   const edits=handoffEdits||{original:left.steps,ids:left.steps.map((_,i)=>i),past:[],future:[]};
   const past=edits.past.slice(),future=edits.future.slice();
   if((undo&&!past.length)||(redo&&!future.length)){report('No matching handoff edit on this page.');return;}
   if(travel&&(distance<1||distance>(undo?past:future).length)){
    report('Available edits to '+travel[1]+': '+(undo?past:future).length+'. Handoff unchanged.');return;
   }
   if(trim&&(+trim[1]<1||+trim[1]>=left.steps.length)){report('Choose a step before the final action.');return;}
   const counts=new Map();
   const eligible=s=>s.do==='ask'&&readingKind(s)&&typeof s.market==='string'&&s.market.length>0&&(!s.ask.market||s.ask.market===s.market);
   if(limitReadings&&left.steps.some(s=>s.do==='ask'&&!eligible(s))){
    report('Only explicit market readings can be limited. Handoff unchanged.');return;
   }
   if(skipOne&&left.steps[Number(skipOne[1])-1]?.do!=='ask'){
    report('Choose a pending reading step. Chart actions were kept.');return;
   }
   const duplicates=new Set();
   const current={ids:edits.ids,actions:edits.actions||edits.original};
   if(recall&&!edits.bookmark){report('No bookmark for this handoff on this page.');return;}
   let snapshot=recall?edits.bookmark:null;
   if(undo||redo){
    const from=undo?past:future,to=undo?future:past;
    snapshot=current;
    for(let n=0;n<distance;n++){to.push(snapshot);snapshot=from.pop();}
   }
   const actions=reset?edits.original:snapshot?snapshot.actions:current.actions.slice();
   if(restorePart){
    const pos=Number(restorePart[1])-1,id=edits.ids[pos],saved=edits.bookmark;
    if(id===undefined||!saved?.ids.includes(id)){
     report('Choose a pending step also present in the bookmark.');return;
    }
    if(actions[id].do==='charts'&&pos!==edits.ids.length-1){
     report('Later actions may depend on these panels. Handoff unchanged.');return;
    }
    actions[id]=saved.actions[id];
   }
   if(revert){
    const id=edits.ids[Number(revert[1])-1];
    if(id===undefined||actions[id]===edits.original[id]){
     report('Choose an edited panel, marking, replay or indicator step.');return;
    }
    actions[id]=edits.original[id];
   }
   if(markEdit||retime||studyEdit||panelEdit){
    const id=edits.ids[editIndex],original=edits.original[id];
    const same=markEdit||retime?JSON.stringify(original)===JSON.stringify(updatedStep):JSON.stringify(original.list)===JSON.stringify(updatedStep.list);
    actions[id]=same?original:updatedStep;
   }
   const ids=reset?edits.original.map((_,i)=>i):snapshot?snapshot.ids:edits.ids.filter((id,i)=>{
    const s=edits.original[id];
    if(panelRead&&i>=readingBlock.start&&i<readingBlock.end){
     if(panelRead[1]==='keep panel markets')return !readingBlock.outside.includes(i);
     if(panelRead[1]==='keep shared readings')return !readingBlock.outside.includes(i)&&readingBlock.shared.includes(readingBlock.tags.get(i));
    }
    if(omitDrawing)return i!==Number(omitDrawing[1])-1;
    if(dedupLevels){
     if(s.do!=='level'||s.fromAlert||!Number.isFinite(s.price)||s.price<=0){duplicates.clear();return true;}
     if(s.market||s.frame)duplicates.clear();
     if(duplicates.has(s.price))return false;
     duplicates.add(s.price);return true;
    }
    if(excludeReplay)return s.do!=='ask'||!replaySteps.has(i);
    if(skipStudy)return i!==Number(skipStudy[1])-1;
    if(protect)return s.do!=='unind';
    if(skipOne)return i!==Number(skipOne[1])-1;
    if(dedup){
     if(!eligible(s)){duplicates.clear();return true;}
     const key=JSON.stringify(s);
     if(duplicates.has(key))return false;
     duplicates.add(key);return true;
    }
    if(readingEdit?.[1]==='skip')return s.do!=='ask'||readingKind(s)!==readingEdit[2];
    if(limitReadings){
     if(s.do!=='ask'){counts.clear();return true;}
     const n=(counts.get(s.market)||0)+1;
     counts.set(s.market,n);return n<=Number(limitReadings[1]);
    }
    if(beforeOutput)return i<firstOutput;
    if(skipPictures)return !screenshot(s);
    if(beforeRemoval)return i<removal;
    if(trim)return i<Number(trim[1]);
    if(omitView.size)return !omitView.has(i);
    if(beforeLoad)return i<firstLoad;
    if(omittedSaves.size)return !omittedSaves.has(i);
    if(mode==='remove readings from')return s.do!=='ask';
    if(mode==='keep charts only in')return s.do==='chart'||s.do==='charts';
    return true;
   });
   if(restoreOne){
    const id=Number(restoreOne[1])-1;
    if(edits.original[id]?.do!=='ask'||ids.includes(id)){
     report('Choose an omitted original reading step from this page.');return;
    }
    if(edits.original.slice(0,id).some((s,i)=>s.do!=='ask'&&(!ids.includes(i)||actions[i]!==s))){
     report('Earlier chart steps are missing or edited. Reset handoff edits to restore the original context.');return;
    }
    const next=ids.findIndex(i=>i>id);
    ids.splice(next<0?ids.length:next,0,id);
   }
   if(panelRead?.[1]==='order readings by panels'){
    const {start,end,markets}=readingBlock;
    const rank=id=>{const i=markets.indexOf(actions[id].market);return i<0?markets.length:i;};
    ids.splice(start,end-start,...ids.slice(start,end).sort((a,b)=>rank(a)-rank(b)));
   }
   if(lead||alternate||groupMarkets||readingEdit?.[1]==='prioritize'){
    const priority=id=>Number(readingKind(edits.original[id])===readingEdit[2]);
    for(let i=0;i<ids.length;){
     if(!eligible(edits.original[ids[i]])){i++;continue;}
     let end=i+1;
     while(end<ids.length&&eligible(edits.original[ids[end]]))end++;
     const sorted=ids.slice(i,end);
     if(alternate){
      const groups=new Map();
      for(const id of sorted){
       const k=edits.original[id].market;
       if(!groups.has(k))groups.set(k,[]);
       groups.get(k).push(id);
      }
      sorted.length=0;
      for(let round=0;sorted.length<end-i;round++)for(const group of groups.values())if(round<group.length)sorted.push(group[round]);
     }else if(lead){
      const preferred=id=>Number(edits.original[id].market===firstMarket);
      sorted.sort((a,b)=>preferred(b)-preferred(a));
     }else if(groupMarkets){
      const market=id=>edits.original[id].market;
      const order=[...new Set(sorted.map(market))];
      sorted.sort((a,b)=>order.indexOf(market(a))-order.indexOf(market(b)));
     }else sorted.sort((a,b)=>priority(b)-priority(a));
     ids.splice(i,end-i,...sorted);
     i=end;
    }
   }
   const steps=ids.map(id=>actions[id]);
   if(!steps.length){report('This would leave no actions. Say “cancel chart handoff” to discard it.');return;}
   if(!travel&&!bookmark&&mode!=='pause'&&ids.length===edits.ids.length&&ids.every((id,i)=>id===edits.ids[i]&&actions[id]===current.actions[id])){report('No matching change. The chart handoff is unchanged.');return;}
   if(mode==='keep charts only in'&&left.steps.some(s=>s.do==='layout'&&!s.save||s.do==='replay'||s.do!=='chart'&&s.do!=='charts'&&s.do!=='ask'&&(s.market||s.frame))){
    report('The chart depends on another action. Request an explicit chart setup instead.');return;
   }
   const updated=JSON.stringify({...left,steps,paused:true,said:undefined});
   try{
    if(sessionStorage.getItem(carryKey)!==raw){report('Handoff changed. Review it again.');return;}
    sessionStorage.setItem(carryKey,updated);
    if(sessionStorage.getItem(carryKey)!==updated)throw Error();
   }catch{report('Could not verify the paused handoff. Check it before reloading.');return;}
   if(!undo&&!redo&&!bookmark&&mode!=='pause'){
    past.push(current);if(past.length>10)past.shift();
    future.length=0;
   }
   handoffEdits={...edits,raw:updated,ids,actions,past,future,bookmark:bookmark?current:edits.bookmark};
   if(bookmark){report('Paused and bookmarked on this page until the original deadline. Say “restore bookmark in chart handoff” to return to this version.');return;}
   const affected=[];
   if(markEdit||retime||studyEdit||revert||restorePart){
    const start=markEdit||retime||studyEdit?editIndex:Number((revert||restorePart)[1])-1;
    for(let i=start+1;i<steps.length;i++){
     const step=steps[i];
     if(step.do==='layout'&&!step.save)break;
     if(step.do==='layout'&&step.save)affected.push('save at step '+(i+1));
     if(screenshot(step))affected.push('screenshot at step '+(i+1));
    }
   }
   const impact=affected.length?' This edit may affect the '+affected.join(' and ')+'. Say “stop before outputs in chart handoff” to keep only earlier steps.':'';
   report('Chart handoff paused with '+steps.length+' actions.'+impact+' Original deadline unchanged. Say “resume chart handoff” when ready.');return;
  }
  if(mode==='review'){
   const actions=left.steps.map(describe);
   const target=left.target&&window.AureumPetTasks.handoffTarget(left.target);
   report((target?'Target '+target.label+' • ':'')+actions.length+' pending • '+actions.join(' → ')+' • '+Math.ceil((deadline-Date.now())/1000)+'s left. Say “resume chart handoff” or “cancel chart handoff”.');return;
  }
  if(busy)return;
  for(let i=0;i<100&&!onDesk()&&fresh()&&generation===handoffGeneration&&!disposed&&identityReady&&!busy;i++)
   await new Promise(ok=>setTimeout(ok,100));
  if(disposed||!identityReady||generation!==handoffGeneration||busy)return;
  if(!fresh()){take();report('Chart handoff expired while loading. Request a fresh setup.');return;}
  if(!onDesk()){report('X Charts is still loading. Say “resume chart handoff” when ready.');return;}
  const reason=interruption();
  if(reason){report(reason+' Say “resume chart handoff” when ready.');return;}
  if(typeof context==='function'&&context(false)?.ready===false){
   report('The chart is still loading. Your handoff is saved. Say “resume chart handoff” when ready.');return;
  }
  const invalid=invalidGroup();
  if(invalid>=0){report(groupProblem(invalid));return;}
  if(mismatch>=0){report(readingProblem);return;}
  if(badDrawing>=0){report(drawingProblem+' Nothing applied.');return;}
  const issue=actionIssue();
  if(issue){report(issue);return;}
  if(mode==='auto'){
   const warnings=[],saves=new Map();
   left.steps.forEach((s,i)=>{
    if(s.do==='ask'&&replaySteps.has(i))warnings.push('Reading at step '+(i+1)+' may use current data during replay.');
    if(s.do==='unmark'||s.do==='unind'&&s.list===null)
     warnings.push('Step '+(i+1)+' would clear '+(s.do==='unmark'?'chart marks':'all indicators')+'.');
    if(s.do==='layout'&&s.save&&typeof s.name==='string'&&s.name.trim()){
     const key=s.name.trim().toLowerCase();
     if(saves.has(key))warnings.push('Step '+(i+1)+' may overwrite the layout saved at step '+saves.get(key)+'.');
     saves.set(key,i+1);
    }
   });
   if(warnings.length){
    const hint=left.steps.some((s,i)=>s.do==='ask'&&replaySteps.has(i))?' To omit those readings, say “exclude readings during replay in chart handoff”.':'';
    report(warnings.join(' ')+' Nothing applied.'+hint+' Say “resume chart handoff” to proceed or “cancel chart handoff” to discard.');return;
   }
  }
  const target=left.target&&window.AureumPetTasks.handoffTarget(left.target,context(false));
  if(left.target&&!target){report('Invalid chart target. Request a fresh setup.');return;}
  if(mode==='restore target for'&&!target){report('No explicit original chart to restore.');return;}
  if(target&&!target.matches&&mode!=='restore target for'){
   report('Cannot confirm '+target.label+'. Say “restore target for chart handoff” to select it and continue.');return;
  }
  if(mode==='restore target for')left.steps.unshift(target.step);
  if(typeof window!=='undefined'){
   if(!window.AureumPetTasks?.guardHandoff){report('Reload X Charts to verify pending steps.');return;}
   let expected=left.target,panels=null,comparison=null,activeIndex=null,implicit=null;
   window.AureumPetTasks.guardHandoff(left.steps,(i,phase='before')=>{
    if(disposed||!identityReady||generation!==handoffGeneration||!onDesk())return 'Chart session changed. Remaining actions stopped.';
    if(!fresh())return 'Chart handoff expired. Remaining actions stopped.';
    try{
     if(sessionStorage.getItem(carryKey)!==null)return 'A new chart handoff arrived. Remaining actions stopped.';
    }catch{return 'Cannot verify the pending chart session. Remaining actions stopped.';}
    const blocked=interruption();
    if(blocked)return blocked+' Remaining actions stopped.';
    const s=left.steps[i],restoring=i===0&&mode==='restore target for',shown=context(false)||{};
    if(shown.ready===false)return 'Chart still loading. Remaining actions stopped.';
    if(s.do==='level'&&s.continuation){
     const api=window.AureumPetTasks,market=s.continuation.market||api.handoffMarket(shown);
     if(!market||!api.handoffTarget({market,frame:s.continuation.frame},shown)?.matches)
      return 'The next price line belongs to a different or unverified chart. Remaining actions stopped.';
    }
    if(implicit){
     const {market,frame,layout,activeChart}=implicit;
     if(market&&window.AureumPetTasks.handoffMarket(shown)!==market||frame&&shown.frame!==frame||
        layout&&shown.layout!==layout||activeChart&&shown.activeChart!==activeChart)
      return 'The active chart changed during this setup. Remaining actions stopped.';
    }
    if(panels&&shown.layout!==panels)return 'Unexpected or unavailable chart panel count. Remaining actions stopped.';
    if(comparison){
     const index=shown.activeChart;
     if(!Number.isInteger(index)||index<1||index>panels)return 'Cannot verify the active panel. Remaining actions stopped.';
     if(activeIndex!==null&&index!==activeIndex)return 'Active panel changed. Remaining actions stopped.';
     activeIndex=index;
     const requested=comparison[index-1];
     if(requested.k&&!window.AureumPetTasks.handoffTarget({market:requested.k,frame:requested.tf},shown)?.matches)
      return 'The active panel does not match the requested chart. Remaining actions stopped.';
    }
    if(expected&&!(restoring&&phase==='before')){
     const active=window.AureumPetTasks.handoffTarget(expected,shown);
     if(!active?.matches)return 'Could not confirm '+(active?.label||'the chart target')+'. Remaining actions stopped.';
    }
    if(phase!=='before')return;
    const switching=s.do==='charts'||s.do==='chart'||s.do==='layout'&&!s.save||s.do!=='ask'&&(s.market||s.frame);
    if(switching)implicit=null;
    else if(!implicit&&!comparison){
     implicit={market:window.AureumPetTasks.handoffMarket(shown),frame:shown.frame,layout:shown.layout,activeChart:shown.activeChart};
    }
    if(s.do==='ask')return;
    if(s.do==='charts'){
     if(s.list.some(item=>!item.k)){
      const current=window.AureumPetTasks.handoffMarket(shown);
      if(!current)return 'Cannot identify the market for these intervals. Choose a market first.';
      s.list=s.list.map(item=>item.k?item:{...item,k:current});
     }
     panels=s.list.length;comparison=panels>1?s.list:null;activeIndex=null;
     expected=panels===1&&s.list[0].k?{market:s.list[0].k,frame:s.list[0].tf}:null;
    }else if(s.do==='layout'&&!s.save){expected=null;panels=null;comparison=null;activeIndex=null;}
    else if(s.market||s.frame){
     const market=s.market||expected?.market||window.AureumPetTasks.handoffMarket(shown);
     if(!market)return 'Cannot identify the market for this interval. Choose a market first.';
     expected={market,frame:s.frame||null};panels=null;comparison=null;activeIndex=null;
    }

   });
  }
  if(!take()){report('Chart handoff changed or could not be cleared. Nothing applied.');return;}
  toggle(true);vault?.showChat();clearRecovery();working(true);status.textContent='Carrying on…';await doSteps(left.steps);
 }
 // the planner could not be reached: say what still works here, never a dead end
 function offerHelp(failed){
  if(!window.AureumPetDesk)return;
  const line='I didn’t catch that one, and the free-form helper is not reachable just now. I can still answer these:';
  if(!failed&&!log.lastElementChild?.textContent.includes(line))message('assistant',line,false);
  offer(window.AureumPetDesk.next(seen()&&{market:seen().market}));
 }
 // Page checkpoints live only in this conversation. Never re-plan a partial request.
 let pageRun=null,pageGeneration=0;
 const retryPage=element('button','ac-restore'),cancelPage=element('button','ac-restore','Cancel remaining');
 retryPage.type=cancelPage.type='button';
 feedback.append(retryPage,cancelPage);
 function showPageControls(show){
  retryPage.hidden=cancelPage.hidden=!show;
  if(!feedback.style)return;
  // Keep the controls reachable on narrow charts and during a live call.
  if(show){
   feedback.style.setProperty('display','flex','important');
   feedback.style.flexWrap='wrap';
   status.style.flex='1 1 100%';
   status.style.minWidth='0';
  }else{
   feedback.style.removeProperty('display');
   feedback.style.removeProperty('flex-wrap');
   status.style.removeProperty('flex');
   status.style.removeProperty('min-width');
  }
 }
 function clearPageRun(){
  pageGeneration++;pageRun=null;
  showPageControls(false);
 }
 clearPageRun();
 function pageTarget(selection=context(false)){
  // Live prices and readiness may change while a control is loading.
  const {page,market,frame,section,layout,activeChart,indicators}=selection;
  return JSON.stringify([page,market,frame,section,layout,activeChart,indicators]);
 }
 function pageNotice(text){
  lastTask=text;
  message('assistant',text,false);
  status.textContent=text;
 }
 function currentPageRun(job){
  if(pageRun!==job||disposed||!identityReady)return false;
  if(job.url!==location.href||job.adapter!==window.AureumPageCompanion||localOnly.checked){
   clearPageRun();
   pageNotice('Page or mode changed. Remaining steps cancelled.');
   return false;
  }
  return true;
 }
 function allowedDestination(a){return destinations.has(a.route)&&linkAllows(a.route);}
 async function startPageRun(actions){
  clearPageRun();
  if(actions.some((a,i)=>!a||typeof a.type!=='string'||!a.type.trim()||
    (a.type==='page'&&(i!==actions.length-1||!allowedDestination(a))))){
   pageNotice('Plan stopped before step 1. Check the actions and put one available destination last.');
   moods?.outcome('error');return;
  }
  if(typeof window.AureumPageCompanion?.execute!=='function'){
   pageNotice('Page controls are unavailable. No steps applied. Try again after the page loads.');return;
  }
  pageRun={actions,index:0,url:location.href,adapter:window.AureumPageCompanion};
  await advancePageRun(pageRun);
 }
 async function advancePageRun(job){
  const total=job.actions.length;
  while(job.index<total&&currentPageRun(job)){
   const a=job.actions[job.index],step='Step '+(job.index+1)+' of '+total;
   const label=a.type.slice(0,60);
   status.textContent=step+' - '+label;
   let result,uncertain=false;
   try{
    if(a.type==='page'){
     if(allowedDestination(a)){
      await vault?.flush();
      if(!currentPageRun(job))return;
      if(allowedDestination(a)){
       location.assign(a.route);
       clearPageRun();
       pageNotice(step+' - Opening '+a.route+'.');return;
      }
     }
    }else{
     // An adapter may modify its argument before returning a failure.
     result=await job.adapter?.execute(structuredClone(a));
    }
   }catch{uncertain=true;}
   if(!currentPageRun(job))return;
   const unavailable=a.type==='chartResearchReport'&&typeof result==='string'&&
    /: no (?:candles are loaded yet|matching completed chart backtest)\./i.test(result);
   if(unavailable||typeof result!=='string'||!result.trim()){
    job.target=pageTarget();job.paused=Date.now();
    retryPage.textContent='Retry step '+(job.index+1);
    showPageControls(true);
    pageNotice(step+' ('+label+') paused. '+job.index+' completed, '+(total-job.index-1)+' waiting. '+
     (unavailable?result:uncertain?'The action may have taken effect. Check the page and retry only if it did not.':'No confirmation from this page. Check the control before retrying.')+
     ' Retry within 5 minutes or cancel the remaining steps.');
    moods?.outcome('error');return;
   }
   job.index++;
   lastTask=step+' - '+result;
   message('assistant',lastTask);context();
  }
  if(!currentPageRun(job))return;
  clearPageRun();
  status.textContent='Completed all '+total+' steps.';
  moods?.outcome('success');
 }
 cancelPage.onclick=()=>{
  if(busy||cancelPage.hidden||!pageRun)return;
  clearPageRun();pageNotice('Remaining steps cancelled. Completed steps were kept.');
 };
 retryPage.onclick=async()=>{
  const job=pageRun;
  if(busy||retryPage.hidden||!job||!currentPageRun(job))return;
  const age=Date.now()-job.paused;
  if(age<0||age>=300000||job.target!==pageTarget()){
   clearPageRun();pageNotice('Checkpoint expired or page selection changed. Request the remaining steps again.');return;
  }
  showPageControls(false);
  working(true);
  try{await advancePageRun(job);}
  finally{working(false);}
 };
 async function ask(q,voiceCheck=null,trendToken=null){
  if(busy||!q.trim()||disposed||!identityReady)return;live?.stopDictation?.();q=q.trim();moods?.voice?.stop();clearBacktest();
  pendingDeparture?.();
  // Resolve short field names against a pending point question before general
  // commands. A guarded study preview must still take its own validation path.
  const field=!voiceCheck&&chartPage&&/^(?:(?:please|use|the) )?(open|high|low|close)(?:,? please)?[.!?]*$/i.exec(q);
  const trendResponse=field&&trendAnswer(field[1].toLowerCase());
  const setupReply=trendResponse?[trendResponse]:!voiceCheck&&chartPage&&(window.AureumPetTasks?.setupReviewTurn?.(q,petWorld)||window.AureumPetTasks?.setupTurn?.(q,petWorld));
  if(trendToken&&setupReply?.[0]?.token!==trendToken){
   clearTrendHelp();status.textContent='The point question changed. Nothing was edited.';return;
  }
  if(setupReply){
   handoffGeneration++;clearRecovery();message('user',q,false);input.value='';working(true);
   await doSteps(setupReply);return;
  }
  const handoff=chartPage&&/^(review|resume|cancel|pause|help with|explain step \d+ in|check readiness of|check target for|restore target for|undo edit to|redo edit to|compare edits to|inspect changes in|revert step \d+ in|bookmark edits to|restore bookmark in|preview undo in|preview bookmark in|restore step \d+ from bookmark in|(?:undo|redo) \d+ edits to|review omitted steps in|reset edits to|map steps in|audit risks in|review view changes in|keep current zoom in|simplify switches in|limit zoom runs to \d+ in|trace save at step \d+ in|skip save at step \d+ in|keep (?:first|last) save per layout in|stop before layout load in|review drawings in|set marks at step \d+ to (?:daily|weekly|both) in|deduplicate levels in|skip drawing at step \d+ in|review replay in|exclude readings during replay in|set replay at step \d+ to \d+ days? ago in|check panel coverage in|transpose grid at step \d+ in|deduplicate panels at step \d+ in|keep only [a-z0-9 /.-]{1,40} panels at step \d+ in|pin current market at step \d+ in|sort panels by interval at step \d+ in|set [a-z0-9 /.-]{1,40} panel to \d+[mhdw] at step \d+ in|review panels in|change panel \d+ market to [a-z0-9 /.-]{1,40} at step \d+ in|append panel [a-z0-9 /.-]{1,40} \d+[mhdw] at step \d+ in|align panels to \d+[mhdw] at step \d+ in|cross markets and intervals at step \d+ in|swap panels \d+ and \d+ at step \d+ in|drop panel \d+ at step \d+ in|set panel \d+ to \d+[mhdw] at step \d+ in|review indicators in|find indicator conflicts in|skip indicator step \d+ in|protect existing indicators in|(?:match readings to panels|order readings by panels|keep panel markets|keep shared readings) at step \d+ in|check reading coverage in|lead with [a-z0-9 /.-]{1,40} readings in|alternate markets in|review readings in|skip reading at step \d+ in|restore original reading \d+ in|group readings by market in|deduplicate readings in|(?:prioritize|skip) (?:news|price|trend|levels) readings in|limit readings per market to \d+ in|remove screenshots from|stop before outputs in|stop before removals in|stop after step \d+ in|remove saves from|remove readings from|keep charts only in) chart handoff[.!?]*$/i.exec(q);
  const studyRequest=chartPage&&/^(.{1,128}) chart handoff[.!?]*$/i.exec(q);
  if(studyRequest&&(studyEditPattern.test(studyRequest[1].toLowerCase())||shortStudyEdit(studyRequest[1].toLowerCase()))){
   input.value='';await carryOn(studyRequest[1].toLowerCase());return;
  }
  if(handoff){input.value='';await carryOn(handoff[1].toLowerCase());return;}
  if(chartPage&&/\bchart\s+handoff\b/i.test(q)&&!/\b(?:my notes|my files|my materials?|my documents|my library|my pdfs?|my playbook|search library)\b/i.test(q)){
   handoffGeneration++;
   status.textContent='Unrecognized chart handoff request. Nothing applied. Say “help with chart handoff” for available commands.';return;
  }
  if(chartPage)handoffGeneration++;
  clearPageRun();
  if(reader){
   if(localOnly.checked&&/\b(?:my notes|my files|my materials?|my documents|my library|my pdfs?|my playbook|related reading|library term|search library|check library)\b/i.test(q)){
    status.textContent='Private Library lookup is unavailable in page-only mode.';return;
   }
   if(reader.handle(q)){brain?.clearMistakeFocus?.();if(localOnly.checked){status.textContent='Private Library unavailable in page-only mode.';return;}input.value='';clearRecovery();return;}
   reader.reset();
  }
  if(siteChoices(q))return;
  if(chartPage&&/^(?:please )?(?:run (?:the |my )?(?:current |selected )?chart backtest|(?:review|prepare|preview) (?:the )?chart backtest(?: setup)?)[?!. ]*$/i.test(q)){
   clearRecovery();message('user',q,false);input.value='';stageBacktest();return;
  }
  if(brain&&lastDesk&&Date.now()-lastTopicAt>=1800000)lastDesk=null;
  const contextual=chartPage&&!voiceCheck&&window.AureumPetTasks?.planContext?.(q,petWorld);
  if(contextual){
   clearRecovery();message('user',q,false);input.value='';working(true);await doSteps(contextual);return;
  }
  const habitChartContext=chartPage&&context(false);
  const focus=brain?.respond(q,habitChartContext&&habitChartContext.market,lastDesk,habitChartContext?.frame??null);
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
  const current=context(),plannedUrl=location.href,plannedTarget=pageTarget(current);
  const isStatus=/^(?:done|status|finished)[?!. ]*$/i.test(q);
  const normalized=q.toLowerCase().replace(/^please +/,'').replace(/[?!. ]+$/,'').replace(/\s+/g,' ');
  const nav=/^(?:open|go to|switch to|take me to) (?:the )?(.+)$/.exec(normalized);
  const target=nav&&Object.hasOwn(navigation,nav[1])?navigation[nav[1]]:null;
  if(target){openSiteLink(target);return;}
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
   return await doSteps(steps,'',voiceCheck);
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
  working(true);let firstSaved=false,talkInput;
  const speaking=!!live?.on();
  try{
   if(speaking){
    talkInput=await prepareTalk(q);
    if(!talkInput){
     if(!disposed&&identityReady)status.textContent='Stopped before planning. No page actions requested.';
     working(false);return;
    }
    firstSaved=talkInput.firstSaved;
   }else firstSaved=await vault?.begin(q);
   if(disposed||!identityReady){working(false);return;}
  }catch(e){
   if(disposed||!identityReady){working(false);return;}
   if(small){clearRecovery();message('user',q,false);input.value='';plain();working(false);return;}if(speaking&&live?.on())live.reply('I could not open the chat. No page action was requested.');status.textContent='Could not open private chat. Your draft is still here. '+e.message;working(false);offerHelp(false);input.focus({preventScroll:true});return;}
  const exactRetry=restoredPrompt&&q===failedPrompt;
  const recent=(exactRetry&&history.at(-1)?.role==='user'&&history.at(-1)?.text===q.slice(0,600)?history.slice(0,-1):history).slice(-6);
  clearRecovery();if(!exactRetry)message('user',q,true,!firstSaved);input.value='';
  status.textContent='Planning…';
  const generation=pageGeneration;
  let planReady=false;
  try{
   let now=talkInput?.now||'';if(!speaking)try{now=await Promise.race([skills?.mood()||'',new Promise(ok=>setTimeout(ok,1500,''))]);}catch{}
   if(disposed||!identityReady)return;
   const p=await getPlan({action:'hyperionPlan',prompt:q,talk:true,...(live?.on()?{aloud:true}:{}),...(who.u==='owner'||own&&privateChat.checked?{turns:talked}:{}),...(now?{now}:{}),...(privateChat.checked?{allowHostedChat:true}:{}),context:JSON.stringify({activePage:current,lastTask:lastTask.slice(0,350),recent:recent.slice(-5).map(x=>({...x,text:x.text.slice(-400)}))}).slice(0,3500)});
   if(disposed||!identityReady)return;
   if(generation!==pageGeneration)return;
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
   if(p.actions.length>1&&!p.actions.some(a=>a?.type==='ictDesk'||a?.type==='ictTool')){
    if(plannedUrl!==location.href||plannedTarget!==pageTarget()){
     pageNotice('Page selection changed during planning. No steps applied.');return;
    }
    await startPageRun(p.actions);return;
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
  // Handle private follow-ups before the ordinary Ask path can save or send them.
  // Reserve explicit excerpt searches even when results just closed.
  function typedLibraryFollowup(raw){
   const q=raw.trim().replace(/^(?:(?:hey\s+)?saturn[,:]?\s+)?(?:please,?\s+)?(?:(?:can|could|would) you\s+)?(?:please,?\s+)?/i,'');
   const scope=String.raw`(?:these|those|my|(?:the )?(?:current|displayed)|the)\s+(?:excerpts|passages|(?:private )?(?:library )?results)`;
   const prefix=new RegExp('^(?:in|within)\\s+'+scope+'[,:]?\\s+(?:find|look for|search for)\\s+','i');
   const search=new RegExp('^search\\s+'+scope+'\\s+for\\s+','i');
   const privateSearch=prefix.test(q)||search.test(q)||new RegExp('^(?:find|look for|search for)\\s+.*\\b(?:in|within)\\s+'+scope+'\\b','is').test(q);
   const canonical=prefix.test(q)||search.test(q)?'find '+q.replace(prefix,'').replace(search,'')+' in these excerpts':
    q.replace(new RegExp('\\s+(?:in|within)\\s+'+scope+'(?:,? please| for me)?[.?!]*$','i'),' in these excerpts');
   const find=/^(?:find|look for|search for)\s+(?:(exact|spoken|speech-friendly) (?:wording )?)?["“]([^"”]+)["”] in these excerpts$/i.exec(canonical);
   const legacy=privateSearch&&!/["“”]/.test(q)&&/^(?:find|look for|search for) (?:in (?:these|the) (?:passages|excerpts|results) .{1,90}|.{1,90} in (?:these|the) (?:passages|excerpts|results))[.!?]*$/i.test(q);
   const command=q.toLowerCase().replace(/\s+/g,' ').replace(/[.?!]+$/,'').replace(/ please$/,'');
   const pair=/^compare (?:the )?displayed (?:passages|results|excerpts) (\w+) (?:and|with) (\w+)$/.exec(command);
   const number=/^(?:go to |show me |show |open )?(?:the )?(?:match (?:number )?(\d+|one|two|three|four|five|six|seven|eight|nine|ten)|(first|second|third|last) match)$/.exec(command);
   const directions={
    'next match':'next','previous match':'previous','next matching file':'nextFile','previous matching file':'previousFile',
    'only quoted matches':'quotes','quoted matches only':'quotes','include surrounding matches':'all',
    'all matches':'all','where is this match':'locate','open matching excerpt':'locate','clear excerpt search':'clear',
    'shared terms':'shared','terms only in a':'left','terms only in b':'right','open source a':'sourceA','open source b':'sourceB'
   };
   const short=command.replace(/^(?:show me |show |go to |take me to )?(?:the )?/,'');
   const question=command.replace(/’/g,"'").replace(/^(?:tell|show) me (?=which |where |what |is )/,'')
    .replace(/^(?:show me|tell me|give me) /,'show ');
   const subject='(?:this|that|the|the current|the selected) (?:match|passage|quote|quotation|excerpt|selection)';
   const about=pattern=>new RegExp('^(?:'+pattern.replaceAll('@',subject)+')$').test(question);
   let detail=null;
   if(about('(?:which|what) (?:file|source|document) (?:is|was) @ from|where (?:did @ come from|is @ from)|(?:show |cite |explain )(?:the )?source (?:of|for) @|cite @|where did (?:this|that) come from'))detail='source';
   else if(about('where exactly is @|(?:show |explain )(?:the )?(?:location|character range|offsets) (?:of|for) @|what page is @ on|where (?:does @ start|does @ end)'))detail='location';
   else if(about('is (?:this|that|the match|this match|that match|it) (?:inside|in|part of) (?:the |this )?(?:quote|quotation|quoted passage)|(?:show |explain )(?:the )?quote boundaries|where does (?:the |this )?quote start and end'))detail='boundary';
   else if(about('(?:show |read )(?:the )?(?:full |original |exact )?(?:quote|quotation|quoted passage)(?: for @)?|what (?:exactly )?does @ say'))detail='quote';
   else if(about('what (?:comes|came|is) (?:right |immediately )?before @|show (?:the )?text before @'))detail='before';
   else if(about('what (?:comes|came|is) (?:right |immediately )?after @|show (?:the )?text after @'))detail='after';
   else if(about('show (?:the )?(?:surrounding )?context (?:of|for|around) @|show @ in context|what (?:comes|came|is) before and after @|show surrounding context'))detail='context';
   const explicit=/\b(?:match|quotation|quoted passage|quote boundaries|excerpt|passage|(?:this|that|full|original|exact) quote)\b/.test(question);
   const numeric=question.replace(/ appear in both (?:quotes|excerpts|passages|sources)$/,' repeat in both quotes').replace(/ (?:in|across|between) (?:both|the two|these|the selected|the displayed) (?:quotes|excerpts|passages|sources)$/,'');
   const figureMode=/^do (?:the |these )?(?:numbers|figures|numeric claims) (?:agree|match|conflict|contradict each other)$/.test(numeric)||
    /^(?:compare|show|list) (?:the )?(?:numbers|figures|numeric claims)$/.test(numeric)?'all':
    /^(?:(?:which|what) (?:numbers|figures|numeric claims) (?:repeat|are repeated|are the same|appear in both|are shared)|(?:show |list )?(?:the )?(?:repeated|shared) (?:numbers|figures|numeric claims))$/.test(numeric)?'repeat':
    /^(?:(?:which|what) (?:numbers|figures|numeric claims) (?:differ|are different|changed|conflict)|(?:show |list )?(?:the )?(?:different|differing) (?:numbers|figures|numeric claims))$/.test(numeric)?'differ':
    /^(?:show |list )?(?:the )?(?:unpaired|unmatched) (?:numbers|figures|numeric claims)$/.test(numeric)?'other':null;
   const action=figureMode?'figures':find?'find':privateSearch?'help':pair?'pair':detail?'explain':Object.hasOwn(directions,short)?directions[short]:number?'number':null;
   if(!action||!privateSearch&&!pair&&!reading.followup&&!(detail&&explicit)&&!(figureMode&&numeric!==question))return false;
   if(busy||disposed||!identityReady||panel.hidden||document.hidden)return true;
   live?.stopDictation?.();
   input.value='';
   if(legacy&&!localOnly.checked&&reading.followup&&reader?.handle(q)){
    status.textContent='Updated private results.';return true;
   }
   const ordinal=value=>['zero','one','two','three','four','five','six','seven','eight','nine','ten'].indexOf(value);
   const index=value=>({first:1,second:2,third:3,last:Infinity}[value]||
    (/^[1-9]\d{0,5}$/.test(value)?Number(value):ordinal(value)));
   const request={action};
   if(figureMode)request.mode=figureMode;
   if(detail)Object.assign(request,{detail,match:/\bmatch\b/.test(question),quote:/\b(?:quote|quotation|passage)\b/.test(question)});
   if(find){request.phrase=find[2];request.speech=!!find[1]&&find[1].toLowerCase()!=='exact';}
   if(pair)request.pair=[index(pair[1]),index(pair[2])];
   if(number&&action==='number')request.index=index(number[1]||number[2]);
   status.textContent=localOnly.checked||!reading.followup?'Open private Library results to use excerpt navigation.':
    reading.followup(request);
   return true;
  }
 pet.onclick=()=>toggle(panel.hidden);close.onclick=()=>{toggle(false);pet.focus();};form.onsubmit=e=>{e.preventDefault();if(!typedLibraryFollowup(input.value))ask(input.value);};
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
 const pronunciationKey='aureum.pet.study-sounds.v1:'+who.u;
 function studyMemory(value,corrections=false){
  if(disposed||!identityReady||who.u!=='owner')return null;
  const key=corrections==='reportNumbers'?'aureum.pet.report-numbers.v1:'+who.u:corrections==='alertNumbers'?'aureum.pet.alert-numbers.v1:'+who.u:corrections?'aureum.pet.study-corrections.v1:'+who.u:pronunciationKey;
  try{
   if(value===null)localStorage.removeItem(key);
   else if(value!==undefined)localStorage.setItem(key,value);
   return localStorage.getItem(key)??'[]';
  }catch{return null;}
 }
 const carryKey='aureum.pet.carry.v1:'+who.u,onDesk=()=>chartPage&&window.AureumPageCompanion?.pet||null;
 petWorld={
  goalPreference:source=>identityReady&&!disposed?brain?.goalPreference?.(source):null,
  updateGoalPreference:(source,stop)=>identityReady&&!disposed&&brain?.updateGoalPreference?.(source,stop),
  goalPattern:(source,stops)=>identityReady&&!disposed?brain?.goalPattern?.(source,stops):null,
  goalAccess:(...markets)=>identityReady&&!disposed&&brain?.goalAccess?.(...markets),
  indicatorPrefs:(...args)=>identityReady&&!disposed&&brain?.indicatorPrefs?.(...args),
  zonePrefs:(...args)=>identityReady&&!disposed&&brain?.zonePrefs?.(...args),
  retestPrefs:brain?.retestPrefs?(...args)=>identityReady&&!disposed?brain.retestPrefs(...args):false:undefined,
  nextCharts:(source,automatic,skip)=>identityReady&&!disposed?brain?.nextCharts?.(source,automatic,skip)||[]:[],
  chartGoals:()=>identityReady&&!disposed?brain?.chartGoals?.()||[]:[],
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
  chartState:()=>!disposed&&identityReady&&onDesk()?context(false):null,
  drawingChart:state=>!disposed&&identityReady&&onDesk()&&state?.activeChart&&window.msCharts?.list?.find(cx=>cx.id==='cp'+(state.activeChart-1)),
  briefingSnapshot:()=>!disposed&&identityReady&&onDesk()?.snap(),
  initialBriefingProgress(done,total,cancel,current){
   if(disposed||!identityReady)return;
   petWorld.briefingProgress(done,total,cancel);
   status.textContent+=' • '+current.join(', ');
   if(refreshCancel)refreshCancel.textContent='Cancel readings';
  },
  briefingProgress(done,total,cancel){
   if(disposed||!identityReady)return;
   status.textContent=done+' of '+total+' readings checked';
   if(!refreshCancel){refreshCancel=element('button','ac-restore','Cancel refresh');refreshCancel.type='button';feedback.append(refreshCancel);}
   refreshCancel.onclick=()=>{if(!disposed&&identityReady)cancel();};
  },
  ask:a=>window.AureumPetDesk?.answer(a),
  // what is left to do on the charts travels in this tab only, for two minutes, and is read once
  carry(steps,ignored,target){if(!linkAllows('/pro'))return false;const raw=JSON.stringify({at:Date.now(),steps,target});sessionStorage.setItem(carryKey,raw);if(sessionStorage.getItem(carryKey)!==raw)return false;carriedRequest=raw;return true;}
 };
 extra=window.AureumCompanionMore?.mount({form,input,status,tools:conversationTools,busy:()=>busy,alive:()=>!disposed&&identityReady,working,candles:petWorld.candles,latest:scrollLatest,can:c=>live?.offer(c),
  said:t=>{clearRecovery();message('user',t,false);},reply:t=>{message('assistant',t,false);const row=log.lastElementChild,laid=row?.querySelector('span');if(laid){layOut(laid,t);row.classList.add('ac-rich');}return row;}})||null;
 session=window.AureumCompanionSession?.mount({u:who.u,own,candles:petWorld.candles,price:petWorld.price,events:petWorld.events,memory:petWorld.load,
  onReentry:brain?()=>!disposed&&identityReady&&!document.hidden&&!busy&&!input.value.trim()&&!session?.waiting()&&!live?.on()?brain.checkIn?.():'':undefined,
  onOverLimit:(n,cap)=>{if(!disposed&&identityReady)brain?.overLimit?.(n,cap);},change:()=>live?.mine(),say:speakUp})||null;
 const dictationLifetime=new AbortController();
 live=window.AureumCompanionLive?.mount({traceChoice:()=>window.AureumPetTasks?.traceChoiceToken?.(petWorld),zonePreview:()=>window.AureumPetTasks?.zonePreviewToken?.(petWorld),zoneSounds:(...args)=>identityReady&&!disposed&&brain?.zoneSounds?.(...args),zoneComparison:()=>window.AureumPetTasks?.zoneComparisonToken?.(petWorld),dictation:who.u==='owner'?{tools:conversationTools,input,options,signal:dictationLifetime.signal}:null,studyMemory,correctionMemory:value=>studyMemory(value,true),alertMemory:value=>studyMemory(value,'alertNumbers'),reportMemory:value=>studyMemory(value,'reportNumbers'),studyBudget:steps=>!disposed&&identityReady&&onDesk()?window.AureumPetTasks?.voiceStudyBudget?.(steps,petWorld):null,onChart:()=>chartPage,chartState:petWorld.chartState,speechChart:petWorld.chartState,session,root,panel,chat,form,hello,name,face:()=>window.AureumCompanionAvatar.make(who.u==='fred'?'atassa':who.u==='owner'),tint:()=>who.u==='fred'?[.20,.58,.68]:who.u==='owner'?[.27,.46,.75]:[.50,.34,.80],voice:()=>moods?.voice,ask:(q,check)=>{vault?.showChat();return ask(q,check);},stop:()=>planning?.abort(),busy:()=>busy,greet:()=>(defaultGreeting||'Hello').replace(/[?.]?$/,x=>x==='?'?'?':'.')+(goldNow?' '+goldNow:''),alive:()=>!disposed&&identityReady,toggle,status:t=>{status.textContent=t;}})||null;
 live?.resume();setTimeout(()=>{if(!handoffGeneration)carryOn();},300);
 // he speaks up by himself: in the talk when it is open, else in the chat and beside the pet
 function speakUp(t){
  if(disposed||!identityReady)return;message('assistant',t,false);headsItem=null;heads.textContent=t;heads.hidden=!panel.hidden||!!live?.on();clearTimeout(headsTimer);headsTimer=setTimeout(()=>{heads.hidden=true;},60000);
  try{if(window.Notification?.permission==='granted'&&document.hidden)new Notification(name,{body:t});}catch{}
 }
 // reminders and price alerts that have come due (the Markets page checks its own alerts)
 function watchReviewChoices(row,alert){
  if(!row||!chartPage||!identityReady||disposed)return;
  const ids=[...alert.matchAll(/^Price watch (\d+) • /gm)].map(m=>m[1]).slice(-4);
  const pins=[...alert.matchAll(/^Drawing pin (\d+) · /gm)].map(m=>m[1]).slice(-5);
  if(!ids.length&&!pins.length)return;
  const tools=window.AureumPetTasks,group=element('div','ac-shortcuts');
  group.setAttribute('role','group');group.setAttribute('aria-label','Review chart watch alerts');
  for(const id of pins){
   const command='Explain drawing pin alert '+id;
   const lookup=()=>tools?.setupReviewTurn?.(command,petWorld)?.[0]?.pin?.watch?.last?.token;
   const token=lookup();
   if(!token)continue;
   const button=element('button','','Explain pin '+id);
   button.type='button';
   button.onclick=()=>{
    if(disposed||!identityReady||busy||panel.hidden||!row.isConnected)return;
    if(input.value.trim()){status.textContent='Send or clear your draft before reviewing this alert.';return;}
    if(lookup()!==token){button.remove();status.textContent='This alert has changed. Ask about the latest alert.';return;}
    ask(command);
   };
   group.append(button);
  }
  for(const id of ids){
   const command='Review price watch '+id;
   const lookup=()=>tools?.setupReviewTurn?.(command,petWorld)?.[0]?.row;
   const record=lookup();
   if(!record?.seen)continue;
   const b=element('button','','Review watch '+id);
   b.type='button';
   b.onclick=()=>{
    if(disposed||!identityReady||busy||panel.hidden||!row.isConnected)return;
    if(input.value.trim()){status.textContent='Send or clear your draft before reviewing the watch.';return;}
    if(lookup()!==record){b.remove();status.textContent='That result is no longer available.';return;}
    ask(command);
   };
   group.append(b);
  }
  if(group.children.length)row.append(group);
 }
 async function dueNow(){
  if(disposed||!identityReady||!window.AureumPetTasks)return;
  if(!document.hidden&&!busy){
   const alert=window.AureumPetTasks.pollZoneWatch?.(petWorld,hits=>live?.distanceNotice?.(hits),hits=>live?.setupNotice?.(hits))||
    (chartPage&&heads.hidden&&!live?.on()&&!session?.waiting()&&!input.value.trim()&&window.AureumPetTasks.suggestZoneRoutine?.(petWorld));
   if(alert){
    message('assistant',alert,false,false,true,true);
    watchReviewChoices(log.lastElementChild,alert);
    if(panel.hidden&&heads.hidden){
     headsItem=null;heads.textContent=alert.split('\n')[0];heads.hidden=false;
     clearTimeout(headsTimer);headsTimer=setTimeout(()=>{heads.hidden=true;},60000);
    }
   }
  }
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
 function dispose(){disposed=true;dictationLifetime.abort();live?.stopDictation?.();window.AureumPetTasks?.clearDrawings?.(petWorld);extra?.stop();session?.dispose();clearInterval(headsEvery);clearInterval(dueEvery);removeEventListener('scroll',tuck,{capture:true});clearTimeout(headsTimer);clearTimeout(seatTimer);removeEventListener('scroll',reseat,{capture:true});removeEventListener('resize',reseat);removeEventListener('ms:seat',reseat);shortWindow.removeEventListener('change',placeCommands);planning?.abort();moods?.dispose();root.remove();resetConversation();input.value='';}
 window.addEventListener('pagehide',e=>{
  clearTrendHelp();
  live?.stopDictation?.();pendingDeparture?.();handoffGeneration++;reader?.reset();planning?.abort();clearBacktest();
  if(e.persisted){clearPageRun();identityReady=false;root.hidden=true;window.AureumPetTasks?.clearDrawings?.(petWorld);}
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

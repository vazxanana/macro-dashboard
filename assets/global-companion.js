/* Global private companion. Page adapters expose only reviewed display actions. */
(function(){
'use strict';
if(window.AureumGlobalCompanion)return;window.AureumGlobalCompanion=true;
const route=location.pathname.replace(/\/+$/,'')||'/';
if(/\/(?:tester(?:\.html)?|offline\.html|404\.html)$/.test(route)||!/^https?:$/.test(location.protocol)||/github\.io$/.test(location.hostname))return;
const pages={'/':'Equinox','/index.html':'Equinox','/equinox':'Equinox','/market-structure.html':'Equinox','/pro':'Charts Pro','/charts':'Charts Pro','/charts-pro.html':'Charts Pro','/macro':'Macro Desk','/macro-desk':'Macro Desk','/macro-desk.html':'Macro Desk','/markets':'Markets','/markets.html':'Markets','/live':'Live','/live.html':'Live','/edge-lab.html':'Edge Lab','/backtest':'Chronos','/backtest.html':'Chronos'};
const destinations=new Set(['/','/tester','/pro','/equinox','/macro-desk','/markets','/live','/edge-lab.html','/backtest']);
const navigation=Object.freeze({
 astraea:'/tester',tester:'/tester','charts pro':'/pro',charts:'/pro','macro desk':'/macro-desk',macro:'/macro-desk',
 markets:'/markets',chronostrade:'/backtest',chronos:'/backtest',home:'/',dashboard:'/',equinox:'/equinox','edge lab':'/edge-lab.html',live:'/live'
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
 if(!who||!['owner','macro','fred'].includes(who.u)||!window.AureumCompanionAvatar)return;
 const name=who.u==='fred'?'Atassa':who.u==='owner'?'Saturn':'Hyperion',root=element('aside');root.id='aureumCompanion';root.dataset.companion=name.toLowerCase();root.setAttribute('aria-label',name+' workspace companion');
 const pet=element('button','ac-pet');pet.type='button';pet.innerHTML=window.AureumCompanionAvatar.make(who.u==='fred'?'atassa':who.u==='owner');pet.setAttribute('aria-label','Open '+name+' assistant');pet.setAttribute('aria-expanded','false');
 const panel=element('section','ac-console');panel.id='ac-console';panel.dataset.acRedesigned='';panel.hidden=true;pet.setAttribute('aria-controls',panel.id);
 const head=element('header','ac-head'),title=element('div'),close=element('button','ac-icon-action ac-panel-close','×');close.type='button';close.setAttribute('aria-label','Minimise');close.title='Minimise';title.append(element('strong','',name.toUpperCase()),element('small','','Workspace assistant'));head.append(title,close);
 const chat=element('section','ac-chat-view');chat.id='ac-chat-view';chat.setAttribute('aria-label','Chat');
 const ctx=element('div','ac-context'),log=element('div','ac-log');log.setAttribute('role','log');log.setAttribute('aria-label','Conversation');
 const welcome=element('div','ac-redesign-welcome'),mark=element('div','ac-welcome-mark');
 mark.setAttribute('aria-hidden','true');mark.innerHTML=window.AureumCompanionAvatar.make(who.u==='fred'?'atassa':who.u==='owner');
 const chips=element('div','ac-redesign-chips');chips.setAttribute('aria-label','Suggested workspace commands');
 welcome.append(mark,element('p','ac-welcome-identity',name),element('h2','ac-welcome-title','Welcome back! How can I help?'),
  element('p','ac-welcome-copy','Ask about this workspace or start with a shortcut.'),chips);
 function syncWelcome(){welcome.hidden=log.childElementCount>0;}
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
 const conversationTools=element('div','ac-conversation-tools');conversationTools.append(copy,localLabel);options.append(summary,conversationTools);
 const privateChat=element('input');privateChat.type='checkbox';
 if(who.u!=='owner'){
  const label=element('label','ac-local-mode');
  label.append(privateChat,document.createTextNode(' Allow free OpenRouter chat for unmatched prompts (current message only)'));
  conversationTools.append(label);
 }
 function closeResearchTools(){const research=conversationTools.querySelector('.ac-research[open]');if(research)research.open=false;}
 options.addEventListener('toggle',()=>{if(!options.open)closeResearchTools();});
 const contextBar=element('div','ac-context-bar');contextBar.append(ctx,options);
 const shortcuts=element('div','ac-shortcuts'),form=element('form','ac-redesign-composer'),input=element('textarea'),submit=element('button','','Send ↑'),stop=element('button','','Stop planning');
 input.maxLength=2000;input.required=true;input.placeholder='Ask about this page or give a command…';input.setAttribute('aria-label','Ask '+name);submit.type='submit';stop.type='button';stop.hidden=true;
 const composerMain=element('div','ac-composer-main'),composerFooter=element('div','ac-composer-footer');
 const attach=element('button','ac-icon-action','Attach'),shortcutMenu=element('button','ac-icon-action','Shortcuts');
 attach.type=shortcutMenu.type='button';attach.setAttribute('aria-label','Add to private library');attach.title='Add to private library';
 shortcutMenu.setAttribute('aria-expanded','false');shortcutMenu.setAttribute('aria-controls','ac-workspace-shortcuts');
 shortcuts.id='ac-workspace-shortcuts';shortcuts.hidden=true;
 function toggleShortcuts(on){shortcuts.hidden=!on;shortcutMenu.setAttribute('aria-expanded',String(on));}
 attach.onclick=()=>{if(busy||disposed||!identityReady||!vault)return;if(typeof vault.chooseAttachment==='function')vault.chooseAttachment();else vault.showLibrary();};
 shortcutMenu.onclick=()=>{toggleShortcuts(shortcuts.hidden);if(!shortcuts.hidden)shortcuts.querySelector('button:not(:disabled)')?.focus();};
 composerMain.append(input,submit,stop);composerFooter.append(attach,shortcutMenu);form.append(composerMain,composerFooter,shortcuts);
 let busy=false,history=[],lastTask='',latestReply='',moods=null,vault=null,planning=null,identityReady=true,disposed=false;
 const nearLatest=()=>log.scrollHeight-log.scrollTop-log.clientHeight<45;
 const scrollLatest=()=>{log.scrollTop=log.scrollHeight;jump.hidden=true;};
 const refreshJump=()=>{jump.hidden=nearLatest();};
 jump.onclick=()=>{scrollLatest();log.focus({preventScroll:true});};
 log.tabIndex=0;log.addEventListener('scroll',refreshJump);
 copy.onclick=async()=>{if(!latestReply||disposed||!identityReady)return;try{await navigator.clipboard.writeText(latestReply);status.textContent='Latest reply copied';}
 catch{status.textContent='Clipboard unavailable. Select the reply text to copy it.';}};
 localOnly.onchange=()=>{status.textContent=localOnly.checked?'On this page only. Unsupported requests will not contact the planner.':'Planner available for supported requests.';};
 function resetConversation(){moods?.voice?.reset();clearRecovery();history=[];log.replaceChildren();syncWelcome();lastTask='';latestReply='';copy.disabled=true;refreshJump();}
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
 try{const stored=JSON.parse(sessionStorage.getItem(key)||'[]');if(Array.isArray(stored))history=stored.filter(x=>x&&['user','assistant'].includes(x.role)&&typeof x.text==='string').slice(-8).map(x=>({role:x.role,text:x.text.slice(0,600)}));}catch{}
 function message(role,value,remember=true,persist=true,transient=!remember){if(disposed||!identityReady)return;const follow=nearLatest(),previous=log.scrollTop;const text=String(value||'').slice(0,5000),row=element('div','ac-message');row.dataset.role=role;if(transient)row.dataset.transient='true';row.append(element('small','',role==='user'?'You':name),element('span','',text));
 if(text){const tools=element('div','ac-message-tools'),button=element('button','ac-icon-action','Copy');button.type='button';button.setAttribute('aria-label','Copy '+(role==='assistant'?name+' reply':'your message'));button.onclick=async()=>{if(disposed||!identityReady)return;try{await navigator.clipboard.writeText(text);if(!disposed&&identityReady)status.textContent='Message copied';}catch{if(!disposed&&identityReady)status.textContent='Clipboard unavailable. Select the message text to copy it.';}};const helper=element('button','ac-icon-action',role==='assistant'?'◖':'↩');helper.type='button';
  const actionLabel=role==='assistant'?'Read reply aloud':'Reuse this prompt';
  helper.setAttribute('aria-label',actionLabel);helper.title=actionLabel;
  helper.onclick=()=>{
   if(disposed||!identityReady)return;
   if(role==='assistant'){if(!moods?.voice?.readLocal(text))status.textContent='Preview a local voice in Voice settings first.';}
   else if(!input.value.trim()){input.value=text.slice(0,input.maxLength);input.focus({preventScroll:true});}
   else{status.textContent='Your draft was kept.';input.focus({preventScroll:true});}
  };
  tools.append(button,helper);row.append(tools);}
 log.append(row);syncWelcome();let removed=0;while(log.children.length>30){removed+=log.firstElementChild.offsetHeight+8;log.firstChild.remove();}if(follow||role==='user')scrollLatest();else{log.scrollTop=Math.max(0,previous-removed);refreshJump();}if(role==='assistant'){if(remember||transient)moods?.voice?.reply(text);latestReply=text;copy.disabled=!text;}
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
  if(paint){ctx.textContent=data.page+(data.market?' · '+data.market:'')+(data.frame?' · '+data.frame:'');ctx.title=ctx.textContent;}return data;}
 function toggle(on){if(disposed||!identityReady)return;panel.hidden=!on;pet.setAttribute('aria-expanded',String(on));pet.setAttribute('aria-label',(on?'Minimise ':'Open ')+name+' assistant');if(on){context();refreshJump();vault?.ensure().catch(e=>{if(!disposed)status.textContent=e.message;});if(!vault?.focusView())input.focus({preventScroll:true});}else{options.open=false;toggleShortcuts(false);closeResearchTools();}}
 function working(on){busy=on;if(on)moods?.start();else moods?.finish();root.dataset.working=String(on);submit.disabled=on;vault?.setBusy(on);[...shortcuts.querySelectorAll('button'),...chips.querySelectorAll('button')].forEach(b=>b.disabled=on);attach.disabled=on||!vault;}
 const chartPage=['/pro','/charts','/charts-pro.html'].includes(route);
 shortcuts.setAttribute('aria-label','Suggested workspace commands');
 for(const [label,cmd] of (chartPage?[['Chart layout','Show chart layout'],['Latest backtest','Show the latest chart backtest']]:[['Astraea','open Astraea'],['Charts Pro','open Charts Pro'],['Macro Desk','open Macro Desk']])){const b=element('button','',label);b.type='button';b.onclick=()=>ask(cmd);shortcuts.append(b);}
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
   if(!chartPage||!adapter?.prepareBacktest)throw Error('Open Charts Pro to prepare a historical chart backtest.');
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
 const welcomeCommands=chartPage?[['Chart layout','Show chart layout'],['Active chart','Show active chart'],
  ['Indicators','Show chart indicators'],['Data coverage','Show chart data coverage'],['Latest backtest','Show the latest chart backtest'],['Next idea','What should we do next?']]:
  [['This workspace','What can you see?'],['Task status','Status'],['Next idea','What should we do next?'],
   ['Astraea','open Astraea'],['Charts Pro','open Charts Pro'],['Macro Desk','open Macro Desk']];
 for(const [label,cmd] of welcomeCommands){
  const button=element('button','',label);button.type='button';
  button.onclick=()=>{
   if(busy||disposed||!identityReady)return;
   if(!input.value.trim()){input.value=cmd;status.textContent='Suggested prompt inserted. Review it before sending.';}
   else status.textContent='Your unsent draft was kept.';
   input.focus({preventScroll:true});
  };chips.append(button);
 }
 if(chartPage){const preview=element('button','','Review chart backtest');preview.type='button';preview.onclick=()=>ask('Review chart backtest setup');shortcuts.append(preview);}
 function chartReport(q){
  if(!chartPage)return null;
  const text=q.toLowerCase().replace(/[?!. ]+$/,'').replace(/\s+/g,' ');
  const topic=/^(?:please )?(?:show|summari[sz]e|review) (?:me )?(?:the )?(?:last|latest) chart backtest$/.test(text)?'backtest':
   /^(?:please )?(?:show|summari[sz]e|inspect) (?:me )?(?:the )?chart (?:candles|data coverage)$/.test(text)?'candles':null;
  if(!topic)return null;
  return window.AureumPageCompanion?.readReport?.(topic)||'Charts Pro is still loading. No report was run.';
 }
 async function ask(q){
  if(busy||!q.trim()||disposed||!identityReady)return;q=q.trim();moods?.voice?.stop();clearBacktest();
  if(chartPage&&/^(?:please )?(?:run (?:the |my )?(?:current |selected )?chart backtest|(?:review|prepare|preview) (?:the )?chart backtest(?: setup)?)[?!. ]*$/i.test(q)){
   clearRecovery();message('user',q,false);input.value='';stageBacktest();return;
  }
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
  try{firstSaved=await vault?.begin(q);if(disposed||!identityReady){working(false);return;}}catch(e){status.textContent='Could not open private chat. Your draft is still here. '+e.message;working(false);input.focus({preventScroll:true});return;}
  const exactRetry=restoredPrompt&&q===failedPrompt;
  const recent=(exactRetry&&history.at(-1)?.role==='user'&&history.at(-1)?.text===q.slice(0,600)?history.slice(0,-1):history).slice(-6);
  clearRecovery();if(!exactRetry)message('user',q,true,!firstSaved);input.value='';
  status.textContent='Planning…';
  let planReady=false;
  try{
   const p=await getPlan({action:'hyperionPlan',prompt:q,...(privateChat.checked?{allowHostedChat:true}:{}),context:JSON.stringify({activePage:current,lastTask:lastTask.slice(0,350),recent:recent.slice(-5).map(x=>({...x,text:x.text.slice(-400)}))}).slice(0,3500)});
   if(disposed||!identityReady)return;
   if(!p){lastTask='Stopped planning. No workspace actions were applied.';message('assistant',lastTask,false);offerRecovery(q);status.textContent='Planning stopped';return;}
   if(!Array.isArray(p.actions))throw Error('Invalid plan.');
   planReady=true;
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
   lastTask='Request failed: '+String(e.message||e);message('assistant',lastTask,false);status.textContent='Request failed';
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
  if(!shortcuts.hidden){toggleShortcuts(false);shortcutMenu.focus();return;}
  if(options.open){options.open=false;summary.focus();return;}
  toggle(false);pet.focus();
 }});
 const transcript=element('div','ac-transcript-wrap');transcript.append(welcome,log,jump);
 chat.append(contextBar,transcript,feedback,reviewBox,form);panel.append(head,chat);

 if(who.u==='fred'&&window.AureumAtassaICT)window.AureumAtassaICT.mount(conversationTools,api);
 root.append(pet,panel);document.body.append(root);moods=window.AureumCompanionAvatar.attach(root,pet,panel,api,who.u);
 const petSettings=panel.querySelector('.ac-mood-controls');if(petSettings)conversationTools.append(petSettings);
 const suggestion=panel.querySelector('.ac-insight');if(suggestion)contextBar.after(suggestion);
 vault=window.AureumCompanionLibrary?.mount({panel,api,name,account:who.u,isBusy:()=>busy,canRead:()=>identityReady&&!disposed,recoveryTools:true,compact:true,onViewChange:view=>{
  const changed=panel.dataset.view!==view;panel.dataset.view=view;chat.hidden=view!=='chat';options.open=false;closeResearchTools();
  if(changed&&view==='chat'&&!panel.hidden){refreshJump();input.focus({preventScroll:true});}
 },onLoad:(rows,{restoring=false}={})=>{if(disposed||!identityReady)return;if(!restoring){moods?.coach?.clear();clearBacktest();if(!busy&&input.value.trim())status.textContent='Unsent text was kept. Review it before sending in this conversation.';}const draftRows=restoring?Array.from(log.children).filter(row=>row.dataset.transient==='true'):[];resetConversation();for(const row of rows){message(row.role,row.text,false,false,false);history.push({role:row.role,text:row.text.slice(0,600)});}history=history.slice(-8);for(const row of draftRows){log.append(row);if(row.dataset.role==='assistant'){latestReply=row.querySelector('span')?.textContent||'';copy.disabled=!latestReply;}}syncWelcome();scrollLatest();}});attach.hidden=!vault;context();
 moods?.coach?.watch(()=>context(false));
 // Revalidate the identity if the page is restored from the back-forward cache.
 function dispose(){disposed=true;planning?.abort();moods?.dispose();root.remove();resetConversation();input.value='';}
 window.addEventListener('pagehide',e=>{
  planning?.abort();clearBacktest();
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
